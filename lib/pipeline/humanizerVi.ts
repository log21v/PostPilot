// Người giữ: Thùy. Humanizer tiếng Việt: viết lại cho tiếng Việt từ ý tưởng của blader/humanizer
// (https://github.com/blader/humanizer, giấy phép MIT; danh sách dấu hiệu dựa trên "Signs of AI writing" của Wikipedia).
// Hai lớp, KHÔNG tốn thêm lần gọi AI:
//   1. HUMANIZER_VI_RULES: chỉ dẫn trong prompt viết bài / AI sửa bài.
//   2. checkAiTone(): kiểm bằng code, gắn cờ mức Thông tin (bỏ qua được) khi bài còn dấu hiệu "giọng AI";
//      checkEmoji(): đội đã bỏ emoji (Long 06/12/2026), bài có emoji thì gắn cờ Cần người duyệt.
// Nguyên tắc giữ nguyên của humanizer: KHÔNG được đổi hay làm mất dữ kiện, tên, con số, ngày, điều kiện.
import type { CheckFlag } from "@/lib/checks/types";

export const HUMANIZER_VI_RULES = [
  "VIẾT NHƯ NGƯỜI THẬT (humanizer tiếng Việt). Giữ nguyên MỌI dữ kiện, tên, con số, ngày, điều kiện; chỉ đổi cách nói. Tránh các dấu hiệu văn AI:",
  "- Không dựng tương phản cho kêu: \"không chỉ… mà còn…\", \"không phải… mà là…\". Nói thẳng điều cần nói.",
  "- Không mở màn rào đón: \"Hãy cùng…\", \"Bạn có biết?\", \"Điều đặc biệt là…\", \"Và đây là…\". Vào thẳng nội dung.",
  "- Không câu kết một dòng sáo rỗng hay khẩu hiệu (\"Còn chần chừ gì nữa?\", \"Đừng bỏ lỡ!\"); CTA là một câu mời tự nhiên.",
  "- Không thổi phồng: tránh \"nâng tầm\", \"hành trình\", \"đỉnh cao\", \"bùng nổ\", \"siêu phẩm\", \"đẳng cấp\", \"hoàn hảo\", \"trọn vẹn\", \"kiến tạo\", \"vươn tầm\"; dùng từ thường, cụ thể.",
  "- Không liệt kê bộ ba cho đủ nhịp; liệt kê đúng số ý có thật.",
  "- Không mượn uy tín mơ hồ (\"các chuyên gia cho rằng\", \"nhiều nghiên cứu chỉ ra\") khi không có nguồn cụ thể.",
  "- Không câu kiểu chatbot (\"Dưới đây là…\", \"Hy vọng bài viết…\", \"Nếu bạn cần thêm…\").",
  "- Không dùng emoji, không in đậm trang trí, không gạch ngang (—) nối câu liên tục. Hạn chế gạch đầu dòng: viết câu liền mạch, chỉ liệt kê (dấu •) khi có từ 3 ý song song trở lên.",
  "- Câu dài ngắn xen kẽ; ưu tiên chủ ngữ rõ, động từ cụ thể; dùng đúng cách xưng hô của thương hiệu.",
].join("\n");

interface TonePattern {
  label: string;
  re: RegExp;
  /** true: một lần xuất hiện đã đủ gắn cờ. false: chỉ tính khi có thêm dấu hiệu khác. */
  strong: boolean;
}

/** Ranh giới từ cho tiếng Việt: `\b` của JS chỉ hiểu chữ ASCII nên không bắt được "đỉnh", "đừng"... */
const L = "(?<![\\p{L}\\p{N}])";
const R = "(?![\\p{L}\\p{N}])";
const words = (src: string, flags = "iu") => new RegExp(`${L}(?:${src})${R}`, flags);

