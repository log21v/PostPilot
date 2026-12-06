import type { ContentStatus, MembershipRole } from "@/lib/types/db";

const nextStatuses: Record<ContentStatus, readonly ContentStatus[]> = {
  draft: ["pending_review", "cancelled"],
  pending_review: ["changes_requested", "approved", "cancelled"],
  changes_requested: ["pending_review", "cancelled"],
  approved: ["pending_review", "scheduled", "publishing", "cancelled"],
  scheduled: ["pending_review", "publishing", "cancelled"],
  publishing: ["published", "error"],
  published: [],
  error: ["publishing", "cancelled"],
  cancelled: ["pending_review"],
};

export function canTransition(from: ContentStatus, to: ContentStatus): boolean {
  return nextStatuses[from].includes(to);
}

/** Vai trò được bấm "Duyệt bài này" (C13 lõi). */
export function canApprove(role: MembershipRole): boolean {
  return role === "reviewer" || role === "admin";
}

/** Vai trò được sửa nội dung bản nháp hoặc bản đã duyệt (C13 lõi). */
export function canEdit(role: MembershipRole): boolean {
  return role === "editor" || role === "admin";
}

/** Trạng thái không cho sửa (đã đăng, đang đăng, đã hủy). */
const NON_EDITABLE_STATUSES: ReadonlySet<string> = new Set([
  "published",
  "publishing",
  "cancelled",
]);

/** Trạng thái editor được tự sửa/hủy bài của chính mình. */
const EDITOR_OWN_EDITABLE_STATUSES: ReadonlySet<string> = new Set([
  "draft",
  "pending_review",
  "changes_requested",
]);

/**
 * Quyền mở màn Tạo bài mới để sửa bài (?edit=itemId):
 * - Bài đã đăng / đang đăng / đã hủy: không cho sửa.
 * - reviewer / admin: sửa được bài đang chờ duyệt, đã duyệt, đã hẹn giờ, lỗi.
 * - editor: chỉ sửa được bài của chính mình khi còn chờ duyệt / cần sửa / nháp.
 */
export function canEditItem(
  role: MembershipRole,
  status: string,
  isOwner: boolean,
): boolean {
  if (NON_EDITABLE_STATUSES.has(status)) return false;
  if (role === "reviewer" || role === "admin") return true;
  if (role === "editor" && isOwner && EDITOR_OWN_EDITABLE_STATUSES.has(status)) {
    return true;
  }
  return false;
}

/**
 * Quyền hủy bài (chuyển sang mục Đã hủy):
 * - Bài đã đăng / đang đăng / đã hủy: không cho hủy.
 * - reviewer / admin: hủy được bài chưa đăng.
 * - editor: hủy được bài của chính mình khi còn chờ duyệt / cần sửa / nháp.
 */
export function canCancelItem(
  role: MembershipRole,
  status: string,
  isOwner: boolean,
): boolean {
  if (NON_EDITABLE_STATUSES.has(status)) return false;
  if (role === "reviewer" || role === "admin") return true;
  if (role === "editor" && isOwner && EDITOR_OWN_EDITABLE_STATUSES.has(status)) {
    return true;
  }
  return false;
}

/** Quyền khôi phục bài từ Đã hủy về Chờ duyệt: chỉ reviewer/admin. */
export function canRestoreItem(role: MembershipRole, status: string): boolean {
  return status === "cancelled" && (role === "reviewer" || role === "admin");
}

/** Quyền xóa vĩnh viễn bài chưa đăng (chỉ reviewer/admin, không cho xóa bài đã đăng/đang đăng). */
export function canPermanentlyDeleteItem(role: MembershipRole, status: string): boolean {
  if (status === "published" || status === "publishing") return false;
  return role === "reviewer" || role === "admin";
}

/** Quyền xóa bài đã đăng (trên nền tảng và DB): chỉ reviewer/admin, chặn khi đang đăng. */
export function canDeletePublishedItem(role: MembershipRole, status: string): boolean {
  if (status === "publishing") return false;
  return role === "reviewer" || role === "admin";
}

/** Sửa bài đang ở trạng thái này cần cảnh báo hủy hẹn giờ và đưa về Chờ duyệt. */
export function editRequiresReapprovalWarning(status: string): boolean {
  return status === "approved" || status === "scheduled";
}

