// Người giữ: Thùy. Chân bài (Hồ sơ doanh nghiệp, 06/12/2026): đoạn cố định doanh nghiệp nhập 1 lần
// (vd địa chỉ, hotline, website), tự gắn vào cuối mọi bài đăng công khai (Facebook, Instagram, TikTok).
// Chân bài do doanh nghiệp tự nhập nên KHÔNG đưa vào bước kiểm (số điện thoại, địa chỉ trong chân bài không phải
// "con số không có trong nguồn"): kiểm thì gỡ chân bài ra trước, kiểm xong giữ nguyên bài có chân bài.

export const MAX_POST_FOOTER_LENGTH = 500;

/** Kênh đăng công khai được gắn chân bài (email, tin nhắn giữ định dạng riêng). */
export function channelHasPostFooter(channel: string): boolean {
  return channel === "facebook" || channel === "instagram" || channel === "tiktok";
}

/** Chuẩn hóa chân bài: NFC, bỏ khoảng trắng thừa cuối dòng, tối đa 6 dòng, tối đa 500 ký tự. */
export function normalizePostFooter(footer: string | null | undefined): string {
  if (!footer) return "";
  return footer
    .normalize("NFC")
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+$/u, ""))
    .filter((l, i, arr) => l.trim() !== "" || (i > 0 && arr[i - 1].trim() !== ""))
    .slice(0, 6)
    .join("\n")
    .trim()
    .slice(0, MAX_POST_FOOTER_LENGTH);
}

/** Bài đã có chân bài ở cuối chưa (so sau khi chuẩn hóa). */
export function hasPostFooter(text: string, footer: string | null | undefined): boolean {
  const f = normalizePostFooter(footer);
  if (!f) return false;
  return text.normalize("NFC").replace(/\s+$/u, "").endsWith(f);
}

/** Gắn chân bài vào cuối bài (cách 1 dòng trống). Đã có thì không gắn lại. */
export function appendPostFooter(text: string, footer: string | null | undefined): string {
  const f = normalizePostFooter(footer);
  if (!f || hasPostFooter(text, f)) return text;
  return `${text.replace(/\s+$/u, "")}\n\n${f}`;
}

/** Gỡ chân bài khỏi cuối bài (nếu còn nguyên). Người dùng đã sửa chân bài thì giữ nguyên bài. */
export function stripPostFooter(text: string, footer: string | null | undefined): string {
  const f = normalizePostFooter(footer);
  if (!f) return text;
  const t = text.normalize("NFC").replace(/\s+$/u, "");
  if (!t.endsWith(f)) return text;
  return t.slice(0, t.length - f.length).replace(/\s+$/u, "");
}

/** Gắn chân bài cho các bản đăng công khai trong danh sách bản nháp. */
export function withPostFooter<T extends { channel: string; text: string }>(drafts: readonly T[], footer: string | null | undefined): T[] {
  const f = normalizePostFooter(footer);
  if (!f) return [...drafts];
  return drafts.map((d) => (channelHasPostFooter(d.channel) ? { ...d, text: appendPostFooter(d.text, f) } : d));
}

// Long 07/12/2026 (mục #6, cách A): chữ ký email do doanh nghiệp nhập trong Hồ sơ DN, tự gắn vào cuối mọi bản nháp
// email (cách 1 dòng trống), gỡ ra trước khi kiểm (số điện thoại, website trong chữ ký không phải lỗi nội dung).
// Dùng chung cách chuẩn hóa và so khớp với chân bài.

/** Kênh được gắn chữ ký: chỉ email. */
export function channelHasEmailSignature(channel: string): boolean {
  return channel === "email";
}

/** Gắn chữ ký vào các bản email trong danh sách bản nháp. */
export function withEmailSignature<T extends { channel: string; text: string }>(
  drafts: readonly T[],
  signature: string | null | undefined,
): T[] {
  const s = normalizePostFooter(signature);
  if (!s) return [...drafts];
  return drafts.map((d) => (channelHasEmailSignature(d.channel) ? { ...d, text: appendPostFooter(d.text, s) } : d));
}

/** Đoạn cố định cuối bài theo kênh: chân bài (FB/IG/TikTok) hoặc chữ ký (email). */
export function fixedTailFor(
  channel: string,
  tails: { postFooter?: string | null; emailSignature?: string | null },
): string | undefined {
  if (channelHasPostFooter(channel)) return tails.postFooter ?? undefined;
  if (channelHasEmailSignature(channel)) return tails.emailSignature ?? undefined;
  return undefined;
}
