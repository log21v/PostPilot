// Người giữ: Thùy (C11). Ngày đăng của nội dung người dùng tự dán (Q-AG-34, chạy Vercel 04/12/2026).
import { normalizeDate } from "@/lib/sources/html";

/**
 * Ngày đăng cho nguồn dán tay:
 * - đã có ngày (từ trang đọc được) thì giữ;
 * - có link (dán tay sau khi đọc link lỗi) thì đoán từ ngày đầu tiên trong 600 ký tự đầu như cũ;
 * - không có link thì KHÔNG đoán: ngày đầu tiên trong đoạn dán thường là ngày sự kiện/ưu đãi, không phải ngày đăng.
 *   Ngày đăng thật (nếu có) do bước 1 đọc ra.
 */
export function pastedSourcePublishedDate(
  cleanedText: string,
  base?: { url?: string; source_urls?: readonly string[]; published_date?: string },
): string {
  if (base?.published_date) return base.published_date;
  const hasLink = Boolean(base?.url?.trim()) || (base?.source_urls ?? []).some((u) => u.trim());
  return hasLink ? normalizeDate(cleanedText.slice(0, 600)) : "";
}
