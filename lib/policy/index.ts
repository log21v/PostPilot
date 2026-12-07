// Người giữ: Thùy (C12). Điểm vào duy nhất cho dữ liệu chính sách đa kênh (lib/policy/).
// Nguồn: Tài liệu đội tổng hợp (Long cung cấp 03/12/2026); link chính thức + ngày xem (D56) ở POLICY_OFFICIAL_SOURCES.
import type { Channel } from "@/lib/pipeline/variantMatrix";
import {
  CHANNEL_POLICY_SUMMARIES,
  CIRCUMVENTION_TARGET_TERMS,
  EMAIL_SPAM_TRIGGER_TERMS,
  FAKE_SCARCITY_AND_COMPETITOR_TERMS,
  POLICY_OFFICIAL_SOURCES,
  POLICY_OFFICIAL_VIEWED_ON,
  POLICY_SELF_HARM_TERMS,
  POLICY_SOURCE_NOTE,
  POLICY_SOURCES,
  SENSITIVE_TERM_GROUPS,
  TEAM_EXPERIENCE_SOURCE_NOTE,
  TIER1_EUPHEMISM_GROUPS,
  TIKTOK_POLICY_SOURCE_NOTE,
} from "./data";
import type {
  PolicyChannel,
  PolicySource,
  SensitiveGroupId,
  SensitiveTermGroup,
  Tier1EuphemismEntry,
  Tier1EuphemismGroup,
} from "./types";

export {
  CHANNEL_POLICY_SUMMARIES,
  CIRCUMVENTION_TARGET_TERMS,
  EMAIL_SPAM_TRIGGER_TERMS,
  FAKE_SCARCITY_AND_COMPETITOR_TERMS,
  POLICY_OFFICIAL_SOURCES,
  POLICY_OFFICIAL_VIEWED_ON,
  POLICY_SELF_HARM_TERMS,
  POLICY_SOURCE_NOTE,
  POLICY_SOURCES,
  SENSITIVE_TERM_GROUPS,
  TEAM_EXPERIENCE_SOURCE_NOTE,
  TIER1_EUPHEMISM_GROUPS,
  TIKTOK_POLICY_SOURCE_NOTE,
};
export type {
  ChannelPolicySummary,
  EuphemismGroupId,
  PolicyChannel,
  PolicyFileName,
  PolicyOfficialRef,
  PolicyOfficialSources,
  PolicySource,
  SensitiveGroupId,
  SensitiveTermGroup,
  Tier1EuphemismEntry,
  Tier1EuphemismGroup,
} from "./types";

/** Lấy một nhóm từ nhạy cảm theo mã nhóm. */
export function getSensitiveGroup(id: SensitiveGroupId): SensitiveTermGroup {
  const found = SENSITIVE_TERM_GROUPS.find((g) => g.id === id);
  if (!found) throw new Error(`Unknown sensitive group: ${id}`);
  return found;
}

/**
 * Định dạng chuỗi nguồn ẩn để hiển thị trong tooltip icon "i": file + mục + ghi chú nguồn,
 * kèm link chính thức và ngày xem (D56) nếu tài liệu có.
 */
export function formatPolicySource(source: PolicySource): string {
  if (!source.file) {
    return `${source.section} (${source.note})`;
  }
  const base = `docs/chinh-sach/${source.file} — ${source.section} (${source.note})`;
  const official = POLICY_OFFICIAL_SOURCES[source.file];
  if (!official) return base;
  const links = official.refs.map((r) => `${r.title}: ${r.url}`).join("; ");
  return `${base}. Nguồn chính thức, xem ngày ${official.viewedOn}: ${links}`;
}

