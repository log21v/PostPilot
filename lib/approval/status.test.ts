import { describe, expect, it } from "vitest";
import { contentHash } from "./hash";
import { canApprove, canEdit, canTransition } from "./status";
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
    ["reviewer", false, true],
    ["specialist", false, false],
    ["admin", true, true],
  ] as const)("%s — sửa: %s, duyệt: %s", (role, edit, approve) => {
    expect(canEdit(role)).toBe(edit);
    expect(canApprove(role)).toBe(approve);
  });
});
