import { describe, expect, it } from "vitest";
import type { CheckFlag } from "@/lib/checks/types";
import {
  completeRunningJob,
  createEmptyFixQueue,
  enqueueLocalFlagFix,
  enqueueSingleFlagFix,
  startNextPendingJob,
} from "./aiFixQueue";
import {
  applyLocalSensitiveFix,
  buildTier1AiFixInstruction,
  extractSensitiveTermOptions,
  isNonSensitiveHostFlag,
  shouldShowSensitiveFixChoice,
} from "./sensitiveFixLogic";

const CNT01_FLAG: CheckFlag = {
  rule_id: "CNT-01",
  category: "content",
  severity: "review",
  evidence: '"tự tử"',
  explanation: "Từ ngữ này dễ bị nền tảng hạn chế phân phối, nên viết lại bằng uyển ngữ.",
  suggestion: 'Viết uyển ngữ Tầng 1: "tự tử" → "nghĩ quẩn" / "tự làm hại bản thân".',
  overridable: true,
  detected_by: "code",
  has_sensitive_terms: true,
};

const HOST_SENSITIVE_FLAG: CheckFlag = {
  rule_id: "AI_UNSUPPORTED_CLAIM",
  category: "grounding",
  severity: "block",
  evidence: "nợ nần hoặc bị lừa đảo cho vay lãi suất cao",
  explanation: "Chi tiết này không có trong nguồn. Đoạn này còn có từ dễ bị nền tảng hạn chế: lừa đảo.",
  suggestion: "Bỏ chi tiết không có trong nguồn hoặc viết lại bằng uyển ngữ.",
  overridable: false,
  detected_by: "gemini",
  has_sensitive_terms: true,
};

