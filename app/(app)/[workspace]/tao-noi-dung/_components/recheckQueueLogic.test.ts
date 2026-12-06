import { describe, expect, it } from "vitest";
import {
  cancelDraftRecheck,
  completeDraftRecheckFailure,
  completeDraftRecheckSuccess,
  createEmptyRecheckState,
  isCurrentDraftRecheck,
  startDraftRecheck,
} from "./recheckQueueLogic";

describe("recheckQueueLogic", () => {
  it("đánh dấu đang kiểm tra khi bắt đầu và mở lại khi hoàn tất đúng thế hệ", () => {
    const empty = createEmptyRecheckState();
    const { state: s1, generation: g1 } = startDraftRecheck(empty, "facebook:public");
    expect(g1).toBe(1);
    expect(s1.recheckingRefs.has("facebook:public")).toBe(true);
    expect(s1.failedRefs.has("facebook:public")).toBe(false);
    expect(isCurrentDraftRecheck(s1, "facebook:public", g1)).toBe(true);

    const { state: s2, applied } = completeDraftRecheckSuccess(s1, "facebook:public", g1);
    expect(applied).toBe(true);
    expect(s2.recheckingRefs.has("facebook:public")).toBe(false);
    expect(s2.failedRefs.has("facebook:public")).toBe(false);
  });

  it("bỏ qua kết quả cũ (thành công hoặc lỗi) nếu người dùng sửa tiếp khi đang kiểm", () => {
    const { state: s1, generation: g1 } = startDraftRecheck(
      createEmptyRecheckState(),
      "facebook:public",
    );
    const { state: s2, generation: g2 } = startDraftRecheck(s1, "facebook:public");
    expect(g2).toBe(2);
    expect(isCurrentDraftRecheck(s2, "facebook:public", g1)).toBe(false);
    expect(isCurrentDraftRecheck(s2, "facebook:public", g2)).toBe(true);

    const staleSuccess = completeDraftRecheckSuccess(s2, "facebook:public", g1);
    expect(staleSuccess.applied).toBe(false);
    expect(staleSuccess.state.recheckingRefs.has("facebook:public")).toBe(true);

    const staleFailure = completeDraftRecheckFailure(s2, "facebook:public", g1, "Lỗi cũ");
    expect(staleFailure.applied).toBe(false);
    expect(staleFailure.state.failedRefs.has("facebook:public")).toBe(false);
    expect(staleFailure.state.recheckingRefs.has("facebook:public")).toBe(true);

    const freshSuccess = completeDraftRecheckSuccess(s2, "facebook:public", g2);
    expect(freshSuccess.applied).toBe(true);
    expect(freshSuccess.state.recheckingRefs.has("facebook:public")).toBe(false);
  });

  it("đánh dấu lỗi để hiện nút Kiểm tra lại và xóa lỗi khi bấm thử lại", () => {
    const { state: s1, generation: g1 } = startDraftRecheck(
      createEmptyRecheckState(),
      "instagram:public",
    );
    const { state: s2, applied } = completeDraftRecheckFailure(
      s1,
      "instagram:public",
      g1,
      "Mất kết nối tạm thời.",
    );
    expect(applied).toBe(true);
    expect(s2.recheckingRefs.has("instagram:public")).toBe(false);
    expect(s2.failedRefs.has("instagram:public")).toBe(true);
    expect(s2.errorsByRef["instagram:public"]).toBe("Mất kết nối tạm thời.");

    const { state: s3, generation: g2 } = startDraftRecheck(s2, "instagram:public");
    expect(g2).toBe(2);
    expect(s3.recheckingRefs.has("instagram:public")).toBe(true);
    expect(s3.failedRefs.has("instagram:public")).toBe(false);
    expect(s3.errorsByRef["instagram:public"]).toBeUndefined();
  });

  it("theo dõi độc lập nhiều thẻ bài cùng lúc mà không ghi đè nhau", () => {
    const r1 = startDraftRecheck(createEmptyRecheckState(), "facebook:public");
    const r2 = startDraftRecheck(r1.state, "instagram:public");
    expect(r2.state.recheckingRefs.size).toBe(2);

    const afterFb = completeDraftRecheckSuccess(r2.state, "facebook:public", r1.generation);
    expect(afterFb.applied).toBe(true);
    expect(afterFb.state.recheckingRefs.has("facebook:public")).toBe(false);
    expect(afterFb.state.recheckingRefs.has("instagram:public")).toBe(true);
  });

  it("hủy lượt kiểm đang chạy khi hoàn tác bài về bản gốc", () => {
    const { state: s1, generation: g1 } = startDraftRecheck(
      createEmptyRecheckState(),
      "facebook:public",
    );
    const s2 = cancelDraftRecheck(s1, "facebook:public");
    expect(s2.recheckingRefs.has("facebook:public")).toBe(false);
    expect(s2.failedRefs.has("facebook:public")).toBe(false);

    const lateResult = completeDraftRecheckSuccess(s2, "facebook:public", g1);
    expect(lateResult.applied).toBe(false);
  });
});
