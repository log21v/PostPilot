// MT-P1: unit test cho các hàm tính toán thuần của hộp sửa nổi khi bôi đen trong textarea.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_SELECTION_REWRITE_INSTRUCTION,
  classifyTextareaKeyAction,
  computePopoverPosition,
  formatSelectionExcerpt,
  isAnchorOutOfBounds,
  isPrimaryMouseButton,
  isValidSelectionForPopover,
  splitTextForHighlight,
} from "./useTextareaSelectionRect";

describe("useTextareaSelectionRect — hàm tính toán thuần", () => {
  it("isValidSelectionForPopover chỉ chấp nhận vùng chọn có ít nhất 2 ký tự không phải khoảng trắng", () => {
    const sample = "Chào bạn, ưu đãi 20% cuối tuần.";
    expect(isValidSelectionForPopover(sample, 0, 0)).toBe(false);
    expect(isValidSelectionForPopover(sample, 4, 5)).toBe(false); // " "
    expect(isValidSelectionForPopover(sample, 0, 1)).toBe(false); // "C"
    expect(isValidSelectionForPopover(sample, 4, 7)).toBe(true); // " bạ" -> 2 ký tự
    expect(isValidSelectionForPopover(sample, 10, 20)).toBe(true); // "ưu đãi 20%"
    expect(isValidSelectionForPopover(sample, -1, 5)).toBe(false);
    expect(isValidSelectionForPopover(sample, 5, 3)).toBe(false);
    expect(isValidSelectionForPopover(sample, 0, sample.length + 1)).toBe(false);
  });

  it("formatSelectionExcerpt gom xuống dòng thành 1 dòng và cắt bằng dấu … khi quá dài", () => {
    expect(formatSelectionExcerpt("Dòng một\n\n  dòng hai", 40)).toBe("Dòng một dòng hai");
    const long = "Ưu đãi giảm 20% cho tất cả khách hàng đăng ký mới trong tháng này";
    const cut = formatSelectionExcerpt(long, 24);
    expect(cut.endsWith("…")).toBe(true);
    expect(cut.length).toBeLessThanOrEqual(24);
  });

  it("computePopoverPosition đặt hộp ngay dưới đoạn bôi đen khi đủ chỗ và kẹp ngang trong viewport", () => {
    const pos = computePopoverPosition({
      anchorRect: { top: 200, bottom: 224, left: 300, right: 420 },
      viewport: { width: 1200, height: 800 },
      popoverSize: { width: 320, height: 108 },
    });
    expect(pos.placement).toBe("below");
    expect(pos.top).toBe(232); // 224 + 8
    expect(pos.left).toBe(200); // center 360 - 160
  });

  it("computePopoverPosition tự lật lên trên khi phía dưới không đủ chỗ", () => {
    const pos = computePopoverPosition({
      anchorRect: { top: 690, bottom: 714, left: 300, right: 420 },
      viewport: { width: 1200, height: 800 },
      popoverSize: { width: 320, height: 108 },
    });
    expect(pos.placement).toBe("above");
    expect(pos.top).toBe(574); // 690 - 8 - 108
  });

  it("computePopoverPosition kẹp lề trái/phải khi đoạn bôi đen sát mép màn hình", () => {
    const leftEdge = computePopoverPosition({
      anchorRect: { top: 200, bottom: 224, left: 10, right: 40 },
      viewport: { width: 400, height: 800 },
      popoverSize: { width: 320, height: 108 },
    });
    expect(leftEdge.left).toBe(12);

    const rightEdge = computePopoverPosition({
      anchorRect: { top: 200, bottom: 224, left: 360, right: 395 },
      viewport: { width: 400, height: 800 },
      popoverSize: { width: 320, height: 108 },
    });
    expect(rightEdge.left).toBe(68); // 400 - 12 - 320
  });

  it("isAnchorOutOfBounds phát hiện đoạn chọn đã cuộn ra ngoài khung", () => {
    const bounds = { top: 0, bottom: 600, left: 0, right: 1000 };
    expect(isAnchorOutOfBounds({ top: 100, bottom: 120, left: 50, right: 200 }, bounds)).toBe(false);
    expect(isAnchorOutOfBounds({ top: -40, bottom: -5, left: 50, right: 200 }, bounds)).toBe(true);
    expect(isAnchorOutOfBounds({ top: 610, bottom: 630, left: 50, right: 200 }, bounds)).toBe(true);
  });

  it("DEFAULT_SELECTION_REWRITE_INSTRUCTION rõ ràng và giữ nguyên ý/số liệu", () => {
    expect(DEFAULT_SELECTION_REWRITE_INSTRUCTION).toContain("Viết lại");
    expect(DEFAULT_SELECTION_REWRITE_INSTRUCTION).toContain("số liệu");
  });

  it("splitTextForHighlight chia chính xác 3 phần trước/giữa/sau theo [start, end)", () => {
    const sample = "Chào bạn,\nƯu đãi 20% cuối tuần này!";
    expect(splitTextForHighlight(sample, { start: 10, end: 20 })).toEqual({
      before: "Chào bạn,\n",
      highlighted: "Ưu đãi 20%",
      after: " cuối tuần này!",
    });
    expect(splitTextForHighlight(sample, { start: 0, end: 8 })).toEqual({
      before: "",
      highlighted: "Chào bạn",
      after: ",\nƯu đãi 20% cuối tuần này!",
    });
    expect(splitTextForHighlight(sample, { start: 21, end: sample.length })).toEqual({
      before: "Chào bạn,\nƯu đãi 20% ",
      highlighted: "cuối tuần này!",
      after: "",
    });
    expect(splitTextForHighlight(sample, { start: 0, end: sample.length })).toEqual({
      before: "",
      highlighted: sample,
      after: "",
    });
  });

  it("splitTextForHighlight trả về null khi phạm vi rỗng/không hợp lệ và kẹp biên khi vượt độ dài", () => {
    const sample = "Xin chào";
    expect(splitTextForHighlight(sample, null)).toBeNull();
    expect(splitTextForHighlight(sample, { start: 3, end: 3 })).toBeNull();
    expect(splitTextForHighlight(sample, { start: 5, end: 2 })).toBeNull();
    expect(splitTextForHighlight(sample, { start: Number.NaN, end: 4 })).toBeNull();
    expect(splitTextForHighlight(sample, { start: -5, end: 3 })).toEqual({
      before: "",
      highlighted: "Xin",
      after: " chào",
    });
    expect(splitTextForHighlight(sample, { start: 4, end: 99 })).toEqual({
      before: "Xin ",
      highlighted: "chào",
      after: "",
    });
  });

  it("isPrimaryMouseButton chỉ nhận chuột trái để chuột phải mở menu ngữ cảnh bình thường", () => {
    expect(isPrimaryMouseButton({ button: 0 })).toBe(true);
    expect(isPrimaryMouseButton({ button: 2 })).toBe(false);
    expect(isPrimaryMouseButton({ button: 1 })).toBe(false);
  });

  it("classifyTextareaKeyAction không cản Ctrl/Cmd+C, ẩn hộp khi gõ/xóa/cắt/dán/Esc, đồng bộ khi đổi vùng chọn", () => {
    // Sao chép không bị can thiệp.
    expect(classifyTextareaKeyAction({ key: "c", ctrlKey: true })).toBe("ignore");
    expect(classifyTextareaKeyAction({ key: "C", metaKey: true })).toBe("ignore");

    // Xóa, cắt, dán, gõ đè, Esc → ẩn hộp ngay.
    expect(classifyTextareaKeyAction({ key: "Escape" })).toBe("hide");
    expect(classifyTextareaKeyAction({ key: "Backspace" })).toBe("hide");
    expect(classifyTextareaKeyAction({ key: "Delete" })).toBe("hide");
    expect(classifyTextareaKeyAction({ key: "x", ctrlKey: true })).toBe("hide");
    expect(classifyTextareaKeyAction({ key: "v", metaKey: true })).toBe("hide");
    expect(classifyTextareaKeyAction({ key: "a" })).toBe("hide");

    // Chọn tất cả / phím mũi tên / Shift → đồng bộ vùng chọn.
    expect(classifyTextareaKeyAction({ key: "a", ctrlKey: true })).toBe("sync");
    expect(classifyTextareaKeyAction({ key: "Shift" })).toBe("sync");
    expect(classifyTextareaKeyAction({ key: "ArrowRight", shiftKey: true })).toBe("sync");
  });
});
