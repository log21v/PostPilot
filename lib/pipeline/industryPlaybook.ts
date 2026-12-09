// Người giữ: Thùy. QC Hồ sơ DN (Long 07/12/2026): dùng bộ dữ liệu văn phong 14 ngành (Long gửi trực tiếp, cào từ
// 154 nguồn ngành tại Việt Nam) để AI lập hồ sơ và viết bài sát ngành hơn. Dữ liệu ở industryPlaybookData.ts
// (tự sinh từ docs/van-phong-nganh/, đã gọt phần trái luật). File này chỉ dựng khối chỉ dẫn đưa vào prompt.
// Nguyên tắc: luật PostPilot luôn thắng dữ liệu ngành (không emoji, không link, không nhắc nền tảng khác, hạn chế
// gạch đầu dòng, không câu kéo tương tác, không bịa số; xưng hô theo HỒ SƠ THƯƠNG HIỆU). Client-safe, thuần dữ liệu.
import { INDUSTRY_PLAYBOOK_DATA } from "./industryPlaybookData";

export interface IndustryPlaybook {
  /** Tên mục ngành trong bộ dữ liệu gốc. */
  source: string;
  voice: string[];
  motivation: string;
  barriers: string;
  keywords: string[];
  banned: string[];
  hooks: { channel: "facebook" | "tiktok"; text: string }[];
  rewrites: { cliche: string; better: string }[];
  compliance?: { must: string; avoid: string };
}

export interface IndustryPlaybookData {
  industries: Record<string, IndustryPlaybook>;
  antiSlopRewrites: { cliche: string; better: string }[];
}

/** Câu mở bài, kết bài sáo kiểu AI (core-engine §4 của bộ dữ liệu). Dùng cả cho prompt và luật giọng AI. */
export const ANTI_SLOP_PHRASES = [
  "Trong bối cảnh hiện nay",
  "Trong thời đại 4.0",
  "Trong thời đại công nghệ số",
  "Không thể phủ nhận rằng",
  "Bạn đang tìm kiếm một giải pháp hoàn hảo",
  "Hy vọng bài viết hữu ích",
  "Hy vọng bài viết này hữu ích",
] as const;

/** Luật chống văn sáo (core-engine §4), viết lại cho khớp luật hạn chế gạch đầu dòng của Long 07/12. */
const ANTI_SLOP_RULES = [
  `Không mở bài hay kết bài rập khuôn (${ANTI_SLOP_PHRASES.slice(0, 4).map((p) => `"${p}…"`).join(", ")}, "Hy vọng bài viết hữu ích"); vào thẳng tình huống, dữ kiện ngay câu đầu.`,
  "Cụ thể hóa (show, don't tell): mỗi lời khen chung chung (uy tín, chuyên nghiệp, chất lượng, ngon, nhanh, hiệu quả) phải đi kèm ít nhất 1 dữ kiện kiểm chứng được CÓ TRONG NGUỒN (thời gian, quy trình, thành phần, chính sách); không có dữ kiện thì bỏ lời khen đó.",
  "Mỗi đoạn một ý; không dồn 3–4 thông điệp vào một đoạn.",
  "Xưng hô nhất quán từ đầu đến cuối bài, không trộn lẫn cách gọi.",
];

/** Lời kêu gọi theo tầng phễu, chọn theo mục tiêu kinh doanh trong hồ sơ (viết lại từ core-engine §5, đã bỏ phần trái luật). */
const FUNNEL_CTA: Record<"tofu" | "mofu" | "bofu", string> = {
  tofu: "Tầng nhận biết: mời lưu bài để xem lại, hoặc đặt một câu hỏi thật về chủ đề để người đọc chia sẻ trải nghiệm (KHÔNG đổi quà lấy bình luận hay tag bạn bè).",
  mofu: "Tầng cân nhắc: mời nhắn tin cho trang để được tư vấn hoặc báo giá, nói rõ người đọc cần gửi thông tin gì (nhu cầu, thời gian, số người…).",
  bofu: "Tầng chốt: mời đặt lịch, đặt chỗ hoặc đặt mua, kèm đúng điều kiện ưu đãi CÓ TRONG DỮ KIỆN; không tạo khan hiếm giả, không hứa điều không có.",
};

const GOAL_FUNNEL: Record<string, "tofu" | "mofu" | "bofu"> = {
  awareness: "tofu",
  community: "tofu",
  launch: "tofu",
  leads: "mofu",
  sales: "bofu",
  retention: "bofu",
};

export function industryPlaybookFor(industryId: string | null | undefined): IndustryPlaybook | null {
  if (!industryId) return null;
  return INDUSTRY_PLAYBOOK_DATA.industries[industryId] ?? null;
}

/** Tầng phễu theo mục tiêu (lấy tầng "sâu" nhất trong các mục tiêu đã chọn); không có mục tiêu → null. */
export function funnelForGoals(goals: readonly string[] | null | undefined): "tofu" | "mofu" | "bofu" | null {
  const stages = (goals ?? []).map((g) => GOAL_FUNNEL[g]).filter(Boolean);
  if (stages.includes("bofu")) return "bofu";
  if (stages.includes("mofu")) return "mofu";
  if (stages.includes("tofu")) return "tofu";
  return null;
}

