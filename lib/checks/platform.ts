// Người giữ: Thùy (C12). Luật quy cách nền tảng kiểm bằng code (FIX_RULE §3.2, §4, §6).
// Làm trước ở TC-2, chưa nối DB.
import {
  resolveChannelHashtagRange,
  type BrandHashtagConfig,
  type SocialHashtagChannel,
} from "@/lib/pipeline/brand";
import {
  MAX_FACEBOOK_IMAGES,
  MAX_INSTAGRAM_IMAGES,
  MAX_TIKTOK_IMAGES,
} from "@/lib/publish/limits";
import type { CheckFlag } from "./types";
import { countChars, extractHashtags, extractMentions } from "./text";

/** Giới hạn Instagram Feed theo Graph API /media (FIX_RULE §3.2, kiểm nguồn 28/11/2026; riêng hashtag cập nhật 03/12/2026: nguồn Long báo Meta xác nhận). */
export const IG_LIMITS = {
  captionChars: 2200,
  hashtags: 5,
  mentions: 20,
} as const;

/** Giới hạn TikTok Content Posting API (Direct Post): caption tối đa 2.200 ký tự, bài ảnh tối đa 35 ảnh. */
export const TIKTOK_LIMITS = {
  captionChars: 2200,
  maxImages: MAX_TIKTOK_IMAGES,
} as const;

/**
 * D53: Nhóm mã luật quy cách API nền tảng chắc chắn bị từ chối khi đăng.
 * Duy nhất nhóm này không cho phép bỏ qua (`overridable=false`) ở cả giao diện lẫn server.
 * Mọi cảnh báo khác (nội dung nhạy cảm, từ ngữ, số liệu, giọng văn, bố cục, hashtag IG...) đều cho phép bỏ qua có ghi nhận override.
 *
 * QUY TẮC BẢO TRÌ: Chỉ thêm một mã vào `HARD_PLATFORM_SPEC_RULE_IDS` khi đã có đủ:
 * (a) code kiểm thật trong repo, và
 * (b) link tài liệu chính thức của Meta + ngày xem.
 * - `IG_HASHTAG_COUNT` (ngưỡng 5, nguồn Long báo Meta xác nhận 03/12/2026: từ hashtag thứ 6 vẫn đăng được nhưng không có hiệu lực, chỉ như chữ thường) là cảnh báo `review` bỏ qua được.
 * - Các mã `FB_*` (FB_CAPTION_LENGTH, FB_IMAGE_FORMAT, FB_IMAGE_SIZE, FB_IMAGE_DIMENSIONS) đã gỡ khỏi HARD vì chưa có ngưỡng, chưa có code kiểm và chưa có nguồn chính thức.
 */
export const HARD_PLATFORM_SPEC_RULE_IDS: ReadonlySet<string> = new Set([
  // Instagram Feed text limits có nguồn Graph API /media (FIX_RULE §3.2, kiểm 28/11/2026)
  "IG_CAPTION_LENGTH",
  "IG_MENTION_COUNT",
  // Instagram Feed image format, aspect ratio, file size, dimensions (Graph API /media, FIX_RULE §3.2, lib/publish/image.ts)
  "IG_IMAGE_FORMAT",
  "IG_IMAGE_ASPECT",
  "IG_IMAGE_SIZE",
  "IG_IMAGE_DIMENSIONS",
  // Instagram Carousel image count (Meta Content Publishing — đội đặt 20 theo Long 06/12, trang Meta có bản ghi 10 và bản ghi 20, cần kiểm lại)
  "IG_IMAGE_COUNT",
  // TikTok Content Posting API Direct Post caption/title limit (2.200 ký tự) & photo count limit (35 ảnh)
  "TIKTOK_CAPTION_LENGTH",
  "TIKTOK_IMAGE_COUNT",
]);

/** Kiểm tra một mã luật có thuộc nhóm lỗi quy cách API nền tảng bắt buộc phải sửa (D53) hay không. */
export function isHardPlatformSpecRuleId(ruleId: string): boolean {
  return HARD_PLATFORM_SPEC_RULE_IDS.has(ruleId);
}

