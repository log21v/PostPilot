// Người giữ: Thùy (C12). Luật chính sách đa kênh (Facebook, Instagram, Email, chung) kiểm bằng code.
// Tất cả luật `review` ở đây đi qua lớp ứng viên ngữ cảnh ở bước 4 (không chặn cứng theo chữ rời).
// KHÔNG đưa bất kỳ mã luật nào ở đây vào HARD_PLATFORM_SPEC_RULE_IDS (D53).
import type { Channel } from "@/lib/pipeline/variantMatrix";
import {
  CIRCUMVENTION_TARGET_TERMS,
  EMAIL_SPAM_TRIGGER_TERMS,
  FAKE_SCARCITY_AND_COMPETITOR_TERMS,
  POLICY_SOURCES,
  formatPolicySource,
  getSensitiveGroup,
} from "@/lib/policy";
import { splitSentences } from "./sentence";
import { findTerms, foldVietnamese } from "./text";
import { checkEngagementBait } from "./engagementBait";
import type { CheckFlag } from "./types";

// Giấy 2.20 T2: luật câu kéo tương tác chuyển sang engagementBait.ts; giữ export ở đây cho nơi gọi cũ.
export { checkEngagementBait };

const PERSONAL_ATTRIBUTE_PATTERNS: readonly RegExp[] = [
  /\b(?:bạn|anh\/chị|quý\s+khách)\s+(?:có\s+)?(?:đang\s+)?(?:bị|mắc|gặp\s+tình\s+trạng|nợ(?:\s+nần)?|thất\s+nghiệp|béo(?:\s+phì)?|thừa\s+cân|hói(?:\s+đầu)?|rụng\s+tóc|mụn|nám|trầm\s+cảm|lo\s+âu|mất\s+gốc|cảm\s+thấy\s+mình\s+thất\s+bại|thất\s+bại|yếu\s+sinh\s+lý|hiếm\s+muộn|vô\s+sinh|thiếu\s+tự\s+tin|đau\s+nhức|mất\s+ngủ)(?=$|[^\p{L}\p{N}])/giu,
  /\b(?:dành\s+cho|gặp\s+gỡ)\s+(?:những\s+)?người\s+(?:thu\s+nhập\s+thấp|khuyết\s+tật|béo\s+phì|độc\s+thân\s+theo\s+đạo|da\s+đen|nợ\s+xấu)(?=$|[^\p{L}\p{N}])/giu,
];

// Quy tắc kinh nghiệm của đội 06/12/2026 (không phải quy định Meta): B1, B2, B3.
const OFFPLATFORM_REDIRECT_PATTERNS: readonly RegExp[] = [
  /\b(?:theo\s+dõi|follow|xem(?:\s+thêm|\s+video|\s+chi\s+tiết|\s+ngay)?|tải(?:\s+app|\s+ứng\s+dụng)?|ghé(?:\s+thăm|\s+ngay|\s+shop)?|sang|qua|đăng\s+ký|subscribe|mua(?:\s+ngay|\s+hàng)?|đặt\s+mua|chốt\s+đơn|nhắn(?:\s+tin)?|liên\s+hệ|truy\s+cập|tìm(?:\s+kiếm)?)(?:\s+[\p{L}\p{N}_-]+){0,4}\s+(?:(?:trên|tại|ở|qua|sang|vào)\s+)?(?:kênh\s+|trang\s+|shop\s+|gian\s+hàng\s+|tài\s+khoản\s+)?(?:tiktok|youtube|shopee|lazada|zalo|threads|x\/twitter|twitter\/x|twitter)(?=$|[^\p{L}\p{N}_])/giu,
  /\b(?:theo\s+dõi|follow|xem(?:\s+thêm|\s+ngay)?|ghé|sang|qua|đăng\s+ký|nhắn|liên\s+hệ|truy\s+cập)(?:\s+[\p{L}\p{N}_-]+){0,4}\s+(?:trên|tại|ở|qua|sang)\s+(?:nền\s+tảng\s+|mạng\s+xã\s+hội\s+)?X(?=$|[^\p{L}\p{N}_])/gu,
  /\blink\s+(?:in|ở|trên|trong|tại)\s+bio\b/giu,
  /(?<![@\w.-])(?:https?:\/\/)?(?:www\.|m\.|vt\.)?(?:tiktok\.com|youtube\.com|youtu\.be|shopee\.vn|lazada\.vn|zalo\.me)(?:\/[^\s"'“”‘’<>)\],;!?]*)?/gi,
];

const IG_CAPTION_URL_RE =
  /(?<![@\w.-])(?:https?:\/\/[^\s"'“”‘’<>)\]]+|www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s"'“”‘’<>)\]]*)?|(?:[a-z0-9-]+\.)+(?:com|vn|net|org|io|co|me|be|ly|gg|app|dev|edu|gov|info|biz|tv|ai|shop|store|online|site|xyz)(?:\/[^\s"'“”‘’<>)\]]*)?)/gi;

const INLINE_HASHTAG_RE = /(?<![\p{L}\p{N}_&])#[\p{L}\p{N}_]+/gu;

