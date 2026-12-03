// Người giữ: Thùy (C12). D59 (Long 04/12/2026): CNT-06 giữ không bỏ qua được, sửa 2 lời giải thích,
// bỏ dòng nguồn khi bài tự giới thiệu, tắt bước nhóm khách NST ở chế độ Cập nhật (test ở d58.test.ts).
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { Membership } from "@/lib/types/db";
import { toCheckRows } from "@/lib/pipeline/persist";
import { hasCitableSource, isSelfPublishedSource } from "@/lib/pipeline/generateVariants";
import { checkContent } from "./content";
import { checkSensitiveContextFraming } from "./policyChecks";
import { combineMergedFlags } from "./sentence";
import type { CheckFlag } from "./types";

const MEMBER = { id: "m1", user_id: "u1", workspace_id: "ws-1", role: "editor", created_at: "" } as Membership;
const FORBIDDEN = ["bóp tương tác", "hạn chế phân phối", "an toàn phân phối", "né bộ lọc", "bộ lọc"];

function expectNoReachWording(text: string) {
  const low = text.toLocaleLowerCase("vi");
  for (const w of FORBIDDEN) expect(low, w).not.toContain(w);
}

describe("D59: CNT-06 (đòi mật khẩu/OTP) giữ Chặn, không bỏ qua được", () => {
  it("cờ CNT-06 block + overridable false, DB lưu false", () => {
    const flag = checkContent("Nhập mã OTP để nhận quà").find((f) => f.rule_id === "CNT-06")!;
    expect(flag).toMatchObject({ severity: "block", overridable: false });
    const [row] = toCheckRows(MEMBER, "v1", [flag]);
    expect(row.overridable).toBe(false);
  });
});

describe("D59: 2 lời giải thích không nói theo kiểu giảm phân phối", () => {
  it("SENSITIVE_CONTEXT_FRAMING", () => {
    const [flag] = checkSensitiveContextFraming({
      text: "Bài viết chia sẻ về tình trạng tự tử hiện nay.\nNhiều bạn trẻ đang chịu áp lực lớn.",
      hashtags: ["#tutu", "#doisong"],
    });
    expect(flag.rule_id).toBe("SENSITIVE_CONTEXT_FRAMING");
    expectNoReachWording(flag.explanation);
  });

  it("thẻ gộp từ nhạy cảm (có và không có lời giải thích của AI)", () => {
    const base: CheckFlag = {
      rule_id: "CNT-01",
      category: "content",
      severity: "review",
      evidence: '"tự tử"',
      explanation: "Có từ nhạy cảm.",
      suggestion: "Xem lại.",
      overridable: true,
      detected_by: "code",
    };
    const reach: CheckFlag = { ...base, rule_id: "REACH_SENSITIVE_WORDING", severity: "info" };
    const ai: CheckFlag = { ...base, rule_id: "AI_SENSITIVE_TOPIC", explanation: "Chủ đề tự hại cần cẩn trọng.", detected_by: "gemini" };
    for (const merged of [combineMergedFlags(base, reach), combineMergedFlags(ai, base)]) {
      expectNoReachWording(merged.explanation);
      expect(merged.explanation).toContain("trang trọng");
    }
  });
});

describe("D59: bài tự giới thiệu không ghi dòng nguồn", () => {
  const self = { title: "Thông báo", publisher: "Nắng Sân Trường Studio", url: "", published_date: "2026-12-01" };

  it("nơi đăng trùng tên thương hiệu (không phân biệt hoa thường, dấu)", () => {
    expect(isSelfPublishedSource(self, "Nắng Sân Trường Studio")).toBe(true);
    expect(isSelfPublishedSource({ publisher: "nang san truong studio" }, "Nắng Sân Trường Studio")).toBe(true);
    expect(isSelfPublishedSource({ publisher: "Fanpage Ecomdy" }, "Ecomdy")).toBe(true);
    expect(isSelfPublishedSource({ publisher: "TikTok Newsroom" }, "Ecomdy")).toBe(false);
    expect(isSelfPublishedSource({ publisher: "Ecomdyx" }, "Ecomdy")).toBe(false);
  });

  it("tự giới thiệu → không citable, kể cả có ngày hoặc link", () => {
    expect(hasCitableSource(self, "Nắng Sân Trường Studio")).toBe(false);
    expect(hasCitableSource({ ...self, url: "https://vi.example.com/thong-bao" }, "Nắng Sân Trường Studio")).toBe(false);
  });

  it("nguồn bên ngoài vẫn ghi như cũ", () => {
    const ext = { title: "Smart+", publisher: "TikTok Newsroom", url: "https://newsroom.tiktok.com/x", published_date: "2024-10-07" };
    expect(hasCitableSource(ext, "Ecomdy")).toBe(true);
    expect(hasCitableSource(self)).toBe(true); // không truyền tên thương hiệu thì giữ luật cũ
  });
});
