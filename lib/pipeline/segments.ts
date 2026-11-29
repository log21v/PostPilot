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
