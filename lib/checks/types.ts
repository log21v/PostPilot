// Người giữ: Thùy (C12). Làm trước ở TC-2, chưa nối DB.
// Kiểu tạm trong lib/checks/; khi lib/types/db.ts (Ngân, C04) gộp thì khớp lại với bảng Check.

/** Mức cờ theo D24: block chặn gửi duyệt, review chặn đăng tới khi người duyệt quyết, info không chặn. */
export type CheckSeverity = "block" | "review" | "info";

/**
 * platform_spec: quy cách nền tảng; content: từ cấm, claim, nhạy cảm; grounding: bám nguồn (số liệu, ngày, ID);
 * structure: đúng ma trận tệp × kênh, biến cá nhân hóa; voice: giọng văn thương hiệu; image: ảnh (hàm của Ngân).
 */
export type CheckCategory = "platform_spec" | "content" | "grounding" | "structure" | "voice" | "image";

export interface MergedFlagSource {
  rule_id: string;
  evidence: string;
  explanation: string;
  suggestion?: string;
  detected_by?: "code" | "gemini" | "image";
  /** Nguồn chính sách tham chiếu (file + mục), hiển thị ẩn trong tooltip "i". */
  policy_source?: string;
}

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
  /** Ai phát hiện: luật code, Gemini bước 4, hay hàm kiểm ảnh. Không có = code (TC-2). */
  detected_by?: "code" | "gemini" | "image";
  /** Nguồn chính sách tham chiếu (file + mục), hiển thị ẩn trong tooltip "i". */
  policy_source?: string;
  /** Khi nhiều cờ cùng 1 vấn đề được gộp thành 1 thẻ, lưu đủ cờ nguồn để ghi nhận/bỏ qua đồng thời. */
  merged_sources?: readonly MergedFlagSource[];
  /** true khi thẻ (kể cả cờ khác như thiếu nguồn) có chứa từ ngữ nhạy cảm theo lib/policy để UI bật xác nhận & chọn cách sửa. */
  has_sensitive_terms?: boolean;
}
