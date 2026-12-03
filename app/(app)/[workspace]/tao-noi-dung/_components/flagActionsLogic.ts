// Logic thuần cho Đợt B2: trạng thái cảnh báo (đã xử lý / đã bỏ qua), đếm lại, khôi phục, và dựng yêu cầu sửa cho AI.
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { CheckFlag } from "@/lib/checks/types";
import { locateFlags, type TextRange } from "./flagHighlightLogic";

export interface DismissedFlagRecord {
  ref: string;
  rule_id: string;
  evidence: string;
  explanation: string;
}

export interface DraftFlagState {
  /** Danh sách khóa cờ đã xử lý (bấm ✓ rồi bấm Dùng). */
  resolvedKeys: readonly string[];
  /** Danh sách khóa cờ người dùng bỏ qua (bấm ✕). */
  dismissedKeys: readonly string[];
  /** Ghi nhận cờ bị bỏ qua để gửi theo luồng Gửi duyệt. */
  dismissedRecords: readonly DismissedFlagRecord[];
}

export type FlagStatesByRef = Readonly<Record<string, DraftFlagState>>;

export const EMPTY_FLAG_STATE: DraftFlagState = {
  resolvedKeys: [],
  dismissedKeys: [],
  dismissedRecords: [],
};

/** Khóa định danh ổn định cho 1 cờ trong một bản nháp (khớp giữa danh sách dưới bài và Xem chi tiết). */
export function flagKeyOf(flag: Pick<CheckFlag, "rule_id" | "severity" | "evidence" | "explanation">): string {
  return `${flag.rule_id}::${flag.severity}::${(flag.evidence ?? "").trim()}::${(flag.explanation ?? "").trim()}`;
}

/** Mọi cảnh báo đều cho phép người dùng quyết định bỏ qua (có ghi nhận khi gửi duyệt). */
export function canDismissFlag(_flag?: Pick<CheckFlag, "overridable">): boolean {
  void _flag;
  return true;
}

/** Lọc ra các cờ còn hiệu lực (ẩn cờ đã xử lý và cờ đã bỏ qua). */
export function filterActiveFlags(flags: readonly CheckFlag[], state?: DraftFlagState): CheckFlag[] {
  if (!state || (state.resolvedKeys.length === 0 && state.dismissedKeys.length === 0)) {
    return [...flags];
  }
  const hidden = new Set<string>([...state.resolvedKeys, ...state.dismissedKeys]);
  return flags.filter((f) => !hidden.has(flagKeyOf(f)));
}

/** Áp trạng thái resolved/dismissed lên một DraftReview và tính lại blocking/needs_review. */
export function applyFlagStateToReview(review: DraftReview, state?: DraftFlagState): DraftReview {
  const active = filterActiveFlags(review.flags, state);
  return {
    ref: review.ref,
    flags: active,
    blocking: active.some((f) => f.severity === "block"),
    needs_review: active.some((f) => f.severity === "review"),
  };
}

/** Áp trạng thái cờ lên toàn bộ danh sách DraftReview. */
export function applyFlagStatesToReviews(
  reviews: readonly DraftReview[] | null,
  statesByRef: FlagStatesByRef,
): DraftReview[] | null {
  if (!reviews) return null;
  return reviews.map((r) => applyFlagStateToReview(r, statesByRef[r.ref]));
}

/** Đánh dấu một cờ đã xử lý (sau khi bấm ✓ và Dùng bản AI sửa). */
export function markFlagResolved(state: DraftFlagState | undefined, flag: CheckFlag): DraftFlagState {
  const base = state ?? EMPTY_FLAG_STATE;
  const key = flagKeyOf(flag);
  if (base.resolvedKeys.includes(key)) return base;
  return {
    resolvedKeys: [...base.resolvedKeys, key],
    dismissedKeys: base.dismissedKeys.filter((k) => k !== key),
    dismissedRecords: base.dismissedRecords.filter(
      (rec) => !(rec.rule_id === flag.rule_id && rec.evidence === flag.evidence && rec.explanation === flag.explanation),
    ),
  };
}

/**
 * Bỏ qua một cờ (bấm ✕). Áp dụng cho mọi cảnh báo; vẫn ghi nhận vào `dismissedRecords` để lưu khi gửi duyệt.
 * Nếu là thẻ đã gộp từ nhiều cờ nguồn (`merged_sources`), ghi nhận bỏ qua cho tất cả cờ nguồn.
 */