/**
 * Kiểm tra một cờ (kể cả thẻ gộp nhiều cờ nguồn trong `merged_sources`) có thuộc nhóm
 * lỗi quy cách API nền tảng bắt buộc phải sửa (không thể bỏ qua, D53) hay không.
 */
export function isHardPlatformSpecFlag(
  flag: Pick<CheckFlag, "rule_id"> & Partial<Pick<CheckFlag, "merged_sources">>,
): boolean {
  if (isHardPlatformSpecRuleId(flag.rule_id)) return true;
  if (flag.merged_sources && flag.merged_sources.length > 0) {
    return flag.merged_sources.some((src) => isHardPlatformSpecRuleId(src.rule_id));
  }
  return false;
}

/**
 * Kiểm caption cho Instagram Feed. Sai quy cách API thì `block` và
 * `overridable=false` (D24, FIX_RULE §5.2): đăng sẽ thất bại.
 *
 * Facebook Page không có giới hạn Meta đã kiểm (FIX_RULE §4), nên chưa có luật ở đây.
 */
export function checkInstagramCaption(caption: string): CheckFlag[] {
  const flags: CheckFlag[] = [];

  const chars = countChars(caption);
  if (chars > IG_LIMITS.captionChars) {
    flags.push({
      rule_id: "IG_CAPTION_LENGTH",
      category: "platform_spec",
      severity: "block",
      evidence: `${chars} ký tự`,
      explanation: `Caption Instagram tối đa ${IG_LIMITS.captionChars} ký tự.`,
      suggestion: `Rút gọn còn tối đa ${IG_LIMITS.captionChars} ký tự, giữ nguyên các điều kiện quan trọng.`,
      overridable: false,
    });
  }

  const hashtags = extractHashtags(caption);
  if (hashtags.length > IG_LIMITS.hashtags) {
    // 03/12/2026: mức cảnh báo `review` (bỏ qua được) — hashtag từ thứ 6 vẫn đăng được nhưng không có tác dụng.
    flags.push({
      rule_id: "IG_HASHTAG_COUNT",
      category: "platform_spec",
      severity: "review",
      evidence: `${hashtags.length} hashtag`,
      explanation: `Instagram chỉ tính tối đa ${IG_LIMITS.hashtags} hashtag mỗi bài. Hashtag từ thứ 6 vẫn đăng được nhưng không có tác dụng, chỉ hiện như chữ thường.`,
      suggestion: `Giữ ${IG_LIMITS.hashtags} hashtag quan trọng nhất.`,
      overridable: true,
    });
  }

  const mentions = extractMentions(caption);
  if (mentions.length > IG_LIMITS.mentions) {
    flags.push({
      rule_id: "IG_MENTION_COUNT",
      category: "platform_spec",
      severity: "block",
      evidence: `${mentions.length} @tag`,
      explanation: `Instagram cho tối đa ${IG_LIMITS.mentions} @tag mỗi bài.`,
      suggestion: "Bỏ bớt @tag, chỉ tag tài khoản có liên quan và đã đồng ý.",
      overridable: false,
    });
  }

  return flags;
}

/**
 * Kiểm chú thích (caption/title) cho TikTok Direct Post.
 * Vượt quá 2.200 ký tự chắc chắn bị API từ chối: `block`, `overridable=false`.
 */
export function checkTikTokCaption(caption: string): CheckFlag[] {
  const chars = countChars(caption);
  if (chars > TIKTOK_LIMITS.captionChars) {
    return [
      {
        rule_id: "TIKTOK_CAPTION_LENGTH",
        category: "platform_spec",
        severity: "block",
        evidence: `${chars} ký tự`,
        explanation: `Chú thích TikTok tối đa ${TIKTOK_LIMITS.captionChars} ký tự.`,
        suggestion: `Rút gọn còn tối đa ${TIKTOK_LIMITS.captionChars} ký tự, giữ nguyên các điều kiện quan trọng.`,
        overridable: false,
        detected_by: "code",
      },
    ];
  }
  return [];
}

