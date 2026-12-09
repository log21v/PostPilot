// Người giữ: Thùy. Giấy 2.20 T2 (Long 06/12/2026): câu kéo tương tác ("Like nếu…", "Share để nhận…", "Tag 3 người bạn").
// Mức "Nên xem lại" (review), bỏ qua được, nguồn Instagram §2.3 (D60: ghi nguồn IG §2.3 cho mọi kênh, Meta áp dụng chung).
// Luật POL_ENGAGEMENT_BAIT đã có trong policyChecks.ts (4 mẫu, chỉ FB/IG). T2 chuyển sang file riêng, giữ nguyên rule_id
// (Gemini bước 4 vẫn xác nhận theo ngữ cảnh qua CONTEXT_CANDIDATE_RULES), thêm mẫu câu và áp thêm TikTok.
// Chỉ bắt khi có điều kiện đổi thưởng/đổi tương tác ("để nhận", "nếu", số người cần tag); lời mời tự nhiên
// ("chia sẻ trải nghiệm của bạn", "để lại câu hỏi") không bị bắt.
import type { Channel } from "@/lib/pipeline/variantMatrix";
import { formatPolicySource, POLICY_SOURCES } from "@/lib/policy";
import { splitSentences } from "./sentence";
import type { CheckFlag } from "./types";

/** "để nhận", "để có cơ hội nhận/trúng", "để được tặng", "để săn". */
const REWARD = String.raw`để\s+(?:nhận|được\s+(?:nhận|tặng)|có\s+cơ\s+hội|săn|trúng|rinh|tham\s+gia\s+(?:bốc\s+thăm|minigame|quay\s+thưởng))`;

export const ENGAGEMENT_BAIT_PATTERNS: readonly RegExp[] = [
  // Tag bạn bè: "tag 3 người bạn", "tag ngay bạn thân", "gắn thẻ 2 người bạn", "@ 3 người bạn".
  /(?<![\p{L}\p{N}_])(?:tag|gắn\s+thẻ|@)\s*(?:ngay\s+)?(?:\d+\s+)?(?:người\s+bạn|bạn\s+bè|bạn\s+thân|đứa\s+bạn|người\s+ấy|bạn(?=$|[^\p{L}\p{N}_]))/giu,
  // Bình luận theo mã để nhận: "comment QUÀ để nhận", "comment để nhận quà", "cmt số 1 để nhận", "bình luận 'có' để được tặng".
  new RegExp(String.raw`(?<![\p{L}\p{N}_])(?:comment|cmt|bình\s+luận|còm)\s+(?:[^.!?\n]{1,40}?\s+)?${REWARD}`, "giu"),
  // Follow/theo dõi để xem phần tiếp theo hoặc nhận quà: "follow để xem phần 2", "theo dõi kênh để xem tiếp", "follow để nhận quà".
  new RegExp(
    String.raw`(?<![\p{L}\p{N}_])(?:follow|theo\s+dõi)(?:\s+[\p{L}\p{N}_-]+){0,3}\s+(?:để\s+xem(?:\s+(?:tiếp|thêm|phần\s*\d+|p\d+|part\s*\d+|tập\s*\d+))?|${REWARD})`,
    "giu",
  ),
  // Thích/chia sẻ có điều kiện: "like nếu", "share để nhận", "thả tim nếu", "chia sẻ bài viết này để nhận".
  new RegExp(
    String.raw`(?<![\p{L}\p{N}_])(?:like|thích|thả\s+(?:tim|cảm\s+xúc|haha|like)|chia\s+sẻ|share|react)(?:\s+(?:bài\s+viết(?:\s+này)?|bài\s+này|ngay|về\s+(?:tường|trang\s+cá\s+nhân)|công\s+khai)){0,2}\s+(?:nếu|${REWARD})`,
    "giu",
  ),
  // Bấm thích/theo dõi để nhận.
  new RegExp(String.raw`(?<![\p{L}\p{N}_])(?:bấm|nhấn)\s+(?:like|thích|theo\s+dõi|follow)(?:\s+ngay)?\s+${REWARD}`, "giu"),
  // Gộp nhiều hành động: "like và share", "like + share + tag", "thả tim và chia sẻ".
  /(?<![\p{L}\p{N}_])(?:like|thả\s+tim)\s*(?:,|\+|&|và)\s*(?:share|chia\s+sẻ)(?=$|[^\p{L}\p{N}_])/giu,
];

function collectMatches(text: string): string[] {
  const hits: string[] = [];
  const seen = new Set<string>();
  for (const re of ENGAGEMENT_BAIT_PATTERNS) {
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

function sentenceUnits(text: string): string[] {
  const { sentences } = splitSentences(text);
  if (sentences.length > 0) return sentences.map((s) => s.text);
  return text.trim() ? [text] : [];
}

const PLATFORM_NAME: Partial<Record<Channel, string>> = {
  facebook: "Facebook và Instagram",
  instagram: "Facebook và Instagram",
  tiktok: "TikTok",
};

/** POL_ENGAGEMENT_BAIT: câu kéo tương tác lộ liễu — Facebook, Instagram, TikTok (tách theo từng câu). */
export function checkEngagementBait(channel: Channel, text: string): CheckFlag[] {
  const platform = PLATFORM_NAME[channel];
  if (!platform) return [];
  const flags: CheckFlag[] = [];
  for (const sentence of sentenceUnits(text.normalize("NFC"))) {
    const hits = collectMatches(sentence);
    if (hits.length === 0) continue;
    flags.push({
      rule_id: "POL_ENGAGEMENT_BAIT",
      category: "platform_spec",
      severity: "review",
      evidence: hits.map((h) => `"${h}"`).join(", "),
      explanation: `Lời kêu gọi câu tương tác lộ liễu (như tag bạn bè, bình luận để nhận quà, thích nếu đồng ý) dễ bị ${platform} giảm hiển thị.`,
      suggestion: "Đổi sang lời mời tương tác tự nhiên như mời đặt câu hỏi, chia sẻ trải nghiệm hoặc nhắn tin nhận tư vấn.",
      overridable: true,
      detected_by: "code",
      // D60: FB/IG ghi nguồn Instagram §2.3 (Meta áp dụng chung); TikTok ghi nguồn CHINH_SACH_TIKTOK_2026.md §2.2.
      policy_source: formatPolicySource(
        channel === "tiktok" ? POLICY_SOURCES.tiktokEngagementBait : POLICY_SOURCES.igEngagementBait,
      ),
    });
  }
  return flags;
}