export function markFlagDismissed(
  state: DraftFlagState | undefined,
  ref: string,
  flag: CheckFlag,
): DraftFlagState {
  const base = state ?? EMPTY_FLAG_STATE;
  const key = flagKeyOf(flag);
  if (base.dismissedKeys.includes(key)) return base;

  const sources =
    flag.merged_sources && flag.merged_sources.length > 0
      ? flag.merged_sources
      : [{ rule_id: flag.rule_id, evidence: flag.evidence, explanation: flag.explanation }];

  const existingRecordKeys = new Set(
    base.dismissedRecords.map((r) => `${r.ref}::${r.rule_id}::${r.evidence}::${r.explanation}`),
  );
  const nextRecords = [...base.dismissedRecords];

  // Đảm bảo ghi nhận cả bản thân thẻ hiển thị và mọi cờ nguồn đã gộp (tránh trùng).
  const toRecord = [
    { rule_id: flag.rule_id, evidence: flag.evidence, explanation: flag.explanation },
    ...sources,
  ];
  for (const s of toRecord) {
    const recKey = `${ref}::${s.rule_id}::${s.evidence}::${s.explanation}`;
    if (existingRecordKeys.has(recKey)) continue;
    existingRecordKeys.add(recKey);
    nextRecords.push({
      ref,
      rule_id: s.rule_id,
      evidence: s.evidence,
      explanation: s.explanation,
    });
  }

  return {
    resolvedKeys: base.resolvedKeys,
    dismissedKeys: [...base.dismissedKeys, key],
    dismissedRecords: nextRecords,
  };
}

/** Khôi phục toàn bộ cờ đã bỏ qua của một bản nháp (giữ nguyên các cờ đã xử lý). */
export function restoreDismissedFlags(state: DraftFlagState | undefined): DraftFlagState {
  if (!state || state.dismissedKeys.length === 0) return state ?? EMPTY_FLAG_STATE;
  return {
    resolvedKeys: state.resolvedKeys,
    dismissedKeys: [],
    dismissedRecords: [],
  };
}

/** Đếm số cờ đã bỏ qua hiện có của một bản nháp (đối chiếu với danh sách cờ gốc để không đếm cờ cũ). */
export function countDismissedFlags(
  rawFlags: readonly CheckFlag[] | undefined,
  state?: DraftFlagState,
): number {
  if (!state || state.dismissedKeys.length === 0) return 0;
  if (!rawFlags) return state.dismissedKeys.length;
  const dismissed = new Set(state.dismissedKeys);
  return rawFlags.filter((f) => dismissed.has(flagKeyOf(f))).length;
}

/** Gom toàn bộ cờ bị bỏ qua trên tất cả các bản nháp để truyền theo luồng Gửi duyệt. */
export function collectAllDismissedFlags(statesByRef: FlagStatesByRef): DismissedFlagRecord[] {
  return Object.values(statesByRef).flatMap((s) => s.dismissedRecords);
}

/** Tìm vị trí đầu tiên của evidence của một cờ trong văn bản bài nháp (dùng flagHighlightLogic). */
export function locateSingleFlagRange(text: string, flag: CheckFlag): { text: string; range: TextRange | null } {
  const located = locateFlags(text, [flag]);
  const first = located.items[0]?.ranges[0] ?? null;
  return { text: located.text, range: first };
}

/** Thay thế đúng đoạn `[start, end]` trong văn bản bằng `replacement`. */
export function replaceTextRange(text: string, start: number, end: number, replacement: string): string {
  const safeStart = Math.max(0, Math.min(start, text.length));
  const safeEnd = Math.max(safeStart, Math.min(end, text.length));
  return `${text.slice(0, safeStart)}${replacement}${text.slice(safeEnd)}`;
}

/** Dựng yêu cầu ngắn (≤ 300 ký tự) cho AI từ suggestion + explanation của cờ. */
export function buildFlagFixInstruction(flag: Pick<CheckFlag, "suggestion" | "explanation">): string {
  const parts = [flag.suggestion?.trim(), flag.explanation?.trim()].filter(Boolean);
  const combined = parts.join(" — ").replace(/\s+/g, " ").trim();
  if (!combined) return "Sửa đoạn này cho đúng quy định và giữ nguyên sự thật từ nguồn.";
  return combined.slice(0, 300).trim();
}