function list(items: readonly string[]): string {
  return items.map((s) => s.trim()).filter(Boolean).join(" ");
}

/**
 * Khối văn phong ngành cho bước viết bài và AI sửa bài. Rỗng khi không biết ngành (vd hồ sơ mẫu cũ, ngành "Khác").
 * `channel`: chỉ đưa câu móc mẫu của kênh đó (AI sửa 1 bài); bỏ trống → đưa cả Facebook và TikTok.
 */
export function buildIndustryWritingGuidance(input: {
  industryId?: string | null;
  goals?: readonly string[] | null;
  channel?: string;
}): string {
  const p = industryPlaybookFor(input.industryId);
  const funnel = funnelForGoals(input.goals);
  const lines: string[] = [];
  if (p) {
    const hooks = p.hooks.filter((h) => !input.channel || h.channel === input.channel || input.channel === "instagram");
    lines.push(
      `VĂN PHONG NGÀNH (dữ liệu từ ${p.source}; chỉ để học cách viết, LUẬT KÊNH và HỒ SƠ THƯƠNG HIỆU luôn được ưu tiên; xưng hô theo hồ sơ thương hiệu, không theo gợi ý ngành):`,
      `- Giọng văn mạng xã hội của ngành: ${list(p.voice.filter((v) => !/^xưng hô/i.test(v)))}`,
      `- Người đọc thường muốn: ${p.motivation}`,
      `- Người đọc thường còn băn khoăn: ${p.barriers} → nếu DỮ KIỆN có thông tin giải tỏa điều này thì nêu ra một cách tự nhiên; không có thì không bịa.`,
      `- Từ ngữ ngành nên dùng khi đúng dữ kiện: ${list(p.keywords)}`,
      `- Tránh: ${list(p.banned)}`,
    );
    if (p.compliance) {
      lines.push(`- Tuân thủ ngành: nên ${p.compliance.must} Tránh: ${p.compliance.avoid}`);
    }
    if (hooks.length) {
      lines.push(
        "- Câu móc mẫu của ngành (CHỈ học cấu trúc: tình huống cụ thể, nỗi đau, lợi ích; KHÔNG chép con số, giá, thời gian; mọi số phải lấy từ DỮ KIỆN):",
        ...hooks.map((h) => `  · [${h.channel === "tiktok" ? "TikTok" : "Facebook"}] ${h.text}`),
      );
    }
    if (p.rewrites.length) {
      lines.push(
        '- Cách cụ thể hóa của ngành, "viết sáo" → "viết chuẩn" (ví dụ minh họa; chỉ dùng chi tiết có trong DỮ KIỆN):',
        ...p.rewrites.map((r) => `  · "${r.cliche}" → "${r.better}"`),
      );
    }
  }
  if (funnel) lines.push(`- Lời kêu gọi hành động theo mục tiêu của doanh nghiệp: ${FUNNEL_CTA[funnel]}`);
  if (p) {
    lines.push(
      "- ÁP DỤNG BẮT BUỘC cho bài mạng xã hội: (1) dòng 1 viết theo kiểu câu móc của ngành: mở bằng một tình huống hoặc nhu cầu cụ thể của người đọc rồi nêu lợi ích, dùng chi tiết có trong DỮ KIỆN, vẫn tối đa 90 ký tự (không mở bằng tên sản phẩm trơn; không viết các chữ \"nỗi ngại\", \"rào cản\", \"động lực\" vào bài); (2) nếu DỮ KIỆN có chi tiết giải tỏa điều người đọc còn băn khoăn thì nêu ít nhất 1 chi tiết đó; (3) dùng từ ngữ ngành ở trên khi khớp dữ kiện; (4) KHÔNG gọi thẳng tình trạng cơ thể, da, bệnh, tài chính hay khuyết điểm của người đọc (không viết kiểu \"Da chị bị…\", \"Bạn đang nợ…\", \"Chị có bị…?\"): mô tả tình huống chung hoặc nói về dịch vụ.",
    );
  }
  if (lines.length === 0) return "";
  lines.push("- Chống văn sáo:", ...ANTI_SLOP_RULES.map((r) => `  · ${r}`));
  return lines.join("\n");
}

/** Khối dữ liệu ngành cho bước AI lập Hồ sơ DN: giúp suy ra giọng văn, từ không dùng, lưu ý ngành sát hơn. */
export function buildIndustryProfileGuidance(industryId: string | null | undefined): string {
  const p = industryPlaybookFor(industryId);
  if (!p) return "";
  return [
    `DỮ LIỆU VĂN PHONG NGÀNH (từ ${p.source}; tham khảo để lập hồ sơ, KHÔNG chép tên thương hiệu nào):`,
    `- Giọng văn và xưng hô thường dùng: ${list(p.voice)}`,
    `- Khách thường muốn: ${p.motivation}`,
    `- Khách thường ngại: ${p.barriers}`,
    `- Từ ngữ ngành: ${list(p.keywords)}`,
    `- Từ, cách nói cần tránh của ngành (đưa vào "Từ không dùng" nếu phù hợp, mỗi mục là cụm ngắn): ${list(p.banned)}`,
    ...(p.compliance ? [`- Tuân thủ ngành (đưa vào "Lưu ý của ngành"): nên ${p.compliance.must} Tránh: ${p.compliance.avoid}`] : []),
  ].join("\n");
}
