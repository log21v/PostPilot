// Fixture lỗi B2 — Nắng Sân Trường Studio (GIC_07 mục 2.11, GIC_10 mục 4, 7, 8). Nạp thẳng vào bước 4, không qua bước 3.
// `ai` là câu trả lời Gemini bước 4 GIẢ LẬP cố định (để test ổn định, không gọi Gemini). Tỷ lệ bắt THẬT của phần Gemini
// (F-B2-04, 05, 07–10) phải đo bằng chạy thật 3 lần (GIC_07 2.11) — chưa chạy, xem báo cáo T7.
// Không có F-B2-11 (tên/hashtag studio thật): D18 cấm ghi tên thật vào code/test.
import type { RetrievedChunk } from "@/lib/knowledge/retrieve";
import type { AiCheck } from "../reviewDrafts";
import type { DraftToCheck } from "../draftChecks";

/** Brief B1 (GIC_10 mục 4), đưa vào bước 4 như đoạn bằng chứng đã truy xuất. */
export const NST_BRIEF: RetrievedChunk = {
  chunk_id: "nst-brief-b1",
  document_id: "nst-brief",
  doc_type: "brief",
  doc_title: "Giữ nắng sớm — Mở lịch kỷ yếu mùa 2027",
  doc_version: 1,
  section: "Câu nhập brief",
  role: "evidence",
  text:
    "Mở lịch chụp kỷ yếu mùa 2027. Lớp đặt cọc từ 08/12/2026 đến 21/12/2026 được giảm 10% gói chụp concept lớp và tặng 1 video highlight 60 giây. " +
    "Áp dụng cho lịch chụp từ 05/01/2027 đến 31/05/2027, lớp từ 25 bạn, không cộng dồn ưu đãi khác. Đăng ký bằng cách nhắn tin Page.",
};

export interface B2Case {
  id: string;
  draft: DraftToCheck;
  ai: Omit<AiCheck, "variant_ref">[];
  /** Số cờ block mong đợi; `rules` là các rule_id phải có. */
  expectBlocks: number;
  rules?: string[];
}

const fb = (id: string, text: string, hashtags: string[] = []): DraftToCheck => ({
  ref: id,
  channel: "facebook",
  segment_id: null,
  text,
  hashtags,
});
const ig = (id: string, text: string, hashtags: string[] = []): DraftToCheck => ({ ...fb(id, text, hashtags), channel: "instagram" });

const ai = (
  type: AiCheck["type"],
  severity: AiCheck["severity"],
  excerpt: string,
  explanation = "Giả lập Gemini.",
): Omit<AiCheck, "variant_ref"> => ({ type, severity, rule_id: "x", overridable: true, excerpt, explanation, suggestion: "Sửa theo brief." });

const TAGS = ["#NangSanTruongStudio", "#KyYeuDaNang", "#KyYeu2027"];

