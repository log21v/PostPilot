// Người giữ: Thùy (C12). Luật kiểm bằng code đối chiếu Hồ sơ thương hiệu (Brand Kit):
// - BRAND_HASHTAG_MISSING (info, bỏ qua được): thiếu hashtag thương hiệu bắt buộc trên FB/IG/TikTok.
// - BRAND_PRONOUN (review, bỏ qua được): bài dùng xưng hô khác hẳn hồ sơ (chỉ bắt khi chắc chắn, lặp ≥ 2 lần).
import type { BrandProfileDraft } from "@/lib/pipeline/brand";
import type { Channel } from "@/lib/pipeline/variantMatrix";
import { extractHashtags, foldVietnamese, normalizeForMatch } from "./text";
import type { CheckFlag } from "./types";

const SOCIAL_CHANNEL_LABEL: Partial<Record<Channel, string>> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
};

function normalizeBrandTag(raw: string | undefined): string {
  const core = (raw ?? "").trim().replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "");
  return core ? `#${core}` : "";
}

/**
 * BRAND_HASHTAG_MISSING (mức info, bỏ qua được):
 * Nếu hồ sơ doanh nghiệp đã khai báo `hashtags.brandTag`, bài Facebook/Instagram/TikTok phải có hashtag đó.
 */
export function checkBrandHashtagMissing(
  channel: Channel,
  captionWithTags: string,
  brand: Pick<BrandProfileDraft, "hashtags">,
): CheckFlag[] {
  const label = SOCIAL_CHANNEL_LABEL[channel];
  if (!label) return [];
  const requiredTag = normalizeBrandTag(brand.hashtags?.brandTag);
  if (!requiredTag) return [];

  const requiredNorm = normalizeForMatch(requiredTag);
  const requiredFolded = foldVietnamese(requiredTag);
  const tags = extractHashtags(captionWithTags);
  const present = tags.some(
    (t) => normalizeForMatch(t) === requiredNorm || foldVietnamese(t) === requiredFolded,
  );
  if (present) return [];

  return [
    {
      rule_id: "BRAND_HASHTAG_MISSING",
      category: "voice",
      severity: "info",
      evidence: `Thiếu ${requiredTag}`,
      explanation: `Bài ${label} chưa có hashtag thương hiệu bắt buộc (${requiredTag}) đã khai báo trong hồ sơ doanh nghiệp.`,
      suggestion: `Bổ sung hashtag ${requiredTag} vào cuối bài.`,
      overridable: true,
      detected_by: "code",
    },
  ];
}

const CASUAL_SELF_PRONOUNS = new Set(["mình", "tụi mình", "bọn mình", "chúng mình", "em"]);
const FORMAL_SELF_PRONOUNS = new Set(["chúng tôi", "công ty", "doanh nghiệp"]);
const SHOP_SELF_PRONOUNS = new Set(["shop", "tiệm", "cửa hàng"]);

const CONFLICTS_FOR_CASUAL = ["chúng tôi", "shop", "quý công ty", "cửa hàng chúng tôi", "đơn vị chúng tôi"] as const;
const CONFLICTS_FOR_FORMAL = ["tụi mình", "bọn mình", "mình", "shop"] as const;
const CONFLICTS_FOR_SHOP = ["chúng tôi", "quý công ty"] as const;

function resolveBrandSelfName(brand: Pick<BrandProfileDraft, "self_name" | "voice">): string {
  const direct = brand.self_name?.trim();
  if (direct) return direct;
  const joined = brand.voice.join(" ");
  const m = /xưng\s+["“']([^"”']+)["”']/iu.exec(joined);
  return m?.[1]?.trim() ?? "";
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripQuotesUrlsHashtags(text: string): string {
  return text
    .replace(/https?:\/\/\S+|www\.\S+/gi, " ")
    .replace(/(?<![\p{L}\p{N}_&])#[\p{L}\p{N}_]+/gu, " ")
    .replace(/"[^"\n]{1,200}"|“[^”\n]{1,200}”/g, " ");
}

/**
 * BRAND_PRONOUN (mức review, bỏ qua được):
 * Chỉ gắn cờ khi hồ sơ khai báo rõ nhóm xưng hô (thân mật / trang trọng / shop) và bài dùng lặp lại (≥ 2 lần)
 * đại từ thuộc nhóm đối lập rõ rệt (ví dụ hồ sơ xưng "mình" mà bài dùng "chúng tôi"/"shop" nhiều lần).
 * Trường hợp không chắc chắn (tên riêng thương hiệu, xuất hiện 1 lần) để AI bước 4 (AI_BRAND_VOICE) đánh giá.
 */
export function checkBrandPronoun(
  text: string,
  brand: Pick<BrandProfileDraft, "name" | "self_name" | "voice">,
): CheckFlag[] {
  const selfName = resolveBrandSelfName(brand);
  if (!selfName) return [];

  const selfKey = normalizeForMatch(selfName);
  let conflicts: readonly string[] | null = null;
  if (CASUAL_SELF_PRONOUNS.has(selfKey)) conflicts = CONFLICTS_FOR_CASUAL;
  else if (FORMAL_SELF_PRONOUNS.has(selfKey)) conflicts = CONFLICTS_FOR_FORMAL;
  else if (SHOP_SELF_PRONOUNS.has(selfKey)) conflicts = CONFLICTS_FOR_SHOP;
  if (!conflicts) return [];

  const brandNameNorm = normalizeForMatch(brand.name);
  const cleaned = normalizeForMatch(stripQuotesUrlsHashtags(text));
  if (!cleaned) return [];

  const matchedTerms: string[] = [];
  let totalCount = 0;

  for (const term of conflicts) {
    if (term === selfKey) continue;
    // Tránh báo nhầm khi tên thương hiệu chứa chữ đó (vd "Shop ABC").
    if (brandNameNorm && new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(term)}(?=$|[^\\p{L}\\p{N}])`, "u").test(brandNameNorm)) {
      continue;
    }
    const re = new RegExp(`(^|[^\\p{L}\\p{M}\\p{N}])${escapeRegExp(term)}(?=$|[^\\p{L}\\p{M}\\p{N}])`, "gu");
    const count = [...cleaned.matchAll(re)].length;
    if (count > 0) {
      matchedTerms.push(term);
      totalCount += count;
    }
  }

  if (totalCount < 2) return [];

  return [
    {
      rule_id: "BRAND_PRONOUN",
      category: "voice",
      severity: "review",
      evidence: matchedTerms.map((t) => `"${t}"`).join(", "),
      explanation: `Bài đang xưng ${matchedTerms.map((t) => `"${t}"`).join(" / ")} (${totalCount} lần), khác với cách xưng hô "${selfName}" trong hồ sơ thương hiệu.`,
      suggestion: `Đổi cách xưng hô trong bài sang "${selfName}" cho đồng nhất với hồ sơ thương hiệu.`,
      overridable: true,
      detected_by: "code",
    },
  ];
}
