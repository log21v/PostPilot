import type { ContentStatus, MembershipRole } from "@/lib/types/db";

const nextStatuses: Record<ContentStatus, readonly ContentStatus[]> = {
  draft: ["pending_review"],
  pending_review: ["changes_requested", "approved"],
  changes_requested: ["pending_review"],
  approved: ["pending_review", "scheduled", "publishing"],
  scheduled: ["pending_review", "publishing"],
  publishing: ["published", "error"],
  published: [],
  error: ["publishing"],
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