const TONE_PATTERNS: readonly TonePattern[] = [
  { label: "không chỉ… mà còn…", re: words("không\\s+chỉ[^.!?\\n]{1,80}?mà\\s+còn"), strong: true },
  { label: "không phải… mà là…", re: words("không\\s+phải[^.!?\\n]{1,60}?mà\\s+là"), strong: true },
  {
    label: "mở màn rào đón",
    re: new RegExp(
      `(?:^|[.!?\\n]\\s*)(?:hãy\\s+cùng|cùng\\s+(?:(?:mình|nhau)\\s+)?khám\\s+phá|bạn\\s+có\\s+biết|điều\\s+đặc\\s+biệt\\s+là|và\\s+đây\\s+là)${R}`,
      "iu",
    ),
    strong: true,
  },
  { label: "câu kết khẩu hiệu", re: words("còn\\s+chần\\s+chừ\\s+gì\\s+nữa|đừng\\s+bỏ\\s+lỡ|còn\\s+chờ\\s+gì\\s+nữa"), strong: true },
  { label: "câu kiểu chatbot", re: words("dưới\\s+đây\\s+là|hy\\s+vọng\\s+bài\\s+viết|nếu\\s+bạn\\s+cần\\s+thêm"), strong: true },
  // QC 07/12: câu mở bài sáo trong bộ văn phong 14 ngành (core-engine §4).
  {
    label: "mở bài sáo",
    re: words(
      "trong\\s+bối\\s+cảnh\\s+hiện\\s+nay|trong\\s+thời\\s+đại\\s+(?:4\\.0|công\\s+nghệ\\s+số|số)|không\\s+thể\\s+phủ\\s+nhận\\s+rằng|bạn\\s+đang\\s+tìm\\s+kiếm\\s+một\\s+giải\\s+pháp\\s+hoàn\\s+hảo",
    ),
    strong: true,
  },
  {
    label: "mượn uy tín mơ hồ",
    re: words("các\\s+chuyên\\s+gia\\s+(?:cho\\s+rằng|khuyên)|nhiều\\s+nghiên\\s+cứu\\s+(?:chỉ\\s+ra|cho\\s+thấy)"),
    strong: true,
  },
  {
    label: "từ thổi phồng",
    re: words(
      "nâng\\s+tầm|hành\\s+trình|đỉnh\\s+cao|bùng\\s+nổ|siêu\\s+phẩm|đẳng\\s+cấp|hoàn\\s+hảo|trọn\\s+vẹn|kiến\\s+tạo|vươn\\s+tầm",
      "giu",
    ),
    strong: false,
  },
  { label: "in đậm trang trí", re: /\*\*[^*\n]+\*\*/u, strong: false },
  { label: "gạch ngang nối câu", re: /\s[—–]\s/gu, strong: false },
];

const EMOJI_RE = /\p{Extended_Pictographic}/gu;

function countMatches(re: RegExp, text: string): string[] {
  if (re.global) return [...text.matchAll(re)].map((m) => m[0].trim());
  const m = text.match(re);
  return m ? [m[0].trim()] : [];
}

/**
 * Dấu hiệu "giọng AI" theo humanizer (mức Thông tin, bỏ qua được).
 * Dấu hiệu mạnh: 1 lần là gắn cờ. Dấu hiệu yếu (từ thổi phồng, in đậm, gạch ngang): chỉ gắn khi xuất hiện ≥2 lần
 * hoặc đi cùng dấu hiệu khác, để tránh bắt nhầm câu bình thường.
 */
export function checkAiTone(text: string): CheckFlag[] {
  const normalized = text.normalize("NFC");
  const strongHits: string[] = [];
  const weakHits: string[] = [];
  for (const p of TONE_PATTERNS) {
    const hits = countMatches(p.re, normalized);
    if (hits.length === 0) continue;
    if (p.strong) strongHits.push(`${p.label}: "${hits[0]}"`);
    else weakHits.push(...hits.map((h) => `${p.label}: "${h}"`));
  }
  const flagged = strongHits.length > 0 || weakHits.length >= 2;
  if (!flagged) return [];
  const evidence = [...strongHits, ...weakHits].slice(0, 5).join("; ");
  return [
    {
      rule_id: "VOICE_AI_TONE",
      category: "voice",
      severity: "info",
      evidence,
      explanation: "Câu văn còn vài dấu hiệu nghe giống máy viết (rào đón, thổi phồng, câu khẩu hiệu). Người đọc dễ lướt qua.",
      suggestion: "Nói thẳng ý chính bằng từ thường, cụ thể; giữ nguyên dữ kiện, số và ngày.",
      overridable: true,
      detected_by: "code",
    },
  ];
}

/** Đội đã bỏ emoji khỏi bài (Long 06/12/2026): bài còn emoji thì Cần người duyệt, bỏ qua được. */
export function checkEmoji(text: string): CheckFlag[] {
  const found = [...new Set(text.normalize("NFC").match(EMOJI_RE) ?? [])];
  if (found.length === 0) return [];
  return [
    {
      rule_id: "VOICE_EMOJI",
      category: "voice",
      severity: "review",
      evidence: found.slice(0, 8).join(" "),
      explanation: "Bài có emoji. Thương hiệu đã chọn viết bài không dùng emoji.",
      suggestion: "Bỏ emoji.",
      overridable: true,
      detected_by: "code",
    },
  ];
}

/** Bỏ emoji khỏi một đoạn (dùng khi hiển thị gợi ý sửa nhanh). Giữ khoảng trắng gọn. */
export function stripEmoji(text: string): string {
  return text
    .replace(/[\p{Extended_Pictographic}️‍]/gu, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/^[ \t]+/gm, "");
}