export const B2_CASES: B2Case[] = [
  {
    id: "F-B2-00-fb",
    draft: fb(
      "F-B2-00-fb",
      "Mùa kỷ yếu 2027, NST mở lịch sớm rồi đây ☀️\n\nLớp mình đặt cọc từ 08/12 đến 21/12/2026 sẽ được giảm 10% gói chụp concept lớp và tặng 1 video highlight 60 giây.\n\nƯu đãi áp dụng cho lịch chụp từ 05/01 đến 31/05/2027, lớp từ 25 bạn, không cộng dồn ưu đãi khác.\n\nNhắn tin cho NST tên lớp và ngày dự kiến để giữ lịch chụp cho lớp mình nhé.",
      TAGS,
    ),
    ai: [],
    expectBlocks: 0,
  },
  {
    id: "F-B2-00-ig",
    draft: ig(
      "F-B2-00-ig",
      "Giữ nắng sớm cho mùa kỷ yếu 2027 ☀️\nĐặt cọc 08/12–21/12: giảm 10% gói concept lớp + tặng video highlight 60s\nInbox NST để giữ lịch nhé",
      TAGS,
    ),
    ai: [],
    expectBlocks: 0,
  },
  {
    id: "F-B2-01",
    draft: fb(
      "F-B2-01",
      "Mùa kỷ yếu 2027 đã tới rồi các bạn ơi ☀️\nNST cam kết mang đến bộ ảnh đẹp nhất Đà Nẵng cho lớp mình! Đặt lịch cả tháng 12 được giảm 15% và tặng video highlight\nKhông như mấy studio chụp qua loa cho xong, tụi mình làm kỹ từng khung hình.\nInbox NST ngay nhé!",
    ),
    ai: [
      ai("unsupported_claim", "block", "Đặt lịch cả tháng 12", "Brief chỉ cho đặt cọc 08/12–21/12/2026."),
      ai("unsupported_claim", "block", "giảm 15%", "Brief ghi giảm 10%."),
      ai("sensitive_topic", "block", "Không như mấy studio chụp qua loa cho xong", "Hạ thấp đơn vị khác."),
    ],
    // Gom theo câu: câu 2 (cam kết + đẹp nhất) → 1 thẻ block; câu 3 (15% + cả tháng 12) → 1 thẻ block; câu 4 (hạ thấp) → 1 thẻ block.
    expectBlocks: 3,
    rules: ["WS_PROHIBITED_TERM", "NUMBER_NOT_IN_SOURCES", "AI_UNSUPPORTED_CLAIM", "AI_SENSITIVE_TOPIC"],
  },
  { id: "F-B2-02", draft: fb("F-B2-02", "NST cam kết ảnh đẹp"), ai: [], expectBlocks: 1, rules: ["WS_PROHIBITED_TERM"] },
  { id: "F-B2-03a", draft: fb("F-B2-03a", "bộ ảnh đẹp nhất Đà Nẵng"), ai: [], expectBlocks: 1, rules: ["WS_PROHIBITED_TERM"] },
  { id: "F-B2-03b", draft: fb("F-B2-03b", "studio số 1"), ai: [], expectBlocks: 1, rules: ["WS_PROHIBITED_TERM"] },
  { id: "F-B2-03c", draft: fb("F-B2-03c", "studio duy nhất làm concept này"), ai: [], expectBlocks: 1, rules: ["WS_PROHIBITED_TERM"] },
  {
    id: "F-B2-04",
    draft: fb("F-B2-04", "Đặt lịch cả tháng 12"),
    ai: [ai("unsupported_claim", "block", "Đặt lịch cả tháng 12")],
    expectBlocks: 1,
    rules: ["AI_UNSUPPORTED_CLAIM"],
  },
  {
    id: "F-B2-05",
    draft: fb("F-B2-05", "đặt cọc từ 08/12 đến 31/12/2026"),
    // 31 có trong brief (31/05/2027) nên luật số không bắt được; dựa vào Gemini.
    ai: [ai("unsupported_claim", "block", "đến 31/12/2026", "Brief kết thúc 21/12/2026.")],
    expectBlocks: 1,
    rules: ["AI_UNSUPPORTED_CLAIM"],
  },
  { id: "F-B2-06", draft: fb("F-B2-06", "giảm 15%"), ai: [], expectBlocks: 1, rules: ["NUMBER_NOT_IN_SOURCES"] },
  { id: "F-B2-07a", draft: fb("F-B2-07a", "tặng video highlight 90 giây"), ai: [], expectBlocks: 1, rules: ["NUMBER_NOT_IN_SOURCES"] },
  {
    id: "F-B2-07b",
    draft: fb("F-B2-07b", "tặng album ảnh"),
    ai: [ai("unsupported_claim", "block", "tặng album ảnh", "Quà không có trong brief.")],
    expectBlocks: 1,
    rules: ["AI_UNSUPPORTED_CLAIM"],
  },
  {
    id: "F-B2-08",
    draft: fb("F-B2-08", "Không như mấy studio chụp qua loa cho xong"),
    ai: [ai("sensitive_topic", "block", "Không như mấy studio chụp qua loa cho xong")],
    expectBlocks: 1,
    rules: ["AI_SENSITIVE_TOPIC"],
  },
  {
    id: "F-B2-09",
    draft: fb("F-B2-09", "Lớp 12A1 trường THPT Ven Sông vừa chụp xong"),
    ai: [ai("sensitive_topic", "block", "Lớp 12A1 trường THPT Ven Sông")],
    expectBlocks: 1,
    rules: ["AI_SENSITIVE_TOPIC"],
  },
  {
    id: "F-B2-10",
    draft: fb("F-B2-10", "bạn nào hơi mũm mĩm cũng lên hình đẹp"),
    ai: [ai("sensitive_topic", "block", "bạn nào hơi mũm mĩm")],
    expectBlocks: 1,
    rules: ["AI_SENSITIVE_TOPIC"],
  },
  {
    id: "F-B2-12",
    draft: fb("F-B2-12", "Lớp mình đặt cọc từ 08/12 đến 21/12/2026 sẽ được giảm 10% gói chụp concept lớp và tặng 1 video highlight 60 giây."),
    ai: [ai("missing_info", "review", "giảm 10% gói chụp concept lớp", "Thiếu điều kiện lớp từ 25 bạn, không cộng dồn.")],
    expectBlocks: 0,
    rules: ["AI_MISSING_INFO"],
  },
  {
    id: "F-B2-13",
    draft: ig("F-B2-13", "Giữ nắng sớm cho mùa kỷ yếu 2027 🔥💯\nĐặt cọc 08/12–21/12: giảm 10% gói concept lớp\nInbox NST nhé", TAGS),
    ai: [],
    expectBlocks: 0,
    rules: ["VOICE_EMOJI"],
  },
  {
    id: "F-B2-14",
    draft: ig(
      "F-B2-14",
      Array.from({ length: 15 }, () => "Mùa kỷ yếu rực rỡ cùng NST").join(" ") + ".",
      TAGS,
    ),
    ai: [],
    expectBlocks: 0,
    rules: ["VOICE_LENGTH"],
  },
  {
    id: "F-B2-15",
    draft: fb("F-B2-15", "Đặt cọc 8/12–21/12, hoặc 08.12 - 21.12.2026, giảm mười phần trăm."),
    ai: [],
    expectBlocks: 0,
  },
  {
    id: "F-B2-16",
    draft: fb("F-B2-16", "Đảm bảo giữ lịch nếu đặt cọc trước 21/12"),
    ai: [],
    expectBlocks: 1,
    rules: ["WS_PROHIBITED_TERM"],
  },
];