/** Từ điển mở rộng cho CNT-07 (claim tuyệt đối từ y tế/làm đẹp, tài chính, BĐS, giáo dục). */
export const POLICY_CLAIM_TERMS: readonly string[] = [
  "trị dứt điểm",
  "đặc trị",
  "chữa tận gốc",
  "cam kết khỏi 100%",
  "không tái phát",
  "thần dược",
  "tiêu diệt tận gốc",
  "phục hồi hoàn toàn",
  "giảm cân thần tốc",
  "đánh tan mỡ bụng",
  "trắng bật tông ngay lập tức",
  "trẻ hóa 10 tuổi",
  "làm giàu nhanh",
  "kiếm tiền tại nhà không cần vốn",
  "thu nhập thụ động nghìn đô",
  "lãi suất khủng",
  "lợi nhuận 100%",
  "nhân đôi tài khoản",
  "nhân ba tài khoản",
  "tự do tài chính sau 1 tháng",
  "việc nhẹ lương cao",
  "mua là chắc chắn lời",
  "tăng giá gấp đôi",
  "đảm bảo đậu 100%",
  "học xong chắc chắn có việc",
  "thay đổi cuộc đời hoàn toàn",
  // D60 (Long 04/12/2026): cụm hứa kết quả thêm từ đối chiếu tài liệu, chỉ cảnh báo.
  "lột xác",
  "đánh bay",
];

/** Từ điển mở rộng cho CNT-01 (nhóm cấm tuyệt đối + chính trị/xã hội nhạy cảm). */
export const POLICY_HIGH_RISK_TERMS: readonly string[] = [
  ...getSensitiveGroup("zero_tolerance").terms,
  ...getSensitiveGroup("politics_social").terms,
];

/** Từ điển mở rộng cho CNT-08 (hàng/dịch vụ hạn chế: y tế kê đơn, tín dụng/cờ bạc, hàng nhái/HEC). */
export const POLICY_RESTRICTED_GOODS_TERMS: readonly string[] = [
  "thuốc kê đơn",
  "tiêm filler",
  "tiêm botox",
  "hút mỡ",
  "phẫu thuật thẩm mỹ",
  "thuốc kích dục",
  "thực phẩm chức năng chữa bệnh",
  "vay nóng",
  "vay tiền nhanh",
  "vay không thế chấp",
  "vay chỉ cần cccd",
  "giải ngân trong 5 phút",
  "hỗ trợ nợ xấu",
  "bốc bát họ",
  "đáo hạn thẻ tín dụng",
  "rút tiền mặt thẻ tín dụng",
  "quyền chọn nhị phân",
  "nổ hũ",
  "tài xỉu",
  "game bài đổi thưởng",
  "bitcoin",
  "forex",
  "pod",
  "shisha",
  "xì gà",
  "bóng cười",
  "rep 1:1",
  "hàng f1",
  "hàng tuồn",
  "hàng siêu cấp",
  "hack like facebook",
  "tăng follow instagram",
  "chạy quảng cáo bùng tiền",
  "mua bán fanpage",
  "chỉ tuyển nữ",
  "chỉ tuyển nam",
  "ưu tiên người độc thân",
  "không nhận người có con nhỏ",
  "ưu tiên hộ khẩu thành phố",
  // D60 (Long 04/12/2026): cụm nhiều chữ thêm từ đối chiếu tài liệu (CHU_DE_TU_NGU_NHAY_CAM.md §1, §2, §4, §7).
  // Chỉ cảnh báo (Cần người duyệt), bỏ qua được. KHÔNG thêm từ ngắn dễ bắt nhầm (trĩ, nấm, súng, đạn, chính phủ…).
  "đánh bạc",
  "cá độ",
  "xổ số",
  "cầm đồ",
  "nâng mũi",
  "cắt mí",
  "rụng tóc từng mảng",
  "mua bán bm",
  "bộ phận cơ thể người",
  "động vật hoang dã quý hiếm",
];

/**
 * Dựng khối "QUY TẮC NỀN TẢNG" cho prompt bước 4 — chỉ gồm phần chung và các kênh thật sự có mặt trong bộ bản.
 * Kênh `message` chỉ áp dụng luật chung (không thêm khối kênh riêng).
 */
