"use client";
// MT-P1: Đo tọa độ vùng chữ đang bôi đen trong textarea bằng kỹ thuật mirror div
// và tính vị trí hộp sửa nổi (đặt dưới hoặc lật lên trên nếu không đủ chỗ).
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

/** Yêu cầu mặc định khi người dùng để trống ô mô tả trong hộp sửa nổi rồi bấm gửi. */
export const DEFAULT_SELECTION_REWRITE_INSTRUCTION =
  "Viết lại đoạn này với cách diễn đạt khác, giữ nguyên ý và số liệu";

/** Số ký tự không phải khoảng trắng tối thiểu để bật hộp sửa nổi. */
export const MIN_SELECTION_NON_WHITESPACE = 2;

export interface SelectionAnchorRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface TextareaSelectionInfo {
  start: number;
  end: number;
  text: string;
}

export interface TextHighlightParts {
  before: string;
  highlighted: string;
  after: string;
}

/**
 * Chia nội dung thành 3 phần (trước / đoạn tô sáng / sau) theo phạm vi [start, end).
 * Trả về null nếu phạm vi không hợp lệ hoặc rỗng.
 */
export function splitTextForHighlight(
  text: string,
  range: { start: number; end: number } | null,
): TextHighlightParts | null {
  if (!range) return null;
  if (!Number.isFinite(range.start) || !Number.isFinite(range.end)) return null;
  const start = Math.max(0, Math.min(text.length, Math.trunc(range.start)));
  const end = Math.max(0, Math.min(text.length, Math.trunc(range.end)));
  if (end <= start) return null;
  return {
    before: text.slice(0, start),
    highlighted: text.slice(start, end),
    after: text.slice(end),
  };
}

export interface PopoverPositionInput {
  anchorRect: SelectionAnchorRect;
  viewport: { width: number; height: number };
  popoverSize: { width: number; height: number };
  gap?: number;
  margin?: number;
}

export interface PopoverPositionResult {
  top: number;
  left: number;
  placement: "below" | "above";
}

export type TextareaKeyAction = "hide" | "sync" | "ignore";

/** Chỉ theo dõi cử chỉ kéo bôi đen bằng chuột trái để không cản menu ngữ cảnh chuột phải. */
export function isPrimaryMouseButton(event: { button: number }): boolean {
  return event.button === 0;
}

