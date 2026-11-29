// Người giữ: Thùy (C12). Làm trước ở TC-2, chưa nối DB.
// Kiểu tạm trong lib/checks/; khi lib/types/db.ts (Ngân, C04) gộp thì khớp lại với bảng Check.

/** Mức cờ theo D24: block chặn gửi duyệt, review chặn đăng tới khi người duyệt quyết, info không chặn. */
export type CheckSeverity = "block" | "review" | "info";

export type CheckCategory = "platform_spec" | "content";

/** Một cờ kiểm tra, theo hợp đồng máy kiểm ở FIX_RULE_META_CONTENT.md §5. */
export interface CheckFlag {
  rule_id: string;
  category: CheckCategory;
  severity: CheckSeverity;
  /** Đoạn trích tối thiểu làm bằng chứng. Dữ liệu cá nhân đã được che. */
  evidence: string;
  explanation: string;
  suggestion: string;
  /** false: không có nút bỏ qua, server từ chối mọi yêu cầu bỏ qua (D24). */
  overridable: boolean;
}