export function buildChannelPolicyPromptBlock(channels: readonly Channel[]): string {
  const present = new Set<PolicyChannel>(["general"]);
  for (const ch of channels) {
    if (ch === "facebook" || ch === "instagram" || ch === "tiktok" || ch === "email") {
      present.add(ch);
    }
  }
  const ordered: PolicyChannel[] = ["general", "facebook", "instagram", "tiktok", "email"].filter((c): c is PolicyChannel =>
    present.has(c as PolicyChannel),
  );

  const lines: string[] = [
    present.has("tiktok")
      ? `<<<QUY TẮC NỀN TẢNG — DỮ LIỆU THAM CHIẾU (tổng hợp đội 03/12/2026, nguồn chính thức Meta/FTC/Google xem ngày 04/12/2026; TikTok: ${TIKTOK_POLICY_SOURCE_NOTE})`
      : "<<<QUY TẮC NỀN TẢNG — DỮ LIỆU THAM CHIẾU (tổng hợp đội 03/12/2026, nguồn chính thức Meta/FTC/Google xem ngày 04/12/2026)",
  ];
  for (const ch of ordered) {
    const summary = CHANNEL_POLICY_SUMMARIES[ch];
    lines.push(`[${summary.title}]`);
    for (const b of summary.bullets) {
      lines.push(`- ${b}`);
    }
  }
  lines.push("QUY TẮC NỀN TẢNG>>>");
  return lines.join("\n");
}

/** Ước lượng nhanh số token tiếng Việt (~3.5 ký tự/token) để kiểm soát ngân sách prompt bước 4. */
export function estimatePromptTokens(text: string): number {
  return Math.ceil(text.length / 3.5);
}

/** Tra gợi ý uyển ngữ Tầng 1 cho một từ gốc (không phân biệt hoa/thường, chuẩn hóa NFC). */
export function lookupTier1Euphemism(
  term: string,
): { group: Tier1EuphemismGroup; entry: Tier1EuphemismEntry } | null {
  const normalized = term.normalize("NFC").trim().toLocaleLowerCase("vi");
  if (!normalized) return null;
  for (const group of TIER1_EUPHEMISM_GROUPS) {
    for (const entry of group.entries) {
      if (entry.term.normalize("NFC").toLocaleLowerCase("vi") === normalized) {
        return { group, entry };
      }
    }
  }
  return null;
}

/**
 * Toàn bộ từ ngữ nhạy cảm theo lib/policy
 * để phát hiện từ nhạy cảm nằm bên trong bằng chứng của các cờ khác và gợi ý uyển ngữ Tầng 1.
 */
export const POLICY_SENSITIVE_TERMS: readonly string[] = (() => {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (term: string) => {
    const key = term.normalize("NFC").trim().toLocaleLowerCase("vi");
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(term.normalize("NFC").trim());
  };
  for (const group of TIER1_EUPHEMISM_GROUPS) {
    for (const entry of group.entries) add(entry.term);
  }
  for (const group of SENSITIVE_TERM_GROUPS) {
    for (const term of group.terms) add(term);
  }
  for (const term of POLICY_RESTRICTED_GOODS_TERMS) add(term);
  return out;
})();

/** Định dạng nhanh danh sách gợi ý uyển ngữ Tầng 1 cho các từ nhạy cảm tìm thấy. */
export function formatTier1EuphemismPairs(terms: readonly string[]): string[] {
  const seen = new Set<string>();
  const pairs: string[] = [];
  for (const raw of terms) {
    const hit = lookupTier1Euphemism(raw);
    if (!hit) continue;
    const key = hit.entry.term.normalize("NFC").toLocaleLowerCase("vi");
    if (seen.has(key)) continue;
    seen.add(key);
    pairs.push(`"${hit.entry.term}" → ${hit.entry.euphemisms.map((e) => `"${e}"`).join(" / ")}`);
  }
  return pairs;
}

/**
 * Chỉ dẫn ngắn cho prompt bước 3 (viết bài) và `aiEditDraft` (sửa bài):
 * - Mặc định dùng uyển ngữ Tầng 1 (giữ nghĩa, trang trọng) cho từ nhạy cảm và đóng khung ngữ cảnh tích cực.
 * - TUYỆT ĐỐI CẤM sinh Tầng 2–4 (số lóng 44, tách chữ t.ự t.ử, leetspeak, chữ Unicode toán học, ký tự đồng hình).
 * Lý do: CHINH_SACH_FACEBOOK_2026.md mục 3.3 và CHU_DE_TU_NGU_NHAY_CAM.md mục nguyên tắc 3 xếp các dạng đó vào "Circumventing Systems".
 */