const SELECTION_NAV_KEYS = new Set([
  "Shift",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);

const EDIT_HIDE_KEYS = new Set(["Escape", "Backspace", "Delete", "Enter", "Tab"]);

/**
 * Phân loại phím bấm trong textarea khi hộp AI nổi có thể đang mở:
 * - "hide": phím chỉnh sửa/xóa/cắt/dán/Esc → ẩn hộp ngay để không cản thao tác tay.
 * - "sync": phím thay đổi vùng chọn (Ctrl/Cmd+A, Shift, phím điều hướng) → đồng bộ lại vị trí hộp.
 * - "ignore": phím không đổi vùng chọn/nội dung (như Ctrl/Cmd+C sao chép) → giữ nguyên, không can thiệp.
 */
export function classifyTextareaKeyAction(event: {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}): TextareaKeyAction {
  const key = event.key;
  const mod = Boolean(event.ctrlKey || event.metaKey);
  const lower = key.toLowerCase();

  if (EDIT_HIDE_KEYS.has(key)) return "hide";
  if (mod) {
    if (lower === "a") return "sync";
    if (lower === "x" || lower === "v" || lower === "z" || lower === "y") return "hide";
    return "ignore";
  }
  if (SELECTION_NAV_KEYS.has(key)) return "sync";
  if (key.length === 1 && !event.altKey) return "hide";
  return "ignore";
}

/**
 * Kiểm tra đoạn bôi đen có hợp lệ để hiện hộp sửa nổi hay không:
 * không rỗng và có ít nhất 2 ký tự không phải khoảng trắng.
 */
export function isValidSelectionForPopover(text: string, start: number, end: number): boolean {
  if (start < 0 || end <= start || end > text.length) return false;
  const selected = text.slice(start, end);
  return selected.replace(/\s+/g, "").length >= MIN_SELECTION_NON_WHITESPACE;
}

/**
 * Rút gọn đoạn đã chọn thành 1 dòng ngắn kèm "…" để hiển thị đầu hộp sửa nổi.
 */
export function formatSelectionExcerpt(selectedText: string, maxLength = 56): string {
  const compact = selectedText.replace(/\s+/g, " ").trim();
  if (compact.length <= maxLength) return compact;
  if (maxLength <= 1) return "…";
  return `${compact.slice(0, maxLength - 1).trimEnd()}…`;
}

/**
 * Tính tọa độ fixed (viewport) cho hộp sửa nổi: ưu tiên đặt ngay dưới đoạn bôi đen,
 * tự lật lên trên nếu phía dưới không đủ chỗ, và kẹp ngang trong khung nhìn.
 */
export function computePopoverPosition({
  anchorRect,
  viewport,
  popoverSize,
  gap = 8,
  margin = 12,
}: PopoverPositionInput): PopoverPositionResult {
  const spaceBelow = viewport.height - margin - (anchorRect.bottom + gap);
  const spaceAbove = anchorRect.top - gap - margin;

  let placement: "below" | "above";
  if (spaceBelow >= popoverSize.height) {
    placement = "below";
  } else if (spaceAbove >= popoverSize.height) {
    placement = "above";
  } else {
    placement = spaceBelow >= spaceAbove ? "below" : "above";
  }

  const maxTop = Math.max(margin, viewport.height - margin - popoverSize.height);
  const rawTop =
    placement === "below"
      ? anchorRect.bottom + gap
      : anchorRect.top - gap - popoverSize.height;
  const top = Math.max(margin, Math.min(maxTop, rawTop));

  const anchorCenterX = (anchorRect.left + anchorRect.right) / 2;
  const maxLeft = Math.max(margin, viewport.width - margin - popoverSize.width);
  const left = Math.max(margin, Math.min(maxLeft, anchorCenterX - popoverSize.width / 2));

  return {
    top: Math.round(top),
    left: Math.round(left),
    placement,
  };
}

/**
 * Kiểm tra đoạn bôi đen đã cuộn ra khỏi khung nhìn hoặc khỏi vùng hiển thị của textarea chưa.
 */
export function isAnchorOutOfBounds(
  anchorRect: SelectionAnchorRect,
  bounds: SelectionAnchorRect,
): boolean {
  return (
    anchorRect.bottom < bounds.top ||
    anchorRect.top > bounds.bottom ||
    anchorRect.right < bounds.left ||
    anchorRect.left > bounds.right
  );
}

const MIRROR_STYLE_PROPS = [
  "direction",
  "fontFamily",
  "fontSize",
  "fontStyle",
  "fontVariant",
  "fontWeight",
  "letterSpacing",
  "lineHeight",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "borderTopStyle",
  "borderRightStyle",
  "borderBottomStyle",
  "borderLeftStyle",
  "tabSize",
  "textAlign",
  "textIndent",
  "textTransform",
  "wordSpacing",
] as const;

/**
 * Sao chép đúng kiểu chữ, lề, viền và cách xuống dòng từ textarea sang phần tử mirror/backdrop
 * để vị trí từng ký tự khớp tuyệt đối.
 */
export function copyTextareaMirrorStyles(
  textarea: HTMLTextAreaElement,
  target: HTMLElement,
): void {
  if (typeof window === "undefined") return;
  const computed = window.getComputedStyle(textarea);
  target.style.whiteSpace = "pre-wrap";
  target.style.wordWrap = "break-word";
  target.style.overflowWrap = "break-word";
  target.style.boxSizing = "border-box";
  for (const prop of MIRROR_STYLE_PROPS) {
    target.style[prop] = computed[prop];
  }
}

/**
 * Kỹ thuật mirror div: tạo một div ẩn sao chép đúng kiểu chữ, lề, viền và chiều rộng của textarea
 * để đo chính xác tọa độ đoạn [start, end] trên màn hình.
 */
export function measureTextareaSelectionRect(
  textarea: HTMLTextAreaElement,
  start: number,
  end: number,
): SelectionAnchorRect | null {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  const value = textarea.value;
  if (!isValidSelectionForPopover(value, start, end)) return null;

  const taRect = textarea.getBoundingClientRect();
  if (taRect.width === 0 && taRect.height === 0) return null;

  const mirror = document.createElement("div");
  mirror.style.position = "fixed";
  mirror.style.top = "-9999px";
  mirror.style.left = "-9999px";
  mirror.style.visibility = "hidden";
  mirror.style.pointerEvents = "none";
  mirror.style.width = `${taRect.width}px`;

  copyTextareaMirrorStyles(textarea, mirror);

  const beforeText = value.slice(0, start);
  const selectedText = value.slice(start, end);
  const afterText = value.slice(end);

  mirror.appendChild(document.createTextNode(beforeText));
  const marker = document.createElement("span");
  marker.textContent = selectedText;
  mirror.appendChild(marker);
  mirror.appendChild(document.createTextNode(afterText || "\u200b"));

  document.body.appendChild(mirror);
  try {
    const mirrorRect = mirror.getBoundingClientRect();
    const markerRect = marker.getBoundingClientRect();

    const relTop = markerRect.top - mirrorRect.top;
    const relBottom = markerRect.bottom - mirrorRect.top;
    const relLeft = markerRect.left - mirrorRect.left;
    const relRight = markerRect.right - mirrorRect.left;

    return {
      top: taRect.top + relTop - textarea.scrollTop,
      bottom: taRect.top + relBottom - textarea.scrollTop,
      left: taRect.left + relLeft - textarea.scrollLeft,
      right: taRect.left + relRight - textarea.scrollLeft,
    };
  } finally {
    document.body.removeChild(mirror);
  }
}

export interface UseTextareaSelectionRectOptions {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  popoverRef: RefObject<HTMLElement | null>;
  value: string;
  enabled: boolean;
  popoverSize?: { width: number; height: number };
  /** Gọi khi người dùng vừa hoàn tất cử chỉ bôi đen mới (nhả chuột). */
  onSelectionTriggered?: () => void;
}

export interface UseTextareaSelectionRectResult {
  selection: TextareaSelectionInfo | null;
  position: PopoverPositionResult | null;
  isOpen: boolean;
  openVersion: number;
  close: () => void;
  syncFromTextarea: (options?: { focusTrigger?: boolean }) => void;
}

const DEFAULT_POPOVER_SIZE = { width: 320, height: 108 };

export function useTextareaSelectionRect({
  textareaRef,
  popoverRef,
  value,
  enabled,
  popoverSize = DEFAULT_POPOVER_SIZE,
  onSelectionTriggered,
}: UseTextareaSelectionRectOptions): UseTextareaSelectionRectResult {
  const [rawSelection, setRawSelection] = useState<(TextareaSelectionInfo & { forValue: string }) | null>(
    null,
  );
  const [position, setPosition] = useState<PopoverPositionResult | null>(null);
  const [openVersion, setOpenVersion] = useState(0);
  const isPointerSelectingRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const onSelectionTriggeredRef = useRef(onSelectionTriggered);

  useEffect(() => {
    onSelectionTriggeredRef.current = onSelectionTriggered;
  }, [onSelectionTriggered]);

  const selection: TextareaSelectionInfo | null =
    enabled && rawSelection && rawSelection.forValue === value ? rawSelection : null;

  const popoverWidth = popoverSize.width;
  const popoverHeight = popoverSize.height;

  const close = useCallback(() => {
    setRawSelection(null);
    setPosition(null);
  }, []);

  const computeForRange = useCallback(
    (el: HTMLTextAreaElement, start: number, end: number): PopoverPositionResult | null => {
      const anchorRect = measureTextareaSelectionRect(el, start, end);
      if (!anchorRect) return null;
      const viewportBounds: SelectionAnchorRect = {
        top: 0,
        left: 0,
        right: window.innerWidth,
        bottom: window.innerHeight,
      };
      if (isAnchorOutOfBounds(anchorRect, viewportBounds)) return null;
      const actualSize = popoverRef.current
        ? {
            width: popoverRef.current.offsetWidth || popoverWidth,
            height: popoverRef.current.offsetHeight || popoverHeight,
          }
        : { width: popoverWidth, height: popoverHeight };
      return computePopoverPosition({
        anchorRect,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        popoverSize: actualSize,
      });
    },
    [popoverRef, popoverWidth, popoverHeight],
  );

  const syncFromTextarea = useCallback(
    (options?: { focusTrigger?: boolean }) => {
      if (!enabled) {
        close();
        return;
      }
      const el = textareaRef.current;
      if (!el) return;
      const start = el.selectionStart ?? 0;
      const end = el.selectionEnd ?? 0;
      const text = el.value;

      if (!isValidSelectionForPopover(text, start, end)) {
        close();
        return;
      }

      const nextPos = computeForRange(el, start, end);
      if (!nextPos) {
        close();
        return;
      }

      setRawSelection({ start, end, text: text.slice(start, end), forValue: text });
      setPosition(nextPos);
      if (options?.focusTrigger) {
        setOpenVersion((v) => v + 1);
      }
    },
    [close, computeForRange, enabled, textareaRef],
  );

  // Tự mở hộp AI ngay khi kết thúc kéo bôi đen (window mouseup + rAF, kể cả khi nhả chuột ngoài textarea)
  // và đồng bộ theo selectionchange khi không đang kéo chuột (tránh cướp focus giữa lúc kéo).
  useEffect(() => {
    if (!enabled) return;

    function cancelScheduledSync() {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    }

    function scheduleSync(options?: { focusTrigger?: boolean; notifyTrigger?: boolean }) {
      cancelScheduledSync();
      rafIdRef.current = requestAnimationFrame(() => {
        rafIdRef.current = null;
        if (options?.notifyTrigger) {
          onSelectionTriggeredRef.current?.();
        }
        syncFromTextarea(options);
      });
    }

    function handlePointerDown(event: MouseEvent) {
      if (!isPrimaryMouseButton(event)) return;
      const target = event.target as Node | null;
      if (target && textareaRef.current?.contains(target)) {
        isPointerSelectingRef.current = true;
      }
    }

    function handleWindowMouseUp() {
      if (!isPointerSelectingRef.current) return;
      isPointerSelectingRef.current = false;
      scheduleSync({ focusTrigger: false, notifyTrigger: true });
    }

    function handleSelectionChange() {
      if (isPointerSelectingRef.current) return;
      const el = textareaRef.current;
      if (!el || document.activeElement !== el) return;
      scheduleSync({ focusTrigger: false });
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("mouseup", handleWindowMouseUp);
    document.addEventListener("selectionchange", handleSelectionChange);
    return () => {
      isPointerSelectingRef.current = false;
      cancelScheduledSync();
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("mouseup", handleWindowMouseUp);
      document.removeEventListener("selectionchange", handleSelectionChange);
    };
  }, [enabled, syncFromTextarea, textareaRef]);

  // Đóng khi bấm ra ngoài hoặc cuộn ra khỏi vùng nhìn thấy; cập nhật tọa độ khi cuộn trong vùng.
  useEffect(() => {
    if (!selection) return;
    const activeSel = selection;

    function handleMouseDown(event: MouseEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (textareaRef.current?.contains(target)) return;
      close();
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
      }
    }

    function handleScrollOrResize() {
      const el = textareaRef.current;
      if (!el) {
        close();
        return;
      }
      const taRect = el.getBoundingClientRect();
      const anchorRect = measureTextareaSelectionRect(el, activeSel.start, activeSel.end);
      if (!anchorRect) {
        close();
        return;
      }
      const viewportBounds: SelectionAnchorRect = {
        top: 0,
        left: 0,
        right: window.innerWidth,
        bottom: window.innerHeight,
      };
      if (
        isAnchorOutOfBounds(anchorRect, viewportBounds) ||
        isAnchorOutOfBounds(anchorRect, {
          top: taRect.top,
          bottom: taRect.bottom,
          left: taRect.left,
          right: taRect.right,
        })
      ) {
        close();
        return;
      }
      const nextPos = computeForRange(el, activeSel.start, activeSel.end);
      if (!nextPos) {
        close();
        return;
      }
      setPosition(nextPos);
    }

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [selection, close, computeForRange, popoverRef, textareaRef]);

  return {
    selection,
    position,
    isOpen: selection !== null && position !== null,
    openVersion,
    close,
    syncFromTextarea,
  };
}
