import { describe, expect, it } from "vitest";
import {
  assembleDiffWithDecisions,
  buildSelectionDiffSegments,
  computeInlineDiff,
  countAcceptedHunks,
  groupDiffHunks,
  hasMeaningfulTextChange,
  tokenizeForDiff,
} from "./inlineDiffLogic";

describe("inlineDiffLogic", () => {
  it("hasMeaningfulTextChange phân biệt thay đổi thật và khác biệt xuống dòng/khoảng trắng cuối", () => {
    expect(hasMeaningfulTextChange("Xin chào\r\nDòng 2  ", "Xin chào\nDòng 2")).toBe(false);
    expect(hasMeaningfulTextChange("Ưu đãi 20%", "Ưu đãi 25%")).toBe(true);
    expect(hasMeaningfulTextChange("Đoạn A", "Đoạn A\n#Hashtag")).toBe(true);
  });

  it("tokenizeForDiff giữ nguyên 100% văn bản tiếng Việt có dấu và dấu câu khi ghép lại", () => {
    const sample = "Ưu đãi 20% cuối tuần!\nÁp dụng từ 10/10 — #Ecomdy #TikTokAds";
    const tokens = tokenizeForDiff(sample);
    expect(tokens.join("")).toBe(sample);
    expect(tokens).toContain("Ưu");
    expect(tokens).toContain("20");
    expect(tokens).toContain("%");
  });

  it("computeInlineDiff giữ phần giống nhau và đánh dấu phần cũ (removed) / mới (added) cạnh nhau", () => {
    const oldText = "TikTok vừa ra mắt Smart+ cho nhà quảng cáo.";
    const newText = "TikTok vừa giới thiệu Smart+ cho mọi nhà quảng cáo.";
    const segments = computeInlineDiff(oldText, newText);

    // Ghép equal + removed ra bản cũ; ghép equal + added ra bản mới
    const reconstructedOld = segments
      .filter((s) => s.kind !== "added")
      .map((s) => s.text)
      .join("");
    const reconstructedNew = segments
      .filter((s) => s.kind !== "removed")
      .map((s) => s.text)
      .join("");
    expect(reconstructedOld).toBe(oldText);
    expect(reconstructedNew).toBe(newText);

    expect(segments.some((s) => s.kind === "removed" && s.text.includes("ra mắt"))).toBe(true);
    expect(segments.some((s) => s.kind === "added" && s.text.includes("giới thiệu"))).toBe(true);
    expect(segments.some((s) => s.kind === "equal" && s.text.includes("Smart+"))).toBe(true);
  });

  it("computeInlineDiff trả về 1 đoạn equal khi hai bản giống hệt nhau", () => {
    expect(computeInlineDiff("Nội dung giống nhau", "Nội dung giống nhau")).toEqual([
      { kind: "equal", text: "Nội dung giống nhau" },
    ]);
    expect(computeInlineDiff("", "")).toEqual([]);
  });

  it("computeInlineDiff xử lý an toàn văn bản rất dài bằng fallback theo dòng", () => {
    const oldLines = Array.from({ length: 200 }, (_, i) => `Dòng số ${i} với nhiều từ tiếng Việt`).join("\n");
    const newLines = oldLines.replace("Dòng số 100 với nhiều từ tiếng Việt", "Dòng số 100 đã được AI viết lại");
    const segments = computeInlineDiff(oldLines, newLines);

    expect(segments.some((s) => s.kind === "removed" && s.text.includes("Dòng số 100 với nhiều từ"))).toBe(true);
    expect(segments.some((s) => s.kind === "added" && s.text.includes("Dòng số 100 đã được AI viết lại"))).toBe(true);
  });

  it("buildSelectionDiffSegments giữ nguyên trước/sau và đặt đoạn cũ gạch ngang cạnh đoạn mới", () => {
    const full = "Mở đầu bài. Ưu đãi 20% cuối tuần. Kết bài.";
    const start = full.indexOf("Ưu đãi 20%");
    const end = start + "Ưu đãi 20%".length;
    const segments = buildSelectionDiffSegments(full, start, end, "Giảm ngay 20%");

    expect(segments).toEqual([
      { kind: "equal", text: "Mở đầu bài. " },
      { kind: "removed", text: "Ưu đãi 20%" },
      { kind: "added", text: "Giảm ngay 20%" },
      { kind: "equal", text: " cuối tuần. Kết bài." },
    ]);
  });

  it("buildSelectionDiffSegments xử lý đoạn chọn ở đầu hoặc cuối bài", () => {
    const full = "Đầu bài và cuối bài";
    expect(buildSelectionDiffSegments(full, 0, 7, "Mở đầu")).toEqual([
      { kind: "removed", text: "Đầu bài" },
      { kind: "added", text: "Mở đầu" },
      { kind: "equal", text: " và cuối bài" },
    ]);
    expect(buildSelectionDiffSegments(full, 11, full.length, "kết thúc")).toEqual([
      { kind: "equal", text: "Đầu bài và " },
      { kind: "removed", text: "cuối bài" },
      { kind: "added", text: "kết thúc" },
    ]);
  });

  it("groupDiffHunks + assembleDiffWithDecisions cho phép đồng ý/từ chối từng cụm (mặc định đồng ý)", () => {
    const oldText = "TikTok vừa ra mắt Smart+ cho nhà quảng cáo Việt Nam.";
    const newText = "TikTok vừa giới thiệu Smart+ cho mọi doanh nghiệp Việt Nam.";
    const items = groupDiffHunks(computeInlineDiff(oldText, newText));
    const changes = items.filter((it) => it.kind === "change");
    expect(changes).toHaveLength(2);

    // Mặc định chưa chọn = đồng ý tất cả → ra bản mới
    expect(assembleDiffWithDecisions(items, {})).toBe(newText);
    expect(countAcceptedHunks(items, {})).toEqual({ accepted: 2, total: 2 });

    // Từ chối cụm 1, giữ cụm 2
    const partial = assembleDiffWithDecisions(items, { [changes[0].id]: "reject" });
    expect(partial).toBe("TikTok vừa ra mắt Smart+ cho mọi doanh nghiệp Việt Nam.");
    expect(countAcceptedHunks(items, { [changes[0].id]: "reject" })).toEqual({ accepted: 1, total: 2 });

    // Từ chối tất cả → giữ nguyên bản cũ
    const allRejected = assembleDiffWithDecisions(items, {
      [changes[0].id]: "reject",
      [changes[1].id]: "reject",
    });
    expect(allRejected).toBe(oldText);
    expect(
      countAcceptedHunks(items, {
        [changes[0].id]: "reject",
        [changes[1].id]: "reject",
      }),
    ).toEqual({ accepted: 0, total: 2 });
  });
});