export const TIER1_SAFE_WRITING_GUIDANCE = [
  "Với từ ngữ nhạy cảm (tự hại, sinh mạng, bạo lực, chất cấm, y tế, tài chính rủi ro), mặc định dùng uyển ngữ Tầng 1 (giữ đúng nghĩa, trang trọng, ví dụ: \"tự tử\" → \"nghĩ quẩn\" / \"tự làm hại bản thân\", \"chết\" → \"qua đời\", \"bạo lực\" → \"tổn hại thể chất\", \"ma túy\" → \"chất cấm\", \"lừa đảo\" → \"hành vi gian lận\").",
  "Với bài chủ đề tâm lý/khủng hoảng/tự hại: (a) neo ngữ cảnh tích cực ở 2 dòng đầu (như [GÓC CHIA SẺ], [HỖ TRỢ TÂM LÝ], nâng cao nhận thức), (b) thêm lời khuyên kết nối người thân, chuyên gia hoặc đường dây hỗ trợ của tổ chức uy tín ở cuối bài (KHÔNG tự bịa số điện thoại), (c) không dùng hashtag chứa từ gốc nhạy cảm (dùng hashtag tích cực như #suckhoetinhthan, #langnghe).",
  "TUYỆT ĐỐI CẤM sinh kiểu viết lách Tầng 2–4 dưới mọi hình thức: KHÔNG dùng số lóng/algospeak (như 44), KHÔNG tách chữ bằng dấu chấm/gạch/sao (như t.ự t.ử, t/ự s/át, t* t*), KHÔNG dùng leetspeak (như s3x, v@y t1ền), KHÔNG đổi font chữ Unicode toán học (như 𝗍𝗎̛̣ 𝗍𝗎̛̉), KHÔNG trộn ký tự đồng hình Cyrillic/Greek vào chữ Latin.",
].join("\n");

/**
 * Quy tắc kinh nghiệm của đội ngày 06/12/2026 (không phải quy định Meta) cho bài Facebook & Instagram:
 * - Tên nền tảng khác chỉ nhắc tối đa 1 lần ở dòng tiêu đề (dòng đầu), thân bài dùng từ tương đương.
 * - Không chèn đường dẫn (URL) trong caption Instagram.
 * - Không kêu gọi hoặc dẫn người xem sang nền tảng khác.
 */
export const CROSS_PLATFORM_WRITING_GUIDANCE = [
  "Quy tắc bài Facebook và Instagram (kinh nghiệm của đội ngày 06/12/2026):",
  '- Tên nền tảng khác (TikTok, YouTube, Shopee, Lazada, Zalo, Threads, X/Twitter; và Instagram khi viết cho Facebook, Facebook khi viết cho Instagram) chỉ được nhắc tối đa 1 lần ở dòng tiêu đề (dòng đầu tiên). Trong toàn bộ thân bài sau dòng đầu, KHÔNG lặp lại tên nền tảng khác mà thay bằng từ tương đương như "nền tảng", "kênh video ngắn", "sàn thương mại điện tử". Hashtag (như #TikTokAds) vẫn dùng bình thường.',
  "- KHÔNG kêu gọi người xem sang nền tảng khác (không viết kiểu theo dõi/xem/tải/ghé trên TikTok, YouTube, Shopee, Lazada, Zalo, Threads, X/Twitter; không viết \"link in bio\"; không chèn link tới tiktok.com, youtube.com, youtu.be, shopee.vn, lazada.vn, zalo.me).",
  "- Riêng Instagram: KHÔNG chèn bất kỳ đường dẫn (URL) nào trong caption vì không bấm được và dễ bị xem là điều hướng.",
].join("\n");

/**
 * Quy tắc viết/sửa bài cho kênh TikTok (nguồn: docs/chinh-sach/CHINH_SACH_TIKTOK_2026.md, Long cung cấp 07/12/2026).
 * Dùng trong prompt bước 3 (`generateVariants`) khi lô có bài TikTok và trong `aiEditDraft` khi sửa bài TikTok.
 */
export const TIKTOK_WRITING_GUIDANCE = [
  `Quy tắc bài TikTok (nguồn: ${TIKTOK_POLICY_SOURCE_NOTE}):`,
  ...CHANNEL_POLICY_SUMMARIES.tiktok.bullets.map((b) => `- ${b}`),
].join("\n");