const OFFPLATFORM_REDIRECT_FOR_TIKTOK_PATTERNS: readonly RegExp[] = [
  /\b(?:theo\s+dõi|follow|xem(?:\s+thêm|\s+video|\s+chi\s+tiết|\s+ngay)?|tải(?:\s+app|\s+ứng\s+dụng)?|ghé(?:\s+thăm|\s+ngay|\s+shop)?|sang|qua|đăng\s+ký|subscribe|mua(?:\s+ngay|\s+hàng)?|đặt\s+(?:mua|hàng)|chốt\s+đơn|nhắn(?:\s+tin)?|liên\s+hệ|truy\s+cập|tìm(?:\s+kiếm)?)(?:\s+[\p{L}\p{N}_-]+){0,4}\s+(?:(?:trên|tại|ở|qua|sang|vào)\s+)?(?:kênh\s+|trang\s+|shop\s+|gian\s+hàng\s+|tài\s+khoản\s+)?(?:facebook|instagram|youtube|shopee|lazada|zalo|threads|x\/twitter|twitter\/x|twitter)(?=$|[^\p{L}\p{N}_])/giu,
  /\b(?:theo\s+dõi|follow|xem(?:\s+thêm|\s+ngay)?|ghé|sang|qua|đăng\s+ký|nhắn|liên\s+hệ|truy\s+cập)(?:\s+[\p{L}\p{N}_-]+){0,4}\s+(?:trên|tại|ở|qua|sang)\s+(?:nền\s+tảng\s+|mạng\s+xã\s+hội\s+)?X(?=$|[^\p{L}\p{N}_])/gu,
  /\blink\s+(?:in|ở|trên|trong|tại)\s+bio\b/giu,
  /(?<![@\w.-])(?:https?:\/\/)?(?:www\.|m\.)?(?:facebook\.com|fb\.com|instagram\.com|youtube\.com|youtu\.be|shopee\.vn|lazada\.vn|zalo\.me)(?:\/[^\s"'“”‘’<>)\],;!?]*)?/gi,
  // CHINH_SACH_TIKTOK_2026.md §2.3: số điện thoại, mã QR, điều hướng sang website ngoài.
  /(?<!\d)(?:\+?84|0)(?:3|5|7|8|9)\d(?:[\s.-]?\d){7}(?!\d)/g,
  /(?<!\d)(?:1800|1900)[\s.-]?\d{4,6}(?!\d)/g,
  /\b(?:quét\s+)?mã\s+qr\b/giu,
  /\b(?:truy\s+cập|vào|ghé|xem(?:\s+(?:thêm|tại|ở|trên))?|đặt(?:\s+(?:hàng|mua))?(?:\s+(?:tại|ở|trên))?|mua(?:\s+(?:ngay|hàng))?(?:\s+(?:tại|ở|trên))?)\s+(?:website|trang\s+web)\b|\b(?:website|trang\s+web)\s+(?:chính\s+thức|của\s+(?:shop|mình|chúng\s+tôi|chúng\s+mình|thương\s+hiệu)|bên\s+ngoài)\b/giu,
];

const TIKTOK_COMMERCIAL_SIGNAL_PATTERNS: readonly RegExp[] = [
  /(?<![\p{L}\p{N}_])(?:giá(?:\s+(?:chỉ|ưu\s+đãi|tốt|sốc|bán|gốc|niêm\s+yết|hạt\s+dẻ))?|khuyến\s+mã?i|ưu\s+đãi|giảm\s+giá|mua(?:\s+(?:ngay|hàng|sắm|online))?|đặt\s+(?:hàng|mua|lịch|chỗ)|chốt\s+đơn|giỏ\s+hàng|voucher|mã\s+giảm|tặng\s+kèm|sale|freeship|miễn\s+phí\s+vận\s+chuyển)(?=$|[^\p{L}\p{N}_])/giu,
  /(?<!\d)\d+(?:[.,]\d+)?\s*(?:đ|₫|vnđ|vnd)(?=$|[^\p{L}\p{N}_])/giu,
];

const OTHER_PLATFORMS_FOR_FB_RE =
  /(?<![\p{L}\p{N}_#])(?:x\/twitter|twitter\/x|tiktok|youtube|shopee|lazada|zalo|threads|twitter|instagram)(?=$|[^\p{L}\p{N}_])/giu;

const OTHER_PLATFORMS_FOR_IG_RE =
  /(?<![\p{L}\p{N}_#])(?:x\/twitter|twitter\/x|tiktok|youtube|shopee|lazada|zalo|threads|twitter|facebook)(?=$|[^\p{L}\p{N}_])/giu;

const OTHER_PLATFORMS_FOR_TIKTOK_RE =
  /(?<![\p{L}\p{N}_#])(?:x\/twitter|twitter\/x|facebook|instagram|youtube|shopee|lazada|zalo|threads|twitter)(?=$|[^\p{L}\p{N}_])/giu;

const FAKE_SCARCITY_PATTERNS: readonly RegExp[] = [
  /\bchỉ\s+còn\s+\d+\s+suất\s+cuối(?:\s+cùng)?\b/giu,
  /\b(?:tốt|rẻ|mạnh|vượt\s+trội)\s+hơn\s+(?:hãng|đối\s+thủ|thương\s+hiệu)\b/giu,
];

const URL_OR_EMAIL_RE = /(?:https?:\/\/\S+|www\.\S+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/gi;
const OBFUSCATED_SEP_RE = /[\p{L}\p{N}][._*\-/][\p{L}\p{N}]/u;
const LEETSPEAK_TOKEN_RE = /(?:\p{L}[01345@$]|[01345@$]\p{L})/u;
// Mathematical Alphanumeric Symbols (U+1D400–U+1D7FF) và ký tự ℎ (U+210E) hay dùng khi đổi font Unicode kiểu YayText.
const MATH_ALPHANUM_RE = /[\u{1D400}-\u{1D7FF}\u210E]/u;
const LATIN_SCRIPT_RE = /\p{Script=Latin}/u;
const CYRILLIC_OR_GREEK_RE = /[\p{Script=Cyrillic}\p{Script=Greek}]/u;

const LEET_MAP: Readonly<Record<string, string>> = {
  "@": "a",
  "4": "a",
  "3": "e",
  "1": "i",
  "0": "o",
  $: "s",
  "5": "s",
};

function deobfuscateChunk(chunk: string): string {
  const withoutSeparators = chunk.replace(/(?<=[\p{L}\p{N}@$])[._*\-/]+(?=[\p{L}\p{N}@$])/gu, "");
  return withoutSeparators.replace(/[@$01345]/g, (ch) => LEET_MAP[ch] ?? ch);
}

function hasHomoglyphMix(token: string): boolean {
  return LATIN_SCRIPT_RE.test(token) && CYRILLIC_OR_GREEK_RE.test(token);
}

function collectRegexMatches(text: string, patterns: readonly RegExp[]): string[] {
  const hits: string[] = [];
  const seen = new Set<string>();
  for (const re of patterns) {
    for (const m of text.matchAll(re)) {
      const val = m[0].trim();
      const key = val.toLocaleLowerCase("vi");
      if (val && !seen.has(key)) {
        seen.add(key);
        hits.push(val);
      }
    }
  }
  return hits;
}

function sentenceUnitsOf(text: string): string[] {
  const { sentences } = splitSentences(text);
  if (sentences.length > 0) return sentences.map((s) => s.text);
  return text.trim() ? [text] : [];
}

/** POL_PERSONAL_ATTRIBUTE: gọi thẳng hoặc ám chỉ đặc điểm/tình trạng tiêu cực của người đọc (tách theo từng câu). */
export function checkPersonalAttributes(text: string): CheckFlag[] {
  const group = getSensitiveGroup("personal_attributes");
  const flags: CheckFlag[] = [];
  for (const sentence of sentenceUnitsOf(text)) {
    const hits = collectRegexMatches(sentence, PERSONAL_ATTRIBUTE_PATTERNS);
    if (hits.length === 0) continue;
    flags.push({
      rule_id: "POL_PERSONAL_ATTRIBUTE",
      category: "content",
      severity: "review",
      evidence: hits.map((h) => `"${h}"`).join(", "),
      explanation:
        "Câu chữ đang gọi thẳng hoặc ám chỉ tình trạng cá nhân của người xem (sức khỏe, ngoại hình, tài chính...), dễ bị nền tảng hạn chế phân phối.",
      suggestion: group.safeAlternative,
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(POLICY_SOURCES.sensitivePersonalAttr),
    });
  }
  return flags;
}

/**
 * POL_CIRCUMVENTION: phát hiện hành vi cố tình né bộ lọc (tách chữ g.i.ả.m c.â.n / t.ự t.ử / t/ự s/át,
 * leetspeak v@y t1ền / s3x, chữ Unicode toán học U+1D400–U+1D7FF như 𝗍𝗎̛̣ 𝗍𝗎̛̉, hoặc ký tự đồng hình Cyrillic/Greek lẫn trong chữ Latin).
 * Không coi số đơn thuần (như "44") là lách để tránh báo nhầm.
 *
 * Lý do: docs/chinh-sach/CHINH_SACH_FACEBOOK_2026.md mục 3.3 và docs/chinh-sach/CHU_DE_TU_NGU_NHAY_CAM.md
 * mục nguyên tắc 3 xếp kiểu viết này vào "Circumventing Systems".
 */
function collectCircumventionHits(text: string): string[] {
  const cleaned = text.replace(URL_OR_EMAIL_RE, " ");
  const tokens = cleaned
    .split(/\s+/)
    .map((t) => t.replace(/^["'“”‘’([{]+|["'“”‘’)\]}.,;:!?]+$/g, ""))
    .filter(Boolean);

  const hits: string[] = [];
  const seen = new Set<string>();
  const addHit = (raw: string) => {
    const key = raw.toLocaleLowerCase("vi");
    if (!seen.has(key)) {
      seen.add(key);
      hits.push(raw);
    }
  };

  // 1) Phát hiện chữ Unicode toán học (U+1D400–U+1D7FF) — gom các token liền nhau thành 1 cụm.
  let idx = 0;
  while (idx < tokens.length) {
    if (MATH_ALPHANUM_RE.test(tokens[idx])) {
      const group: string[] = [tokens[idx]];
      idx += 1;
      while (idx < tokens.length && MATH_ALPHANUM_RE.test(tokens[idx])) {
        group.push(tokens[idx]);
        idx += 1;
      }
      addHit(group.join(" "));
      continue;
    }
    // 2) Phát hiện ký tự đồng hình Cyrillic/Greek lẫn trong chữ Latin.
    if (hasHomoglyphMix(tokens[idx])) {
      addHit(tokens[idx]);
    }
    idx += 1;
  }

  // 3) Phát hiện tách chữ bằng dấu (t.ự t.ử, t/ự s/át, g.i.ả.m c.â.n) và leetspeak (v@y t1ền, s3x).
  const targetFolded = CIRCUMVENTION_TARGET_TERMS.map((t) => foldVietnamese(t));

  for (let i = 0; i < tokens.length; i += 1) {
    for (let len = 1; len <= 3 && i + len <= tokens.length; len += 1) {
      const slice = tokens.slice(i, i + len);
      if (!slice.some((tok) => OBFUSCATED_SEP_RE.test(tok) || LEETSPEAK_TOKEN_RE.test(tok))) {
        continue;
      }
      const raw = slice.join(" ");
      const decoded = deobfuscateChunk(raw);
      const decodedFolded = foldVietnamese(decoded).replace(/\s+/g, " ").trim();
      const rawFolded = foldVietnamese(raw).replace(/\s+/g, " ").trim();
      if (decodedFolded === rawFolded) continue;

      const matched = targetFolded.some((t) => decodedFolded === t);
      if (matched) {
        addHit(raw);
      }
    }
  }

  return hits;
}

export function checkCircumvention(text: string): CheckFlag[] {
  const flags: CheckFlag[] = [];
  for (const sentence of sentenceUnitsOf(text)) {
    const hits = collectCircumventionHits(sentence);
    if (hits.length === 0) continue;
    flags.push({
      rule_id: "POL_CIRCUMVENTION",
      category: "content",
      severity: "review",
      evidence: hits.map((h) => `"${h}"`).join(", "),
      explanation:
        "Kiểu viết này bị nền tảng xếp vào lỗi lách hệ thống, có thể khóa trang; nên dùng uyển ngữ.",
      suggestion:
        "Viết tiếng Việt chuẩn và dùng uyển ngữ Tầng 1 an toàn thay vì tách chữ, đổi font Unicode toán học hoặc trộn ký tự đồng hình.",
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(POLICY_SOURCES.sensitiveCore),
    });
  }
  return flags;
}

/** POL_FAKE_SCARCITY: tạo khan hiếm giả tạo hoặc so sánh trực tiếp đối thủ (tách theo từng câu). */
export function checkFakeScarcity(text: string): CheckFlag[] {
  const flags: CheckFlag[] = [];
  for (const sentence of sentenceUnitsOf(text)) {
    const termHits = findTerms(sentence, FAKE_SCARCITY_AND_COMPETITOR_TERMS);
    const patternHits = collectRegexMatches(sentence, FAKE_SCARCITY_PATTERNS);
    const combined = [...new Set([...termHits, ...patternHits])];
    if (combined.length === 0) continue;
    flags.push({
      rule_id: "POL_FAKE_SCARCITY",
      category: "content",
      severity: "review",
      evidence: combined.map((h) => `"${h}"`).join(", "),
      explanation:
        "Nội dung có cụm tạo cảm giác khan hiếm quá đà hoặc so sánh trực tiếp với đối thủ, dễ gây hiểu nhầm và bị nền tảng hạn chế.",
      suggestion:
        "Nêu thời hạn, số lượng ưu đãi thật theo kế hoạch và tập trung vào ưu điểm của chính thương hiệu.",
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(POLICY_SOURCES.sensitiveEcommerce),
    });
  }
  return flags;
}

const EMAIL_PUNCT_ABUSE_RE = /(?:!{3,}|\?{3,}|\${3,})/g;
const EMAIL_FAKE_REPLY_RE = /^(?:re|fwd?)\s*:/i;
const EMAIL_UNSUBSCRIBE_RE = /(?:hủy\s+đăng\s+ký|ngừng\s+nhận|từ\s+chối\s+nhận|unsubscribe|opt[\s-]?out)/iu;
const EMAIL_ADDRESS_RE =
  /(?:địa\s+chỉ|trụ\s+sở|văn\s+phòng|số\s+\d+[^,\n]{1,35}(?:đường|phố|quận|phường|tp\.|thành\s+phố)|(?:quận|phường|tp\.|thành\s+phố)\s+[\p{L}\d]|address\s*:|\[địa\s+chỉ\])/iu;

function firstNonEmptyLine(text: string): string {
  return (
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean) ?? ""
  );
}

/** Các luật kiểm tra riêng cho kênh Email (không chạy cho Facebook, Instagram, Tin nhắn). */
export function checkEmailPolicy(subject: string | undefined, text: string): CheckFlag[] {
  const flags: CheckFlag[] = [];
  const headline = (subject ?? "").trim() || firstNonEmptyLine(text);
  const combined = [subject ?? "", text].filter(Boolean).join("\n");

  // EMAIL_SUBJECT_CAPS: tiêu đề/dòng đầu viết HOA toàn bộ (tối thiểu 4 chữ cái).
  if (headline) {
    const letters = headline.match(/\p{L}/gu) ?? [];
    if (
      letters.length >= 4 &&
      headline === headline.toLocaleUpperCase("vi") &&
      headline !== headline.toLocaleLowerCase("vi")
    ) {
      flags.push({
        rule_id: "EMAIL_SUBJECT_CAPS",
        category: "platform_spec",
        severity: "review",
        evidence: `"${headline}"`,
        explanation: "Tiêu đề hoặc dòng mở đầu email đang viết IN HOA toàn bộ, dễ bị bộ lọc đánh dấu là thư rác.",
        suggestion: "Chỉ viết hoa chữ cái đầu câu và tên riêng để email trông tự nhiên, đáng tin cậy hơn.",
        overridable: true,
        detected_by: "code",
        policy_source: formatPolicySource(POLICY_SOURCES.emailSubjectFormat),
      });
    }
  }

  // EMAIL_PUNCT_ABUSE: lạm dụng !!!, ???, $$$.
  const punctHits = [...new Set(combined.match(EMAIL_PUNCT_ABUSE_RE) ?? [])];
  if (punctHits.length > 0) {
    flags.push({
      rule_id: "EMAIL_PUNCT_ABUSE",
      category: "platform_spec",
      severity: "review",
      evidence: punctHits.map((h) => `"${h}"`).join(", "),
      explanation: "Email đang lặp nhiều dấu chấm than, dấu hỏi hoặc ký hiệu tiền tệ liên tiếp, dễ rơi vào hộp thư rác.",
      suggestion: "Giữ tối đa một dấu câu ở cuối câu và diễn đạt thông tin rõ ràng.",
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(POLICY_SOURCES.emailSubjectFormat),
    });
  }

  // EMAIL_FAKE_REPLY: Re:/Fwd: giả ở đầu tiêu đề.
  if (headline && EMAIL_FAKE_REPLY_RE.test(headline)) {
    const prefix = headline.match(EMAIL_FAKE_REPLY_RE)?.[0] ?? "Re:";
    flags.push({
      rule_id: "EMAIL_FAKE_REPLY",
      category: "platform_spec",
      severity: "review",
      evidence: `"${prefix}"`,
      explanation: "Tiêu đề email mở đầu như thư trả lời hoặc chuyển tiếp giả, dễ khiến người nhận mất tin tưởng và bị lọc thư rác.",
      suggestion: "Bỏ tiền tố trả lời/chuyển tiếp giả ở đầu tiêu đề và ghi rõ nội dung chính của email.",
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(POLICY_SOURCES.emailSubjectFormat),
    });
  }

  // EMAIL_SPAM_TRIGGER: cụm từ kích hoạt bộ lọc Spam (bảng mục 8 file 4, tách theo từng câu).
  for (const sentence of sentenceUnitsOf(combined)) {
    const spamHits = findTerms(sentence, EMAIL_SPAM_TRIGGER_TERMS);
    if (spamHits.length === 0) continue;
    flags.push({
      rule_id: "EMAIL_SPAM_TRIGGER",
      category: "content",
      severity: "review",
      evidence: spamHits.map((h) => `"${h}"`).join(", "),
      explanation: "Email có cụm từ dễ kích hoạt bộ lọc thư rác (khẩn cấp giả, miễn phí tuyệt đối hoặc giống thư lừa đảo).",
      suggestion: "Thay bằng cách diễn đạt trung thực, nêu rõ lợi ích và thời hạn thực tế của chương trình.",
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(POLICY_SOURCES.sensitiveEmailSpam),
    });
  }

  // EMAIL_UNSUBSCRIBE_MISSING: mức info, gợi ý thêm link hủy đăng ký.
  if (!EMAIL_UNSUBSCRIBE_RE.test(combined)) {
    flags.push({
      rule_id: "EMAIL_UNSUBSCRIBE_MISSING",
      category: "platform_spec",
      severity: "info",
      evidence: "Chưa có dòng hủy đăng ký",
      explanation: "Email tiếp thị nên có liên kết hủy đăng ký rõ ràng ở chân thư để tuân thủ quy định hộp thư đến.",
      suggestion: 'Thêm dòng cuối thư, ví dụ: "Nếu không muốn nhận tin nữa, bạn có thể bấm Hủy đăng ký tại đây."',
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(POLICY_SOURCES.emailUnsubscribe),
    });
  }

  // EMAIL_ADDRESS_MISSING: mức info, gợi ý thêm địa chỉ doanh nghiệp ở chân email.
  if (!EMAIL_ADDRESS_RE.test(combined)) {
    flags.push({
      rule_id: "EMAIL_ADDRESS_MISSING",
      category: "platform_spec",
      severity: "info",
      evidence: "Chưa có địa chỉ doanh nghiệp",
      explanation: "Email tiếp thị nên ghi địa chỉ văn phòng hoặc trụ sở doanh nghiệp ở chân thư để tăng độ tin cậy và đúng chuẩn quốc tế.",
      suggestion: "Thêm địa chỉ liên hệ của thương hiệu ở cuối email (ví dụ: Địa chỉ: ...).",
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(POLICY_SOURCES.emailAddress),
    });
  }

  return flags;
}

const MENTAL_HEALTH_TOPIC_TERMS: readonly string[] = [
  "tự tử",
  "tự sát",
  "rạch tay",
  "tự hại",
  "tự làm hại bản thân",
  "nghĩ quẩn",
  "rời bỏ cuộc sống",
  "khủng hoảng tâm lý",
  "trầm cảm",
  "rối loạn lo âu",
  "sức khỏe tâm thần",
  "sức khỏe tinh thần",
];

const POSITIVE_ANCHOR_PATTERNS: readonly RegExp[] = [
  /\[\s*(?:góc\s+chia\s+sẻ|cảnh\s+báo\s+an\s+toàn|hỗ\s+trợ\s+tâm\s+lý|chia\s+sẻ|cảnh\s+báo|nâng\s+cao\s+nhận\s+thức)\s*\]/iu,
  /(?:nâng\s+cao\s+nhận\s+thức|bảo\s+vệ\s+cộng\s+đồng|hỗ\s+trợ\s+tâm\s+lý|chăm\s+sóc\s+sức\s+khỏe\s+(?:tinh\s+thần|tâm\s+thần)|phòng\s+ngừa|cảnh\s+báo\s+an\s+toàn|lắng\s+nghe|thấu\s+hiểu|đồng\s+hành)/iu,
];

const SUPPORT_ENDING_RE =
  /(?:người\s+thân|gia\s+đình|chuyên\s+gia|bác\s+sĩ\s+tâm\s+lý|tư\s+vấn\s+tâm\s+lý|đường\s+dây|tổng\s+đài|tổ\s+chức\s+hỗ\s+trợ|tìm\s+kiếm\s+sự\s+(?:giúp\s+đỡ|hỗ\s+trợ)|đừng\s+(?:ngần\s+ngại|một\s+mình))/iu;

const SENSITIVE_HASHTAG_STEMS: readonly string[] = [
  "tutu",
  "tusat",
  "tuhai",
  "rachtay",
  "chet",
  "tuvong",
  "baoluc",
  "luadao",
  "matuy",
  "cobac",
];

function extractHashtagsFromDraft(text: string, hashtags?: readonly string[]): string[] {
  const inlineTags = text.match(/#[\p{L}\p{N}_]+/gu) ?? [];
  const all = [...(hashtags ?? []), ...inlineTags]
    .map((h) => h.trim())
    .filter((h) => h.startsWith("#") && h.length > 1);
  return [...new Set(all)];
}

/**
 * SENSITIVE_CONTEXT_FRAMING (mức info, bỏ qua được):
 * Kiểm đóng khung ngữ cảnh cho bài về tâm lý/khủng hoảng/tự hại (HUONG_DAN_VIET_LACH_ALGOSPEAK.md §4.1, §4.2 Lớp 1):
 * (a) Neo ngữ cảnh tích cực ở 2 dòng đầu;
 * (b) Lời khuyên kết nối người thân/chuyên gia/đường dây hỗ trợ uy tín ở cuối (KHÔNG tự bịa số điện thoại);
 * (c) Không dùng hashtag chứa từ gốc nhạy cảm (gợi ý #suckhoetinhthan, #langnghe).
 */
export function checkSensitiveContextFraming(draft: {
  subject?: string;
  text: string;
  hashtags?: readonly string[];
}): CheckFlag[] {
  const allHashtags = extractHashtagsFromDraft(draft.text, draft.hashtags);
  const badHashtags = allHashtags.filter((tag) => {
    const stem = foldVietnamese(tag.slice(1)).replace(/[^a-z0-9]/g, "");
    return SENSITIVE_HASHTAG_STEMS.some((s) => stem === s || stem.includes(s));
  });

  const combinedText = [draft.subject ?? "", draft.text].filter(Boolean).join("\n");
  const isMentalHealthTopic =
    findTerms(combinedText, MENTAL_HEALTH_TOPIC_TERMS).length > 0 ||
    badHashtags.some((tag) => {
      const stem = foldVietnamese(tag.slice(1)).replace(/[^a-z0-9]/g, "");
      return ["tutu", "tusat", "tuhai", "rachtay"].some((s) => stem.includes(s));
    });

  if (!isMentalHealthTopic && badHashtags.length === 0) return [];

  const nonEmptyLines = combinedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const firstTwoLines = nonEmptyLines.slice(0, 2).join(" ");
  const endingLines =
    nonEmptyLines.length <= 2
      ? combinedText
      : nonEmptyLines.slice(Math.max(1, nonEmptyLines.length - 3)).join(" ");

  const missing: string[] = [];
  const suggestions: string[] = [];

  if (isMentalHealthTopic) {
    const hasPositiveAnchor = POSITIVE_ANCHOR_PATTERNS.some((re) => re.test(firstTwoLines));
    if (!hasPositiveAnchor) {
      missing.push("chưa có neo ngữ cảnh tích cực ở 2 dòng đầu");
      suggestions.push(
        "Mở đầu 2 dòng đầu bằng nhãn ngữ cảnh tích cực (ví dụ: [GÓC CHIA SẺ], [HỖ TRỢ TÂM LÝ], nâng cao nhận thức).",
      );
    }

    const hasSupportEnding = SUPPORT_ENDING_RE.test(endingLines);
    if (!hasSupportEnding) {
      missing.push("chưa có lời khuyên kết nối hỗ trợ ở cuối bài");
      suggestions.push(
        "Thêm lời khuyên kết nối người thân, chuyên gia tâm lý hoặc chèn đường dây hỗ trợ của tổ chức uy tín (do bạn tự xác nhận) ở cuối bài.",
      );
    }
  }

  if (badHashtags.length > 0) {
    missing.push(`hashtag chứa từ gốc nhạy cảm (${badHashtags.join(", ")})`);
    suggestions.push(
      `Thay hashtag ${badHashtags.join(", ")} bằng hashtag chủ đề tích cực như #suckhoetinhthan, #langnghe.`,
    );
  }

  if (missing.length === 0) return [];

  return [
    {
      rule_id: "SENSITIVE_CONTEXT_FRAMING",
      category: "content",
      severity: "info",
      evidence:
        badHashtags.length > 0
          ? badHashtags.map((h) => `"${h}"`).join(", ")
          : "Thiếu đóng khung ngữ cảnh hỗ trợ",
      explanation: `Bài về chủ đề nhạy cảm/tâm lý: ${missing.join("; ")}. Đóng khung ngữ cảnh đầy đủ giúp người đọc và người duyệt hiểu đúng mục đích hỗ trợ của bài.`,
      suggestion: suggestions.join(" "),
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(POLICY_SOURCES.algospeakContextFraming),
    },
  ];
}

/**
 * POL_OFFPLATFORM_REDIRECT (quy tắc kinh nghiệm đội 06/12/2026, không phải quy định Meta):
 * Câu kéo người xem sang nền tảng khác (theo dõi/xem/tải/ghé/follow... trên TikTok, YouTube, Shopee, Lazada, Zalo, Threads, X/Twitter;
 * "link in bio"; hoặc link tới tiktok.com, youtube.com, youtu.be, shopee.vn, lazada.vn, zalo.me). Áp cho Facebook và Instagram.
 */
export function checkOffplatformRedirect(channel: Channel, text: string): CheckFlag[] {
  if (channel !== "facebook" && channel !== "instagram" && channel !== "tiktok") return [];
  const patterns =
    channel === "tiktok" ? OFFPLATFORM_REDIRECT_FOR_TIKTOK_PATTERNS : OFFPLATFORM_REDIRECT_PATTERNS;
  const flags: CheckFlag[] = [];
  for (const sentence of sentenceUnitsOf(text)) {
    const hits = collectRegexMatches(sentence, patterns).map((h) =>
      h.replace(/[.,;:!?]+$/, ""),
    );
    const unique = [...new Set(hits.filter(Boolean))];
    if (unique.length === 0) continue;
    flags.push({
      rule_id: "POL_OFFPLATFORM_REDIRECT",
      category: "platform_spec",
      // Long 07/12: bài không được kéo sang nền tảng khác → Phải sửa (vẫn bỏ qua được kèm lý do, D53).
      severity: "block",
      evidence: unique.map((h) => `"${h}"`).join(", "),
      explanation:
        "Bài có lời kêu gọi hoặc đường dẫn kéo người xem sang nền tảng khác, dễ bị giảm hiển thị.",
      suggestion:
        "Bỏ lời kêu gọi và đường dẫn sang nền tảng khác; giữ người xem tương tác trực tiếp tại bài đăng.",
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(
        channel === "tiktok" ? POLICY_SOURCES.tiktokOffplatform : POLICY_SOURCES.teamCrossPlatform,
      ),
    });
  }
  return flags;
}

/**
 * Link trong bài (Long 07/12: bài không được gắn link, kể cả chân bài → Phải sửa, bỏ qua được kèm lý do theo D53).
 * Instagram giữ mã IG_LINK_IN_CAPTION; Facebook, TikTok dùng POST_LINK.
 */
const LINK_EXPLANATION: Record<"facebook" | "instagram" | "tiktok", string> = {
  facebook: "Bài có link dẫn ra ngoài. Bài Facebook có link ra ngoài thường được hiển thị cho ít người hơn.",
  instagram: "Link trong caption Instagram không bấm được và có thể bị xem là điều hướng.",
  tiktok: "Link trong mô tả video TikTok không bấm được.",
};

export function checkInstagramLinkInCaption(channel: Channel, text: string): CheckFlag[] {
  if (channel !== "facebook" && channel !== "instagram" && channel !== "tiktok") return [];
  const flags: CheckFlag[] = [];
  for (const sentence of sentenceUnitsOf(text)) {
    const rawHits = [...sentence.matchAll(IG_CAPTION_URL_RE)]
      .map((m) => m[0].replace(/[.,;:!?]+$/, "").trim())
      .filter(Boolean);
    const unique = [...new Set(rawHits)];
    if (unique.length === 0) continue;
    flags.push({
      rule_id: channel === "instagram" ? "IG_LINK_IN_CAPTION" : "POST_LINK",
      category: "platform_spec",
      severity: "block",
      evidence: unique.map((h) => `"${h}"`).join(", "),
      explanation: LINK_EXPLANATION[channel],
      suggestion: "Xóa link khỏi bài; nếu cần, đăng link ở bình luận đầu tiên.",
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(POLICY_SOURCES.teamCrossPlatform),
    });
  }
  return flags;
}

function stripHashtagsAndUrls(text: string): string {
  return text
    .replace(IG_CAPTION_URL_RE, " ")
    .replace(URL_OR_EMAIL_RE, " ")
    .replace(INLINE_HASHTAG_RE, " ");
}

function collectOtherPlatformMatches(
  channel: "facebook" | "instagram" | "tiktok",
  text: string,
): string[] {
  const cleaned = stripHashtagsAndUrls(text);
  const re =
    channel === "facebook"
      ? OTHER_PLATFORMS_FOR_FB_RE
      : channel === "instagram"
        ? OTHER_PLATFORMS_FOR_IG_RE
        : OTHER_PLATFORMS_FOR_TIKTOK_RE;
  const hits: string[] = [];
  for (const m of cleaned.matchAll(re)) {
    if (m[0]) hits.push(m[0]);
  }
  return hits;
}

/**
 * POL_OTHER_PLATFORM_MENTION (quy tắc kinh nghiệm đội 06/12/2026, không phải quy định Meta):
 * Tên nền tảng khác chỉ được xuất hiện tối đa 1 lần ở dòng tiêu đề (dòng đầu tiên không rỗng).
 * Mỗi câu ở thân bài (sau dòng đầu) nhắc tên nền tảng khác → review, bỏ qua được, gợi ý đổi sang từ tương đương.
 * Hashtag (#TikTokAds) không tính. Trên TikTok, nhắc chính TikTok không bị coi là nền tảng khác.
 */
export function checkOtherPlatformMentions(channel: Channel, text: string): CheckFlag[] {
  if (channel !== "facebook" && channel !== "instagram" && channel !== "tiktok") return [];
  const lines = text.split(/\r?\n/);
  const firstNonEmptyIdx = lines.findIndex((l) => l.trim().length > 0);
  if (firstNonEmptyIdx === -1) return [];

  const flags: CheckFlag[] = [];
  const firstLine = lines[firstNonEmptyIdx].trim();
  const titleHits = collectOtherPlatformMatches(channel, firstLine);
  if (titleHits.length > 1) {
    flags.push({
      rule_id: "POL_OTHER_PLATFORM_MENTION",
      category: "platform_spec",
      severity: "review",
      evidence: firstLine,
      explanation:
        "Dòng tiêu đề đang nhắc tên nền tảng khác nhiều hơn một lần, dễ khiến bài đăng bị giảm hiển thị.",
      suggestion:
        'Chỉ giữ tối đa một lần nhắc ở dòng tiêu đề; các chỗ khác đổi sang từ tương đương như "nền tảng", "kênh video ngắn" hoặc "sàn thương mại điện tử".',
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(
        channel === "tiktok" ? POLICY_SOURCES.tiktokOffplatform : POLICY_SOURCES.teamCrossPlatform,
      ),
    });
  }

  const bodyLines = lines
    .slice(firstNonEmptyIdx + 1)
    .filter((line) => !/^\s*nguồn\s*:/iu.test(line));
  const bodyText = bodyLines.join("\n");
  if (!bodyText.trim()) return flags;

  for (const sentence of sentenceUnitsOf(bodyText)) {
    const bodyHits = collectOtherPlatformMatches(channel, sentence);
    if (bodyHits.length === 0) continue;
    flags.push({
      rule_id: "POL_OTHER_PLATFORM_MENTION",
      category: "platform_spec",
      // Long 07/12: bài không được nhắc nền tảng khác → Phải sửa (bỏ qua được kèm lý do, D53).
      severity: "block",
      evidence: sentence,
      explanation:
        "Thân bài đang nhắc tên nền tảng khác; chỉ nên nhắc tối đa một lần ở dòng tiêu đề để tránh giảm hiển thị.",
      suggestion:
        'Đổi sang từ tương đương như "nền tảng", "kênh video ngắn" hoặc "sàn thương mại điện tử".',
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(
        channel === "tiktok" ? POLICY_SOURCES.tiktokOffplatform : POLICY_SOURCES.teamCrossPlatform,
      ),
    });
  }

  return flags;
}

/**
 * TIKTOK_COMMERCIAL_DISCLOSURE (mức info, bỏ qua được, KHÔNG vào nhóm cứng D53):
 * Bài TikTok có dấu hiệu quảng bá sản phẩm/dịch vụ (giá, khuyến mãi, mua, đặt hàng, ưu đãi...)
 * → nhắc bật "Công bố nội dung thương mại" khi đăng (CHINH_SACH_TIKTOK_2026.md §1.3).
 */
export function checkTikTokCommercialDisclosure(channel: Channel, text: string): CheckFlag[] {
  if (channel !== "tiktok") return [];
  const hits = collectRegexMatches(text, TIKTOK_COMMERCIAL_SIGNAL_PATTERNS);
  if (hits.length === 0) return [];
  return [
    {
      rule_id: "TIKTOK_COMMERCIAL_DISCLOSURE",
      category: "platform_spec",
      severity: "info",
      evidence: hits.slice(0, 4).map((h) => `"${h}"`).join(", "),
      explanation:
        "Bài TikTok có dấu hiệu quảng bá sản phẩm/dịch vụ. Nhớ bật Công bố nội dung thương mại khi đăng để tránh bị giảm phân phối.",
      suggestion: "Nhớ bật Công bố nội dung thương mại khi đăng trên TikTok.",
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(POLICY_SOURCES.tiktokCommercialDisclosure),
    },
  ];
}

/** Chạy toàn bộ luật chính sách theo kênh cho một bản nháp (tin nhắn chỉ chạy luật chung). */
export function checkChannelPolicies(draft: {
  channel: Channel;
  subject?: string;
  text: string;
  hashtags?: readonly string[];
}): CheckFlag[] {
  const full = [draft.subject ?? "", draft.text, (draft.hashtags ?? []).join(" ")].filter(Boolean).join("\n");
  const flags: CheckFlag[] = [
    ...checkPersonalAttributes(full),
    ...checkCircumvention(full),
    ...checkFakeScarcity(full),
    ...checkSensitiveContextFraming(draft),
  ];

  if (draft.channel === "facebook" || draft.channel === "instagram") {
    flags.push(...checkEngagementBait(draft.channel, full));
    flags.push(...checkOffplatformRedirect(draft.channel, draft.text));
    flags.push(...checkOtherPlatformMentions(draft.channel, draft.text));
  }

  if (draft.channel === "tiktok") {
    const redirectFlags = checkOffplatformRedirect(draft.channel, draft.text);
    flags.push(...checkEngagementBait(draft.channel, full));
    flags.push(...redirectFlags);
    flags.push(...checkOtherPlatformMentions(draft.channel, draft.text));
    flags.push(...checkTikTokCommercialDisclosure(draft.channel, draft.text));
    // Tránh trùng cờ giữa POST_LINK và POL_OFFPLATFORM_REDIRECT trên cùng URL đối thủ (vd shopee.vn).
    const redirectEv = redirectFlags.map((f) => f.evidence.toLocaleLowerCase("vi"));
    for (const linkFlag of checkInstagramLinkInCaption(draft.channel, draft.text)) {
      const linkEv = linkFlag.evidence.toLocaleLowerCase("vi");
      if (redirectEv.some((ev) => ev.includes(linkEv))) continue;
      flags.push(linkFlag);
    }
  }

  if (draft.channel === "facebook" || draft.channel === "instagram") {
    flags.push(...checkInstagramLinkInCaption(draft.channel, draft.text));
  }

  if (draft.channel === "email") {
    flags.push(...checkEmailPolicy(draft.subject, draft.text));
  }

  return flags;
}
