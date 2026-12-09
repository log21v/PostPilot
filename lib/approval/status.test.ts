import { describe, expect, it } from "vitest";
import { contentHash } from "./hash";
import {
  canApprove,
  canCancelItem,
  canEdit,
  canEditItem,
  canPermanentlyDeleteItem,
  canRestoreItem,
  canTransition,
  editRequiresReapprovalWarning,
} from "./status";
import type { ContentStatus } from "@/lib/types/db";

// Rows and columns follow GIC_01 §8. Every pair including self-transitions is checked.
const states: ContentStatus[] = [
  "draft", "pending_review", "changes_requested", "approved",
  "scheduled", "publishing", "published", "error",
];
const allowed: ContentStatus[][] = [
  ["pending_review"],
  ["approved", "changes_requested"],
  ["pending_review"],
  ["pending_review", "scheduled", "publishing"],
  ["pending_review", "publishing"],
  ["published", "error"],
  [],
  ["publishing"],
];

describe("TC-APR-01", () => {
  states.forEach((from, row) => {
    it.each(states)("kiểm chuyển từ " + from + " sang %s", to => {
      expect(canTransition(from, to)).toBe(allowed[row].includes(to));
    });
  });
});

it("TC-APR-02: nội dung xuất bản xác định hash, kể cả thứ tự ảnh và hashtag", () => {
  const body = 'Bài mẫu\n"có dấu"';
  const hash = contentHash(body, ["a", "b"], ["#mẫu"]);
  expect(contentHash(body, ["a", "b"], ["#mẫu"])).toBe(hash);
  expect(contentHash(body + ".", ["a", "b"], ["#mẫu"])).not.toBe(hash);
  expect(contentHash(body, ["b", "a"], ["#mẫu"])).not.toBe(hash);
  expect(contentHash(body, ["a", "b"], [])).not.toBe(hash);
});

describe("TC-AUTH-02: quyền theo vai trò", () => {
  it.each([
    ["editor", true, false],
    ["reviewer", false, false],
    ["specialist", false, false],
    ["admin", true, true],
  ] as const)("%s — sửa: %s, duyệt: %s", (role, edit, approve) => {
    expect(canEdit(role)).toBe(edit);
    expect(canApprove(role)).toBe(approve);
  });
});

describe("Quyền Bản nháp (sửa, hủy, khôi phục, xóa vĩnh viễn)", () => {
  it("Long 07/12: chỉ admin sửa/hủy được mọi bài chưa đăng (reviewer cũ không còn quyền), không sửa/hủy/xóa được bài đã đăng", () => {
    expect(canEditItem("reviewer", "pending_review", false)).toBe(false);
    expect(canRestoreItem("reviewer", "cancelled")).toBe(false);
    for (const role of ["admin"] as const) {
      expect(canEditItem(role, "pending_review", false)).toBe(true);
      expect(canEditItem(role, "approved", false)).toBe(true);
      expect(canEditItem(role, "scheduled", false)).toBe(true);
      expect(canEditItem(role, "published", false)).toBe(false);
      expect(canEditItem(role, "cancelled", false)).toBe(false);

      expect(canCancelItem(role, "pending_review", false)).toBe(true);
      expect(canCancelItem(role, "scheduled", false)).toBe(true);
      expect(canCancelItem(role, "published", false)).toBe(false);

      expect(canRestoreItem(role, "cancelled")).toBe(true);
      expect(canRestoreItem(role, "pending_review")).toBe(false);

      expect(canPermanentlyDeleteItem(role, "cancelled")).toBe(true);
      expect(canPermanentlyDeleteItem(role, "published")).toBe(false);
      expect(canPermanentlyDeleteItem(role, "publishing")).toBe(false);
    }
  });

  it("editor chỉ sửa và hủy được bài của chính mình khi còn chờ duyệt, không khôi phục/xóa vĩnh viễn", () => {
    expect(canEditItem("editor", "pending_review", true)).toBe(true);
    expect(canEditItem("editor", "pending_review", false)).toBe(false);
    expect(canEditItem("editor", "approved", true)).toBe(false);
    expect(canEditItem("editor", "scheduled", true)).toBe(false);
    expect(canEditItem("editor", "published", true)).toBe(false);

    expect(canCancelItem("editor", "pending_review", true)).toBe(true);
    expect(canCancelItem("editor", "pending_review", false)).toBe(false);
    expect(canCancelItem("editor", "approved", true)).toBe(false);

    expect(canRestoreItem("editor", "cancelled")).toBe(false);
    expect(canPermanentlyDeleteItem("editor", "cancelled")).toBe(false);
  });

  it("cảnh báo hủy duyệt/hẹn giờ khi sửa bài đang approved hoặc scheduled", () => {
    expect(editRequiresReapprovalWarning("approved")).toBe(true);
    expect(editRequiresReapprovalWarning("scheduled")).toBe(true);
    expect(editRequiresReapprovalWarning("pending_review")).toBe(false);
  });
});
