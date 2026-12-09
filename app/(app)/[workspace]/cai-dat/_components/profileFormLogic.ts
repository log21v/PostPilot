// Logic thuần cho form Hồ sơ doanh nghiệp (không DOM, test được).
import type { AiProfile, BusinessInput } from "@/lib/pipeline/businessProfileSchema";

export function emptyBusinessInput(brandName = ""): BusinessInput {
  return {
    brandName,
    logoAssetId: null,
    industry: "other",
    industryOther: "",
    products: "",
    region: "",
    goals: [],
    goalsNote: "",
    voiceTraits: [],
    voiceCustom: "",
    selfName: "",
    readerName: "",
    voiceNotes: "",
    sampleUrls: [],
    postFooter: "",
    brandHashtag: "",
    campaignHashtag: "",
    emailSignature: "",
  };
}

/** Mỗi dòng một mục; bỏ dòng trống, bỏ trùng (không phân biệt hoa thường). */
export function linesToList(text: string, max = 30): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const v = raw.trim();
    const k = v.toLocaleLowerCase("vi");
    if (!v || seen.has(k)) continue;
    seen.add(k);
    out.push(v);
    if (out.length >= max) break;
  }
  return out;
}

export function listToLines(list: readonly string[]): string {
  return list.join("\n");
}

/** Hashtag nhập cách nhau bởi dấu cách/xuống dòng/dấu phẩy; tự thêm "#", bỏ dấu tiếng Việt không hợp lệ thì giữ nguyên để zod báo. */
export function parseHashtags(text: string, max = 5): string[] {
  return linesToList(
    text
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith("#") ? t : `#${t}`))
      .join("\n"),
    max,
  );
}

/** Link bài mẫu: mỗi dòng một link http(s), tối đa 5. */
export function parseSampleUrls(text: string): { urls: string[]; invalid: string[] } {
  const urls: string[] = [];
  const invalid: string[] = [];
  for (const line of linesToList(text, 10)) {
    try {
      const u = new URL(line);
      if (u.protocol === "http:" || u.protocol === "https:") urls.push(u.toString());
      else invalid.push(line);
    } catch {
      invalid.push(line);
    }
  }
  return { urls: urls.slice(0, 5), invalid };
}

/** Kiểm nhanh phía trình duyệt trước khi gọi AI (server vẫn kiểm lại bằng zod). */
export function validateBusinessInput(input: BusinessInput): string | null {
  if (!input.brandName.trim()) return "Hãy nhập tên thương hiệu.";
  if (input.industry === "other" && !input.industryOther.trim()) return "Hãy ghi ngành nghề của bạn.";
  if (!input.products.trim()) return "Hãy mô tả sản phẩm hoặc dịch vụ chính.";
  return null;
}

/** Đánh lại mã nhóm khách S1… sau khi thêm/xóa. */
export function renumberSegments(segments: AiProfile["segments"]): AiProfile["segments"] {
  return segments.slice(0, 5).map((s, i) => ({ ...s, code: `S${i + 1}` }));
}

export function profileStatusLabel(status: "none" | "draft" | "confirmed", confirmedAt: string | null): string {
  if (status === "confirmed") {
    const when = confirmedAt
      ? new Date(confirmedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" })
      : "";
    return `Đã xác nhận${when ? ` lúc ${when}` : ""}. AI viết bài đang dùng hồ sơ này.`;
  }
  if (status === "draft") return "AI đã tạo hồ sơ, chờ bạn xem và xác nhận. Chưa dùng cho viết bài.";
  return "Chưa có hồ sơ. Nhập thông tin rồi bấm “Tạo hồ sơ bằng AI”.";
}
