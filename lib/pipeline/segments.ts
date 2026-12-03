// Người giữ: Thùy (C10). Danh sách tệp khách TẠM từ hồ sơ mẫu GIC_02 mục 4.1 (workspace Ecomdy demo).
// Thay bằng cài đặt workspace khi Ngân gộp C06 (bảng AudienceSegment). Không sửa lib/types/.

export interface AudienceSegmentDraft {
  id: string;
  name: string;
  /** Tiêu chí nhận diện, đưa vào prompt bước 2. */
  criteria: string;
}

export const DEMO_SEGMENTS: readonly AudienceSegmentDraft[] = [
  { id: "S1", name: "Người bán có website riêng", criteria: "Bán qua website/DTC, thường bán xuyên biên giới" },
  { id: "S2", name: "Người bán TikTok Shop", criteria: "Bán trực tiếp trên TikTok Shop" },
  { id: "S3", name: "Nhà phát hành game/app", criteria: "Cần lượt cài đặt và chuyển đổi trong app" },
  {
    id: "S4",
    name: "Doanh nghiệp dịch vụ",
    criteria: "Làm đẹp, giáo dục, du lịch, bất động sản…; cần khách hàng tiềm năng",
  },
  {
    id: "S5",
    name: "Agency đối tác (white-label)",
    criteria: "Chạy quảng cáo TikTok cho khách hàng của chính họ",
  },
];

/**
 * D58 (Long chốt 04/12/2026): kịch bản B (Nắng Sân Trường Studio) ở chế độ Chiến dịch tắt bước nhóm khách,
 * không seed nhóm khách cho workspace này. Danh sách tệp ở trên là của Ecomdy, không dùng cho các workspace này.
 */
export const WORKSPACES_WITHOUT_CAMPAIGN_SEGMENTS: ReadonlySet<string> = new Set(["nang-san-truong-studio"]);

/** Bước nhóm khách có bị bỏ qua với workspace và chế độ này không (bỏ qua thì chỉ viết bài công khai chung). */
export function skipsSegmentStep(workspace: string, mode: "update" | "campaign"): boolean {
  return mode === "campaign" && WORKSPACES_WITHOUT_CAMPAIGN_SEGMENTS.has(workspace);
}
