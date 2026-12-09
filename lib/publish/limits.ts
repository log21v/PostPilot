// Hằng số giới hạn số ảnh cho mỗi bài đăng theo kênh.
// Không import "server-only" để cả server và UI (Tạo nội dung, Duyệt) cùng dùng một nguồn duy nhất.

/**
 * Số ảnh tối đa cho bài Instagram (carousel).
 * Nguồn: Meta Content Publishing — đội đặt 20 theo Long 06/12/2026
 * (trang tài liệu Meta có bản ghi 10 và bản ghi 20, cần kiểm lại khi đăng thật).
 */
export const MAX_INSTAGRAM_IMAGES = 20;

/**
 * Số ảnh tối đa cho bài Facebook nhiều ảnh.
 * Ghi chú: Meta không công bố rõ giới hạn cứng cho Facebook Page multi-photo;
 * đây là ngưỡng nội bộ của đội để tránh quá tải thời gian đăng, đổi ở một chỗ duy nhất này.
 */
export const MAX_FACEBOOK_IMAGES = 30;

/**
 * Số ảnh tối đa cho bài TikTok ảnh (Content Posting API Direct Post media_type=PHOTO).
 */
export const MAX_TIKTOK_IMAGES = 35;

/** Ngưỡng trần chung cho schema đầu vào các kênh mạng xã hội. */
export const MAX_SOCIAL_IMAGES_HARD = MAX_TIKTOK_IMAGES;

/** Trả số ảnh tối đa cho kênh; email/message trả 0 (không gắn ảnh). */
export function maxImagesForChannel(channel: string): number {
  if (channel === "instagram") return MAX_INSTAGRAM_IMAGES;
  if (channel === "facebook") return MAX_FACEBOOK_IMAGES;
  if (channel === "tiktok") return MAX_TIKTOK_IMAGES;
  return 0;
}

/** Instagram chỉ nhận tối đa MAX_INSTAGRAM_IMAGES (20) ảnh mỗi bài. */
export function instagramAllowedForImageCount(count: number): boolean {
  return Number.isFinite(count) && count <= MAX_INSTAGRAM_IMAGES;
}

/** TikTok cho phép đăng khi có video hoặc có từ 1 đến MAX_TIKTOK_IMAGES (35) ảnh. */
export function tiktokAllowedForMedia(imageCount: number, hasVideo: boolean): boolean {
  if (hasVideo) return true;
  return Number.isFinite(imageCount) && imageCount >= 1 && imageCount <= MAX_TIKTOK_IMAGES;
}