describe("sensitiveFixLogic (D)", () => {
  it("extractSensitiveTermOptions chỉ trả gợi ý Tầng 1, không sinh Tầng 2–4", () => {
    const opts = extractSensitiveTermOptions(CNT01_FLAG);
    expect(opts).toHaveLength(1);
    expect(opts[0].term).toBe("tự tử");
    expect(opts[0].euphemisms).toContain("nghĩ quẩn");
    expect(opts[0].euphemisms.every((e) => !/[.*@0-9]/.test(e))).toBe(true);

    const hostOpts = extractSensitiveTermOptions(HOST_SENSITIVE_FLAG);
    expect(hostOpts.map((o) => o.term)).toEqual(["lừa đảo"]);
    expect(hostOpts[0].euphemisms).toContain("hành vi gian lận");
  });

  it("shouldShowSensitiveFixChoice và isNonSensitiveHostFlag phân biệt đúng thẻ A/B và cờ thường", () => {
    expect(shouldShowSensitiveFixChoice(CNT01_FLAG)).toBe(true);
    expect(isNonSensitiveHostFlag(CNT01_FLAG)).toBe(false);

    expect(shouldShowSensitiveFixChoice(HOST_SENSITIVE_FLAG)).toBe(true);
    expect(isNonSensitiveHostFlag(HOST_SENSITIVE_FLAG)).toBe(true);

    expect(
      shouldShowSensitiveFixChoice({
        rule_id: "VOICE_LENGTH",
        category: "voice",
        severity: "review",
        evidence: "180 chữ",
        explanation: "Bài hơi dài.",
        suggestion: "Rút gọn.",
        overridable: true,
      }),
    ).toBe(false);
  });

  it("applyLocalSensitiveFix (euphemism): thay đúng vị trí, giữ phần còn lại, xử lý nhiều lần xuất hiện và viết hoa đầu câu", () => {
    const text = "Tự tử không phải lối thoát. Hãy lắng nghe khi bạn bè có dấu hiệu tự tử để kịp hỗ trợ.";
    const res = applyLocalSensitiveFix(text, CNT01_FLAG, {
      kind: "euphemism",
      replacements: { "tự tử": "nghĩ quẩn" },
    });

    expect(res.applied).toBe(true);
    expect(res.matchCount).toBe(2);
    expect(res.nextText).toBe(
      "Nghĩ quẩn không phải lối thoát. Hãy lắng nghe khi bạn bè có dấu hiệu nghĩ quẩn để kịp hỗ trợ.",
    );
  });

  it("applyLocalSensitiveFix (remove): xóa đúng cụm cho thẻ B và dọn khoảng trắng dư thừa, giữ nguyên phần còn lại", () => {
    const text = "Cảnh báo rủi ro khi nợ nần hoặc bị lừa đảo cho vay lãi suất cao, hãy liên hệ cơ quan chức năng.";
    const res = applyLocalSensitiveFix(text, HOST_SENSITIVE_FLAG, { kind: "remove" });

    expect(res.applied).toBe(true);
    expect(res.matchCount).toBe(1);
    expect(res.nextText).toBe("Cảnh báo rủi ro khi, hãy liên hệ cơ quan chức năng.");
  });

  it("applyLocalSensitiveFix (custom): thay cụm người dùng tự nhập cho mọi lần xuất hiện và giữ phần còn lại", () => {
    const text = "Cần phòng tránh lừa đảo qua mạng và nhận diện thủ đoạn lừa đảo tinh vi.";
    const flag: CheckFlag = {
      ...CNT01_FLAG,
      evidence: '"lừa đảo"',
    };
    const res = applyLocalSensitiveFix(text, flag, {
      kind: "custom",
      replacement: "hành vi trục lợi",
    });

    expect(res.applied).toBe(true);
    expect(res.matchCount).toBe(2);
    expect(res.nextText).toBe(
      "Cần phòng tránh hành vi trục lợi qua mạng và nhận diện thủ đoạn hành vi trục lợi tinh vi.",
    );
  });

  it("applyLocalSensitiveFix trả applied=false khi không tìm thấy cụm trong bài", () => {
    const res = applyLocalSensitiveFix("Bài viết hoàn toàn bình thường.", CNT01_FLAG, {
      kind: "euphemism",
      replacements: { "tự tử": "nghĩ quẩn" },
    });
    expect(res.applied).toBe(false);
    expect(res.matchCount).toBe(0);
    expect(res.nextText).toBe("Bài viết hoàn toàn bình thường.");
  });

  it("buildTier1AiFixInstruction luôn nhắc dùng uyển ngữ Tầng 1 và cấm né kiểm duyệt", () => {
    const ins = buildTier1AiFixInstruction(CNT01_FLAG);
    expect(ins).toContain("uyển ngữ Tầng 1");
    expect(ins).toContain("Không dùng ký tự né kiểm duyệt");
    expect(ins.length).toBeLessThanOrEqual(300);
  });

  it("enqueueLocalFlagFix giữ đúng thứ tự bấm trong hàng đợi sau tác vụ AI đang chạy", () => {
    const base = "Chào bạn. Đừng nghĩ đến tự tử.";
    const aiFlag: CheckFlag = {
      rule_id: "VOICE_CONVERSATIONAL_OPENING",
      category: "voice",
      severity: "review",
      evidence: '"Chào bạn"',
      explanation: "Mở đầu trò chuyện.",
      suggestion: "Bỏ câu chào.",
      overridable: true,
    };

    let q = createEmptyFixQueue();
    q = enqueueSingleFlagFix(q, aiFlag, base);
    q = enqueueLocalFlagFix(q, CNT01_FLAG, base, (raw) =>
      applyLocalSensitiveFix(raw, CNT01_FLAG, {
        kind: "euphemism",
        replacements: { "tự tử": "nghĩ quẩn" },
      }),
    );

    // Job 1 chạy trước (AI)
    const step1 = startNextPendingJob(q);
    expect(step1.job?.kind).toBe("single");
    q = completeRunningJob(step1.state, step1.job!.id, "Đừng nghĩ đến tự tử.");

    // Job 2 chạy sau trên kết quả của Job 1 (local)
    const step2 = startNextPendingJob(q);
    expect(step2.job?.kind).toBe("local");
    const localOut = step2.job!.localTransform!(q.latestRawText!);
    expect(localOut.applied).toBe(true);
    expect(localOut.nextText).toBe("Đừng nghĩ đến nghĩ quẩn.");
  });
});
