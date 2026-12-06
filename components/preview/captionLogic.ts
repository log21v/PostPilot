export type CaptionSegmentType = "text" | "hashtag" | "link" | "mention";

export interface CaptionSegment {
  type: CaptionSegmentType;
  text: string;
}

const DEFAULT_PAGE_NAME = "Trang của bạn";
const DEFAULT_IG_USERNAME = "tai_khoan_cua_ban";

// Thứ tự ưu tiên: link trước (để URL có # hoặc @ không bị tách nhầm), sau đó hashtag tiếng Việt, rồi mention.
const TOKEN_REGEX =
  /((?:https?:\/\/|www\.)[^\s<>()]+)|((?<![\p{L}\p{N}_])#[\p{L}\p{N}_]+)|((?<![\p{L}\p{N}_.])@[A-Za-z0-9._]+)/gu;

const TRAILING_PUNCTUATION_REGEX = /[.,!?;:'"”’)\]]+$/;

function splitTrailingPunctuation(raw: string): { core: string; trailing: string } {
  const match = TRAILING_PUNCTUATION_REGEX.exec(raw);
  if (!match) return { core: raw, trailing: "" };
  const core = raw.slice(0, match.index);
  return { core, trailing: match[0] };
}

function pushSegment(segments: CaptionSegment[], type: CaptionSegmentType, text: string): void {
  if (!text) return;
  const last = segments[segments.length - 1];
  if (last && last.type === "text" && type === "text") {
    last.text += text;
    return;
  }
  segments.push({ type, text });
}

/** Tách caption thành các đoạn thuần text / hashtag / link / mention để tô màu xem trước. */
export function parseCaptionSegments(caption: string): CaptionSegment[] {
  if (!caption) return [];

  const segments: CaptionSegment[] = [];
  let lastIndex = 0;

  for (const match of caption.matchAll(TOKEN_REGEX)) {
    const start = match.index ?? 0;
    const raw = match[0];

    if (start > lastIndex) {
      pushSegment(segments, "text", caption.slice(lastIndex, start));
    }

    if (match[1]) {
      const { core, trailing } = splitTrailingPunctuation(raw);
      if (core.length > 0 && core !== "http://" && core !== "https://" && core !== "www.") {
        pushSegment(segments, "link", core);
        pushSegment(segments, "text", trailing);
      } else {
        pushSegment(segments, "text", raw);
      }
    } else if (match[2]) {
      pushSegment(segments, "hashtag", raw);
    } else if (match[3]) {
      const { core, trailing } = splitTrailingPunctuation(raw);
      if (core.length > 1) {
        pushSegment(segments, "mention", core);
        pushSegment(segments, "text", trailing);
      } else {
        pushSegment(segments, "text", raw);
      }
    }

    lastIndex = start + raw.length;
  }

  if (lastIndex < caption.length) {
    pushSegment(segments, "text", caption.slice(lastIndex));
  }

  return segments;
}

/** Kiểm tra caption có chứa đường dẫn (http/https/www) hay không. */
export function hasLink(caption: string): boolean {
  if (!caption) return false;
  return parseCaptionSegments(caption).some((segment) => segment.type === "link");
}

/** Gộp nội dung chính và danh sách hashtag thành caption đầy đủ để hiển thị xem trước. */
export function combineCaptionWithHashtags(
  body: string,
  hashtags?: readonly string[] | null,
): string {
  const cleanBody = body.trimEnd();
  const cleanTags = (hashtags ?? []).map((t) => t.trim()).filter(Boolean);
  if (cleanTags.length === 0) return cleanBody;
  const tagLine = cleanTags.join(" ");
  if (!cleanBody) return tagLine;
  if (cleanBody.includes(tagLine)) return cleanBody;
  return `${cleanBody}\n\n${tagLine}`;
}

/** Chuẩn hóa tên hiển thị Facebook Page từ tên thương hiệu (fallback "Trang của bạn"). */
export function resolveFacebookPageName(workspaceName?: string | null): string {
  const trimmed = workspaceName?.trim() ?? "";
  if (!trimmed || trimmed.toLocaleLowerCase("vi") === "thương hiệu này") {
    return DEFAULT_PAGE_NAME;
  }
  return trimmed;
}

/** Tạo chữ cái đầu đại diện avatar cho Facebook Page. */
export function getAvatarInitial(pageName: string, avatarText?: string): string {
  const source = (avatarText?.trim() || pageName.trim() || DEFAULT_PAGE_NAME).trim();
  const first = Array.from(source)[0] ?? "T";
  return first.toLocaleUpperCase("vi");
}

/** Tạo tên tài khoản Instagram dạng không dấu, viết thường từ tên thương hiệu. */
export function resolveInstagramUsername(workspaceName?: string | null): string {
  const trimmed = workspaceName?.trim() ?? "";
  if (!trimmed || trimmed.toLocaleLowerCase("vi") === "thương hiệu này") {
    return DEFAULT_IG_USERNAME;
  }
  const normalized = trimmed
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  return normalized || DEFAULT_IG_USERNAME;
}
