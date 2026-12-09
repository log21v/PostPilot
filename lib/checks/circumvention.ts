// Người giữ: Thùy (C12). Hằng số & hàm kiểm tra chung cho cảnh báo cần xác nhận tự chịu trách nhiệm
// (POL_CIRCUMVENTION và nhóm từ ngữ/chủ đề nhạy cảm).
// Dùng chung ở client (FlagCard/DraftsReview/flagActionsLogic/ApprovalView) và server (lib/pipeline/persist.ts).
import { POLICY_SENSITIVE_TERMS } from "@/lib/policy";
import { findTerms } from "./text";
import type { CheckFlag } from "./types";

export const CIRCUMVENTION_RULE_ID = "POL_CIRCUMVENTION" as const;

export const CIRCUMVENTION_DISMISS_REASON =
  "Người viết xác nhận tự chịu trách nhiệm khi giữ cách viết lách kiểm duyệt";

export const CIRCUMVENTION_ACK_REQUIRED_ERROR =
  "Cảnh báo cách viết lách kiểm duyệt cần người viết tích xác nhận tự chịu trách nhiệm trước khi bỏ qua.";

/** Các mã luật thuộc nhóm từ ngữ/chủ đề/ảnh nhạy cảm yêu cầu hộp xác nhận tự chịu trách nhiệm khi bấm ✕. */
export const SENSITIVE_SELF_RESPONSIBILITY_RULE_IDS: ReadonlySet<string> = new Set([
  "CNT-01",
  "CNT-08",
  "AI_SENSITIVE_TOPIC",
  "REACH_SENSITIVE_WORDING",
  "POL_PERSONAL_ATTRIBUTE",
  "IMG-SENSITIVE",
]);

export const SENSITIVE_DISMISS_REASON =
  "Người viết xác nhận tự chịu trách nhiệm khi giữ từ ngữ nhạy cảm";

export const SENSITIVE_ACK_REQUIRED_ERROR =
  "Cảnh báo từ ngữ nhạy cảm cần người viết tích xác nhận tự chịu trách nhiệm trước khi bỏ qua.";

export type SelfResponsibilityKind = "circumvention" | "sensitive";

export type SelfResponsibilityFlagLike = Pick<CheckFlag, "rule_id"> &
  Partial<Pick<CheckFlag, "merged_sources" | "has_sensitive_terms" | "evidence">>;

/** Tìm các từ nhạy cảm (theo lib/policy) xuất hiện trong một đoạn văn bản/bằng chứng. */
export function findPolicySensitiveTerms(text?: string | null): string[] {
  if (!text || !text.trim()) return [];
  return findTerms(text, POLICY_SENSITIVE_TERMS);
}

/** Kiểm tra một mã luật có phải là lỗi lách kiểm duyệt cần hộp xác nhận tự chịu trách nhiệm hay không. */
export function isCircumventionRuleId(ruleId: string): boolean {
  return ruleId === CIRCUMVENTION_RULE_ID;
}

/** Kiểm tra một mã luật có thuộc nhóm từ ngữ/chủ đề nhạy cảm cần xác nhận tự chịu trách nhiệm hay không. */
export function isSensitiveSelfResponsibilityRuleId(ruleId: string): boolean {
  return SENSITIVE_SELF_RESPONSIBILITY_RULE_IDS.has(ruleId);
}

/**
 * Kiểm tra một cờ (kể cả thẻ gộp có `merged_sources`) có chứa `POL_CIRCUMVENTION` hay không.
 */
export function isCircumventionFlag(
  flag?: Pick<CheckFlag, "rule_id"> & Partial<Pick<CheckFlag, "merged_sources">>,
): boolean {
  if (!flag) return false;
  if (isCircumventionRuleId(flag.rule_id)) return true;
  if (flag.merged_sources && flag.merged_sources.length > 0) {
    return flag.merged_sources.some((src) => isCircumventionRuleId(src.rule_id));
  }
  return false;
}

/**
 * Phân loại cảnh báo cần xác nhận tự chịu trách nhiệm khi bỏ qua (dùng chung client + server):
 * - "circumvention": POL_CIRCUMVENTION (ưu tiên nội dung cảnh báo lách kiểm duyệt riêng).
 * - "sensitive": CNT-01, CNT-08, AI_SENSITIVE_TOPIC, REACH_SENSITIVE_WORDING, POL_PERSONAL_ATTRIBUTE, IMG-SENSITIVE,
 *   thẻ gộp chứa một trong các mã trên, hoặc thẻ có `has_sensitive_terms` / đoạn bằng chứng chứa từ nhạy cảm theo lib/policy.
 */
export function getSelfResponsibilityKind(
  flag?: SelfResponsibilityFlagLike,
): SelfResponsibilityKind | null {
  if (!flag) return null;
  if (isCircumventionFlag(flag)) return "circumvention";
  if (flag.has_sensitive_terms === true) return "sensitive";
  if (isSensitiveSelfResponsibilityRuleId(flag.rule_id)) return "sensitive";
  if (
    flag.merged_sources &&
    flag.merged_sources.some((src) => isSensitiveSelfResponsibilityRuleId(src.rule_id))
  ) {
    return "sensitive";
  }
  if (flag.has_sensitive_terms !== false && findPolicySensitiveTerms(flag.evidence).length > 0) {
    return "sensitive";
  }
  return null;
}

/** Hàm dùng chung client + server: cờ này có bắt buộc xác nhận tự chịu trách nhiệm trước khi bỏ qua hay không. */
export function requiresSelfResponsibility(flag?: SelfResponsibilityFlagLike): boolean {
  return getSelfResponsibilityKind(flag) !== null;
}

/** Lý do override tương ứng cho loại cảnh báo cần tự chịu trách nhiệm. */
export function selfResponsibilityReasonFor(flag?: SelfResponsibilityFlagLike): string | null {
  const kind = getSelfResponsibilityKind(flag);
  if (kind === "circumvention") return CIRCUMVENTION_DISMISS_REASON;
  if (kind === "sensitive") return SENSITIVE_DISMISS_REASON;
  return null;
}

/** Thông báo lỗi server trả về khi thiếu xác nhận tự chịu trách nhiệm. */
export function selfResponsibilityErrorFor(flag?: SelfResponsibilityFlagLike): string | null {
  const kind = getSelfResponsibilityKind(flag);
  if (kind === "circumvention") return CIRCUMVENTION_ACK_REQUIRED_ERROR;
  if (kind === "sensitive") return SENSITIVE_ACK_REQUIRED_ERROR;
  return null;
}

/** Kiểm tra lý do bỏ qua đã lưu có phải xác nhận tự chịu trách nhiệm cho cách viết lách kiểm duyệt hay không. */
export function isCircumventionSelfResponsibilityReason(reason?: string | null): boolean {
  return Boolean(reason && reason.trim() === CIRCUMVENTION_DISMISS_REASON);
}

/** Kiểm tra lý do bỏ qua đã lưu có phải xác nhận tự chịu trách nhiệm (lách kiểm duyệt HOẶC từ ngữ nhạy cảm) hay không. */
export function isSelfResponsibilityReason(reason?: string | null): boolean {
  if (!reason) return false;
  const trimmed = reason.trim();
  return trimmed === CIRCUMVENTION_DISMISS_REASON || trimmed === SENSITIVE_DISMISS_REASON;
}
