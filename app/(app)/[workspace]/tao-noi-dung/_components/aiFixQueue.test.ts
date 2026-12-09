import { describe, expect, it, vi } from "vitest";
import type { CheckFlag } from "@/lib/checks/types";
import type { VariantDraft } from "@/lib/pipeline/generateVariants";
import { flagKeyOf } from "./flagActionsLogic";
import {
  cancelFixQueue,
  clearFixQueue,
  completeRunningJob,
  createEmptyFixQueue,
  enqueueBatchFlagFix,
  enqueueSingleFlagFix,
  executeFixQueueJob,
  failRunningJob,
  getCompletedQueueFlags,
  getFixQueueProgress,
  getFlagQueueStatus,
  hasFixQueuePreview,
  removeFlagFromQueue,
  startNextPendingJob,
  type QueueAiEditRequest,
} from "./aiFixQueue";

function makeFlag(id: string, evidence: string): CheckFlag {
  return {
    rule_id: id,
    category: "content",
    severity: "review",
    evidence,
    explanation: `Giải thích ${id}`,
    suggestion: `Gợi ý ${id}`,
    overridable: true,
    detected_by: "code",
  };
}

describe("aiFixQueue — hàng đợi AI sửa cảnh báo phía client", () => {
  const f1 = makeFlag("CNT-01", '"tự tử"');
  const f2 = makeFlag("POL_FAKE_SCARCITY", '"chỉ còn 1 suất"');
  const f3 = makeFlag("VOICE_LENGTH", "350 chữ");

  it("chạy tuần tự đúng thứ tự bấm, không bao giờ chạy 2 tác vụ cùng lúc, mỗi tác vụ áp lên văn bản trước", () => {
    const initial = "Bản gốc có tự tử. Ưu đãi chỉ còn 1 suất.";
    let q = createEmptyFixQueue();
    q = enqueueSingleFlagFix(q, f1, initial);
    q = enqueueSingleFlagFix(q, f2, initial);
    q = enqueueSingleFlagFix(q, f3, initial);

    expect(q.jobs).toHaveLength(3);
    expect(getFlagQueueStatus(q, flagKeyOf(f1))?.label).toBe("Đang chờ sửa (vị trí 1)");
    expect(getFlagQueueStatus(q, flagKeyOf(f2))?.label).toBe("Đang chờ sửa (vị trí 2)");
    expect(getFlagQueueStatus(q, flagKeyOf(f3))?.label).toBe("Đang chờ sửa (vị trí 3)");

    // Bắt đầu tác vụ 1.
    const start1 = startNextPendingJob(q);
    expect(start1.job?.flagKeys).toEqual([flagKeyOf(f1)]);
    q = start1.state;
    expect(getFlagQueueStatus(q, flagKeyOf(f1))?.label).toBe("AI đang sửa...");
    expect(getFlagQueueStatus(q, flagKeyOf(f2))?.label).toBe("Đang chờ sửa (vị trí 1)");
    expect(getFixQueueProgress(q).bannerText).toBe("AI đang sửa 1/3");

    // Không cho chạy song song tác vụ 2 khi tác vụ 1 đang chạy.
    const blockedStart = startNextPendingJob(q);
    expect(blockedStart.job).toBeNull();

    // Hoàn tất tác vụ 1 → cập nhật latestRawText và hiện diff ngay.
    const after1 = "Bản gốc có nghĩ quẩn và chỉ còn 1 suất.";
    q = completeRunningJob(q, start1.job!.id, after1);
    expect(q.baseRawText).toBe(initial);
    expect(q.latestRawText).toBe(after1);
    expect(hasFixQueuePreview(q)).toBe(true);
    expect(getFlagQueueStatus(q, flagKeyOf(f1))?.label).toBe("Đã sửa");

    // Bắt đầu tác vụ 2 (áp trên after1).
    const start2 = startNextPendingJob(q);
    expect(start2.job?.flagKeys).toEqual([flagKeyOf(f2)]);
    q = start2.state;
    expect(getFixQueueProgress(q).bannerText).toBe("AI đang sửa 2/3");

    const after2 = "Bản gốc có nghĩ quẩn và ưu đãi theo lịch.";
    q = completeRunningJob(q, start2.job!.id, after2);
    expect(q.baseRawText).toBe(initial);
    expect(q.latestRawText).toBe(after2);
    expect(getCompletedQueueFlags(q)).toHaveLength(2);
  });

  it("bấm ✕ cho cảnh báo đang chờ trong hàng đợi thì gỡ ngay khỏi hàng đợi", () => {
    const initial = "Văn bản ban đầu.";
    let q = createEmptyFixQueue();
    q = enqueueSingleFlagFix(q, f1, initial);
    q = enqueueSingleFlagFix(q, f2, initial);

    const started = startNextPendingJob(q);
    q = started.state;

    // Gỡ f2 đang pending.
    q = removeFlagFromQueue(q, flagKeyOf(f2));
    expect(q.jobs).toHaveLength(1);
    expect(getFlagQueueStatus(q, flagKeyOf(f2))).toBeNull();
    expect(getFlagQueueStatus(q, flagKeyOf(f1))?.label).toBe("AI đang sửa...");
  });

  it("tác vụ lỗi hiện 'Lỗi, thử lại' và bấm ✓ lại sẽ xếp hàng thử lại sạch sẽ", () => {
    const initial = "Văn bản ban đầu.";
    let q = createEmptyFixQueue();
    q = enqueueSingleFlagFix(q, f1, initial);
    const s1 = startNextPendingJob(q);
    q = failRunningJob(s1.state, s1.job!.id, "Mất kết nối");

    const st = getFlagQueueStatus(q, flagKeyOf(f1));
    expect(st).toMatchObject({ kind: "error", label: "Lỗi, thử lại", error: "Mất kết nối" });

    q = enqueueSingleFlagFix(q, f1, initial);
    expect(q.jobs).toHaveLength(1);
    expect(getFlagQueueStatus(q, flagKeyOf(f1))?.label).toBe("Đang chờ sửa (vị trí 1)");
  });

  it("enqueueBatchFlagFix tạo MỘT tác vụ cho tất cả cảnh báo chưa xử lý và hỗ trợ gỡ lẻ bằng ✕", () => {
    const initial = "Văn bản gốc.";
    let q = createEmptyFixQueue();
    q = enqueueSingleFlagFix(q, f1, initial);
    const s1 = startNextPendingJob(q);
    q = s1.state;

    // Bấm "Đồng ý sửa tất cả": chỉ gom f2, f3 (bỏ qua f1 đang chạy) vào 1 job batch.
    q = enqueueBatchFlagFix(q, [f1, f2, f3], initial);
    expect(q.jobs).toHaveLength(2);
    expect(q.jobs[1].kind).toBe("batch");
    expect(q.jobs[1].flags).toEqual([f2, f3]);

    // Người dùng bấm ✕ bỏ qua f2 khi batch còn đang chờ → batch chỉ còn f3.
    q = removeFlagFromQueue(q, flagKeyOf(f2));
    expect(q.jobs[1].flags).toEqual([f3]);
  });

  it("cancelFixQueue tăng generation, dừng tác vụ chờ/đang chạy, giữ diff của phần đã xong", () => {
    const initial = "Bản gốc.";
    let q = createEmptyFixQueue();
    q = enqueueSingleFlagFix(q, f1, initial);
    q = enqueueSingleFlagFix(q, f2, initial);

    const s1 = startNextPendingJob(q);
    q = completeRunningJob(s1.state, s1.job!.id, "Bản đã sửa 1.");
    const s2 = startNextPendingJob(q);
    q = s2.state;

    const genBefore = q.generation;
    q = cancelFixQueue(q);
    expect(q.generation).toBe(genBefore + 1);
    expect(getFixQueueProgress(q).active).toBe(false);
    expect(hasFixQueuePreview(q)).toBe(true);
    expect(q.latestRawText).toBe("Bản đã sửa 1.");

    // Clear reset toàn bộ.
    q = clearFixQueue(q);
    expect(hasFixQueuePreview(q)).toBe(false);
    expect(q.jobs).toHaveLength(0);
  });

  it("Việc 1d: bấm ✓ 2 thẻ cùng 1 câu khi tác vụ đầu đang pending thì gộp chung 1 tác vụ", () => {
    const initial = "Bản gốc có tự tử và chỉ còn 1 suất.";
    let q = createEmptyFixQueue();
    q = enqueueSingleFlagFix(q, f1, initial);
    q = enqueueSingleFlagFix(q, f2, initial);

    expect(q.jobs).toHaveLength(1);
    expect(q.jobs[0].kind).toBe("single");
    expect(q.jobs[0].flags).toEqual([f1, f2]);
    expect(getFlagQueueStatus(q, flagKeyOf(f1))?.label).toBe("Đang chờ sửa (vị trí 1)");
    expect(getFlagQueueStatus(q, flagKeyOf(f2))?.label).toBe("Đang chờ sửa (vị trí 1)");
  });

  it("Việc 1a+1b: sửa thẻ 1 chỉ thay đúng câu ở mode selection; thẻ 2 mất evidence → không gọi AI, không đổi văn bản, báo Đã xử lý ở lần sửa trước", async () => {
    const draft: VariantDraft = {
      channel: "facebook",
      segment_id: null,
      subject: "",
      text: "Câu 1: Tự tử do nợ nần, cờ bạc.\nCâu 2: Phần người dùng đã đồng ý giữ nguyên.",
      hashtags: ["#Ecomdy"],
      cta: "",
      fact_ids_used: [],
      evidence: [],
    };
    const initialRaw = `${draft.text}\n\n#Ecomdy`;
    const card1: CheckFlag = {
      rule_id: "CNT-01",
      category: "content",
      severity: "review",
      evidence: '"tự tử"',
      explanation: "Có từ nhạy cảm.",
      suggestion: "Dùng uyển ngữ Tầng 1.",
      overridable: true,
      detected_by: "code",
    };
    const card2: CheckFlag = {
      rule_id: "CNT-08",
      category: "content",
      severity: "review",
      evidence: '"cờ bạc"',
      explanation: "Nhóm hàng hạn chế.",
      suggestion: "Bỏ cụm này.",
      overridable: true,
      detected_by: "code",
    };

    const aiEditFn = vi.fn(async (req: QueueAiEditRequest) => {
      expect(req.mode).toBe("selection");
      expect(req.selection).toBe("Câu 1: Tự tử do nợ nần, cờ bạc.");
      expect(req.currentText).toContain("Câu 2: Phần người dùng đã đồng ý giữ nguyên.");
      return {
        ok: true as const,
        mode: "selection" as const,
        replacement: "Câu 1: Khủng hoảng tâm lý do áp lực tài chính.",
        model: "test-model",
        timings: [],
      };
    });

    // Giả lập thẻ 1 đang chạy, rồi mới bấm thẻ 2 (tạo job 2 riêng).
    let q = createEmptyFixQueue();
    q = enqueueSingleFlagFix(q, card1, initialRaw);
    const s1 = startNextPendingJob(q);
    q = s1.state;
    q = enqueueSingleFlagFix(q, card2, initialRaw);
    expect(q.jobs).toHaveLength(2);

    // Thực thi tác vụ 1: chỉ thay câu 1, giữ nguyên câu 2 và hashtag.
    const r1 = await executeFixQueueJob({
      job: s1.job!,
      baseRawForJob: q.latestRawText!,
      ref: "facebook:public",
      draft,
      aiEditFn,
    });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    expect(r1.nextRawText).toBe(
      "Câu 1: Khủng hoảng tâm lý do áp lực tài chính.\nCâu 2: Phần người dùng đã đồng ý giữ nguyên.\n\n#Ecomdy",
    );
    q = completeRunningJob(q, s1.job!.id, r1.nextRawText);
    expect(aiEditFn).toHaveBeenCalledTimes(1);

    // Thực thi tác vụ 2: "cờ bạc" đã biến mất sau tác vụ 1 → KHÔNG gọi AI, KHÔNG đổi văn bản.
    const s2 = startNextPendingJob(q);
    q = s2.state;
    const r2 = await executeFixQueueJob({
      job: s2.job!,
      baseRawForJob: q.latestRawText!,
      ref: "facebook:public",
      draft,
      aiEditFn,
    });
    expect(aiEditFn).toHaveBeenCalledTimes(1); // Không gọi thêm lần nào!
    expect(r2).toEqual({
      ok: true,
      nextRawText: q.latestRawText,
      alreadyResolved: true,
      notice: "Đã xử lý ở lần sửa trước.",
    });

    q = completeRunningJob(q, s2.job!.id, r2.ok ? r2.nextRawText : q.latestRawText!, {
      alreadyResolved: r2.ok ? r2.alreadyResolved : false,
    });
    expect(getFlagQueueStatus(q, flagKeyOf(card2))).toEqual({
      kind: "done",
      label: "Đã xử lý ở lần sửa trước",
    });
    expect(getCompletedQueueFlags(q).map(flagKeyOf)).toEqual([flagKeyOf(card1), flagKeyOf(card2)]);
  });
});
