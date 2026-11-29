// Người giữ: Thùy (C12). Luật quy cách nền tảng kiểm bằng code (FIX_RULE §3.2, §4, §6).
// Làm trước ở TC-2, chưa nối DB.
import type { CheckFlag } from "./types";
import { countChars, extractHashtags, extractMentions } from "./text";

/** Giới hạn Instagram Feed theo Graph API /media (FIX_RULE §3.2, kiểm nguồn 28/11/2026). */
export const IG_LIMITS = {
  captionChars: 2200,
  hashtags: 30,
  mentions: 20,
} as const;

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
    flags.push({
      rule_id: "IG_HASHTAG_COUNT",
      category: "platform_spec",
      severity: "block",
      evidence: `${hashtags.length} hashtag`,
      explanation: `Instagram cho tối đa ${IG_LIMITS.hashtags} hashtag mỗi bài.`,
      suggestion: "Bỏ bớt hashtag, chỉ giữ hashtag liên quan trực tiếp tới bài.",
      overridable: false,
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
