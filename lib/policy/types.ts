// Người giữ: Thùy (C12). Kiểu dữ liệu dùng chung cho bộ chính sách nội dung theo kênh.
// Nguồn: Tài liệu đội tổng hợp (Long cung cấp 03/12/2026, chưa kèm link Meta/Google).
import type { CheckSeverity } from "@/lib/checks/types";

export type PolicyChannel = "general" | "facebook" | "instagram" | "email";

export type PolicyFileName =
  | "CHINH_SACH_FACEBOOK_2026.md"
  | "CHINH_SACH_INSTAGRAM_2026.md"
  | "CHINH_SACH_EMAIL_MARKETING.md"
  | "CHU_DE_TU_NGU_NHAY_CAM.md"
  | "HUONG_DAN_VIET_LACH_ALGOSPEAK.md";

/** Metadata nguồn trích dẫn: tên file trong docs/chinh-sach/ và mục cụ thể. */
export interface PolicySource {
  file: PolicyFileName;
  section: string;
  /** Ghi chú nguồn tài liệu đội tổng hợp (chưa kèm link Meta/Google). */
  note: string;
}

export type SensitiveGroupId =
  | "medical_beauty"
  | "finance_mmo"
  | "real_estate_hec"
  | "ecommerce_counterfeit"
  | "education_guarantee"
  | "personal_attributes"
  | "politics_social"
  | "zero_tolerance";

/** Một nhóm chủ đề/từ ngữ nhạy cảm theo ngành từ CHU_DE_TU_NGU_NHAY_CAM.md. */
export interface SensitiveTermGroup {
  id: SensitiveGroupId;
  label: string;
  /** zero_tolerance = block (vẫn overridable theo D53); các nhóm còn lại = review. */
  severity: Extract<CheckSeverity, "block" | "review">;
  overridable: true;
  terms: readonly string[];
  /** Cách chuyển đổi an toàn làm gợi ý sửa cho người dùng. */
  safeAlternative: string;
  source: PolicySource;
}

/** Tóm tắt quy tắc ngắn gọn theo kênh để đưa vào prompt bước 4 (tối đa ~12 gạch đầu dòng/kênh). */
export interface ChannelPolicySummary {
  channel: PolicyChannel;
  title: string;
  bullets: readonly string[];
  source: PolicySource;
}

/** 7 nhóm ngữ nghĩa gốc từ HUONG_DAN_VIET_LACH_ALGOSPEAK.md Mục 1.1 (chỉ dùng ánh xạ Tầng 1 an toàn). */
export type EuphemismGroupId =
  | "mental_health_self_harm"
  | "violence_crime_weapons"
  | "controlled_substances"
  | "health_medical_claims"
  | "finance_scam_gambling"
  | "adult_hate_politics"
  | "reach_killers";

/** Một ánh xạ uyển ngữ Tầng 1: từ gốc → các cách diễn đạt an toàn, giữ nghĩa, trang trọng. */
export interface Tier1EuphemismEntry {
  term: string;
  euphemisms: readonly string[];
}

/** Nhóm ánh xạ uyển ngữ Tầng 1 kèm nguồn file + mục. Tuyệt đối KHÔNG chứa Tầng 2, 3, 4. */
export interface Tier1EuphemismGroup {
  id: EuphemismGroupId;
  label: string;
  entries: readonly Tier1EuphemismEntry[];
  source: PolicySource;
}