const HARD_CAPTION_LIMIT_BY_CHANNEL: Partial<Record<string, { limit: number; label: string }>> = {
  instagram: { limit: IG_LIMITS.captionChars, label: "Instagram" },
  tiktok: { limit: TIKTOK_LIMITS.captionChars, label: "TikTok" },
};

function formatViInteger(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Chốt chặn cuối cho giới hạn độ dài caption cứng theo API nền tảng (Instagram 2.200, TikTok 2.200).
 * Đếm trên toàn bộ chuỗi sẽ đăng (gồm cả chân bài; kèm hashtags nếu chưa nằm trong body).
 * Kênh không có giới hạn cứng trong code (Facebook, email, tin nhắn) trả `null`.
 */
export function checkHardCaptionLengthError(
  channel: string | null | undefined,
  body: string,
  hashtags?: readonly string[],
): string | null {
  if (!channel) return null;
  const spec = HARD_CAPTION_LIMIT_BY_CHANNEL[channel];
  if (!spec) return null;

  const tagLine = (hashtags ?? [])
    .map((t) => t.trim())
    .filter(Boolean)
    .join(" ");
  const fullCaption =
    tagLine && !body.includes(tagLine) ? [body, tagLine].filter(Boolean).join("\n") : body;

  const chars = countChars(fullCaption);
  if (chars <= spec.limit) return null;

  return `Bài + chân bài dài ${formatViInteger(chars)}/${formatViInteger(spec.limit)} ký tự trên ${spec.label}: hãy rút gọn bài hoặc chân bài`;
}

/**
 * Kiểm số lượng hashtag theo kênh (mức `info`, bỏ qua được, KHÔNG nằm trong `HARD_PLATFORM_SPEC_RULE_IDS`):
 * - Instagram < min (mặc định 5) → `IG_HASHTAG_MIN` ("Instagram nên có đủ 5 hashtag đúng chủ đề.").
 *   (Trường hợp > 5 giữ nguyên `IG_HASHTAG_COUNT` mức `review` trong `checkInstagramCaption`.)
 * - Facebook ngoài [min, max] (mặc định 1–3, Long 07/12) → `FB_HASHTAG_COUNT` (mức `info`).
 */
export function checkChannelHashtags(
  channel: SocialHashtagChannel,
  captionWithTags: string,
  brandHashtags?: BrandHashtagConfig,
): CheckFlag[] {
  const hashtags = extractHashtags(captionWithTags);
  const count = hashtags.length;
  const range = resolveChannelHashtagRange(brandHashtags, channel);

  if (channel === "instagram") {
    if (count < range.min) {
      return [
        {
          rule_id: "IG_HASHTAG_MIN",
          category: "platform_spec",
          severity: "info",
          evidence: `${count} hashtag`,
          explanation:
            range.min === 5
              ? "Instagram nên có đủ 5 hashtag đúng chủ đề."
              : `Instagram nên có đủ ${range.min} hashtag đúng chủ đề.`,
          suggestion: `Bổ sung thêm ${range.min - count} hashtag liên quan nội dung bài (tổng ${range.min} hashtag, tối đa 1–2 hashtag thương hiệu).`,
          overridable: true,
          detected_by: "code",
        },
      ];
    }
    return [];
  }

  if (count < range.min) {
    return [
      {
        rule_id: "FB_HASHTAG_COUNT",
        category: "platform_spec",
        severity: "info",
        evidence: `${count} hashtag`,
        explanation: `Facebook nên có ${range.min}–${range.max} hashtag đúng chủ đề bài (chỉ dùng hashtag liên quan, không thêm cho đủ số).`,
        suggestion: `Có thể thêm hashtag sát chủ đề bài nếu phù hợp (khoảng ${range.min}–${range.max} hashtag), tránh chèn hashtag không liên quan.`,
        overridable: true,
        detected_by: "code",
      },
    ];
  }

  if (count > range.max) {
    return [
      {
        rule_id: "FB_HASHTAG_COUNT",
        category: "platform_spec",
        severity: "info",
        evidence: `${count} hashtag`,
        explanation: `Facebook nên giữ ${range.min}–${range.max} hashtag đúng chủ đề bài (hiện có ${count} hashtag).`,
        suggestion: `Rút gọn còn ${range.min}–${range.max} hashtag sát chủ đề bài nhất, bỏ hashtag không liên quan.`,
        overridable: true,
        detected_by: "code",
      },
    ];
  }

  return [];
}

/**
 * Kiểm số lượng ảnh đính kèm theo kênh:
 * - Instagram > MAX_INSTAGRAM_IMAGES (20) → `IG_IMAGE_COUNT` (`block`, `overridable=false`, thuộc HARD_PLATFORM_SPEC_RULE_IDS).
 *   Nguồn: Meta Content Publishing — đội đặt 20 theo Long 06/12, trang Meta có bản ghi 10 và bản ghi 20, cần kiểm lại.
 * - Facebook > MAX_FACEBOOK_IMAGES (30) → `FB_IMAGE_COUNT` (`review`, `overridable=true`, KHÔNG thuộc nhóm cứng).
 */
export function checkChannelImageCount(
  channel: SocialHashtagChannel | "tiktok",
  imageCount: number,
): CheckFlag[] {
  if (channel === "instagram" && imageCount > MAX_INSTAGRAM_IMAGES) {
    return [
      {
        rule_id: "IG_IMAGE_COUNT",
        category: "platform_spec",
        severity: "block",
        evidence: `${imageCount} ảnh`,
        explanation: `Instagram chỉ nhận tối đa ${MAX_INSTAGRAM_IMAGES} ảnh. Hãy bớt ảnh hoặc bỏ kênh Instagram.`,
        suggestion: `Giữ tối đa ${MAX_INSTAGRAM_IMAGES} ảnh cho bài Instagram hoặc bỏ chọn kênh Instagram.`,
        overridable: false,
        detected_by: "code",
      },
    ];
  }

  if (channel === "facebook" && imageCount > MAX_FACEBOOK_IMAGES) {
    return [
      {
        rule_id: "FB_IMAGE_COUNT",
        category: "platform_spec",
        severity: "review",
        evidence: `${imageCount} ảnh`,
        explanation: `Facebook chỉ nhận tối đa ${MAX_FACEBOOK_IMAGES} ảnh mỗi bài (hiện có ${imageCount} ảnh).`,
        suggestion: `Hãy bớt ảnh còn tối đa ${MAX_FACEBOOK_IMAGES} ảnh rồi gửi duyệt lại.`,
        overridable: true,
        detected_by: "code",
      },
    ];
  }

  if (channel === "tiktok" && imageCount > MAX_TIKTOK_IMAGES) {
    return [
      {
        rule_id: "TIKTOK_IMAGE_COUNT",
        category: "platform_spec",
        severity: "block",
        evidence: `${imageCount} ảnh`,
        explanation: `TikTok chỉ nhận tối đa ${MAX_TIKTOK_IMAGES} ảnh mỗi bài (hiện có ${imageCount} ảnh).`,
        suggestion: `Giữ tối đa ${MAX_TIKTOK_IMAGES} ảnh cho bài TikTok hoặc bỏ chọn kênh TikTok.`,
        overridable: false,
        detected_by: "code",
      },
    ];
  }

  return [];
}

/**
 * Gợi ý mềm cho Instagram Reels: nên có chú thích ngắn gọn (mức `info`, bỏ qua được,
 * KHÔNG nằm trong `HARD_PLATFORM_SPEC_RULE_IDS`).
 */
export function checkInstagramReelCaption(caption: string): CheckFlag[] {
  if (caption.trim().length > 0) return [];
  return [
    {
      rule_id: "IG_REEL_CAPTION_RECOMMENDED",
      category: "platform_spec",
      severity: "info",
      evidence: "Chưa có chú thích cho Reels",
      explanation: "Instagram Reels nên có chú thích ngắn gọn để tăng khả năng tiếp cận.",
      suggestion: "Thêm 1–2 câu mô tả nội dung video và hashtag liên quan (có thể bỏ qua nếu muốn đăng không chú thích).",
      overridable: true,
      detected_by: "code",
    },
  ];
}
