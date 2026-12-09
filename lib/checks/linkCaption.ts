// Người giữ: Thùy. Giấy 2.20 T1 (Long 06/12/2026): chân bài có link → cảnh báo, gợi ý để link ở bình luận đầu.
// Long 07/12: bài không được gắn link, kể cả chân bài → mức "Phải sửa" (block), bỏ qua được kèm lý do (D53).
// Nguồn theo giấy: GIC_01 §3 và Instagram §2.3. Hồ sơ DN cũng từ chối lưu chân bài có link.
// Chân bài do doanh nghiệp nhập 1 lần (Hồ sơ DN) và bị gỡ ra trước khi kiểm nội dung, nên các luật link trong
// caption (IG_LINK_IN_CAPTION) không thấy link nằm trong chân bài. Luật này kiểm riêng chân bài.
// Thuần code, dùng được ở server và client (màn Hồ sơ DN hiện cảnh báo ngay khi nhập).
import { formatPolicySource, POLICY_SOURCES } from "@/lib/policy";
import type { CheckFlag } from "./types";

/** Link web: có http(s)://, có www., hoặc tên miền có đuôi phổ biến. Không bắt email (abc@gmail.com). */
const LINK_RE =
  /(?<![@\w.-])(?:https?:\/\/[^\s"'“”‘’<>)\]]+|www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s"'“”‘’<>)\]]*)?|(?:[a-z0-9-]+\.)+(?:com|vn|net|org|io|co|me|ly|gg|app|dev|edu|gov|info|biz|tv|ai|shop|store|online|site|xyz|link|page)(?![a-z0-9-])(?:\/[^\s"'“”‘’<>)\]]*)?)/gi;

type FooterChannel = "facebook" | "instagram" | "tiktok";

/** Các link trong chân bài (đã bỏ dấu câu cuối, không trùng). */
export function findFooterLinks(footer: string | null | undefined): string[] {
  if (!footer) return [];
  const hits = [...footer.normalize("NFC").matchAll(LINK_RE)]
    .map((m) => m[0].replace(/[.,;:!?]+$/u, "").trim())
    .filter(Boolean);
  return [...new Set(hits)];
}

const EXPLANATION: Record<FooterChannel, string> = {
  facebook: "Chân bài có link dẫn ra ngoài. Bài Facebook có link ra ngoài thường được hiển thị cho ít người hơn.",
  instagram: "Chân bài có link. Link trong caption Instagram không bấm được và có thể làm bài ít được đề xuất hơn.",
  tiktok: "Chân bài có link. Link trong mô tả video TikTok không bấm được.",
};

const SUGGESTION: Record<FooterChannel, string> = {
  facebook: "Bỏ link khỏi chân bài và đăng link ở bình luận đầu tiên của bài.",
  instagram: "Bỏ link khỏi chân bài; để link ở phần giới thiệu trang (bio) và ghi \"link ở bio\".",
  tiktok: "Bỏ link khỏi chân bài; để link ở phần giới thiệu tài khoản.",
};

/** FOOTER_LINK: chân bài của bài đăng công khai có link. Kênh khác (email, tin nhắn) không có chân bài. */
export function checkFooterLinks(channel: string, footer: string | null | undefined): CheckFlag[] {
  if (channel !== "facebook" && channel !== "instagram" && channel !== "tiktok") return [];
  const links = findFooterLinks(footer);
  if (links.length === 0) return [];
  return [
    {
      rule_id: "FOOTER_LINK",
      category: "platform_spec",
      severity: "block",
      evidence: links.map((l) => `"${l}"`).join(", "),
      explanation: EXPLANATION[channel],
      suggestion: SUGGESTION[channel],
      overridable: true,
      detected_by: "code",
      policy_source: formatPolicySource(POLICY_SOURCES.footerLink),
    },
  ];
}
