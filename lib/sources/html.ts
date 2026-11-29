// Người giữ: Thùy (C07). Lấy nội dung chính từ HTML bằng code có sẵn (không thêm thư viện).
// Đây là cách đơn giản dựa trên thẻ HTML: đủ cho trang tin dạng bài viết, không phải trình đọc HTML đầy đủ.

export interface ExtractedSource {
  title: string;
  publisher: string;
  /** Ngày công bố dạng YYYY-MM-DD; rỗng nếu không tìm thấy. */
  published_date: string;
  url: string;
  text: string;
  /** false khi trang tự khai không phải bài viết (og:type khác "article"), ví dụ trang chủ, trang danh sách. */
  looks_like_article: boolean;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  copy: "©",
  reg: "®",
  trade: "™",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? m;
  });
}

/** Lấy giá trị `content` của thẻ meta theo property/name. */
function metaContent(html: string, key: string): string {
  const re = new RegExp(
    `<meta\\b[^>]*(?:property|name|itemprop)\\s*=\\s*["']${key}["'][^>]*>`,
    "i",
  );
  const tag = html.match(re)?.[0];
  if (!tag) return "";
  const content = tag.match(/content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i);
  return decodeEntities((content?.[1] ?? content?.[2] ?? "").trim());
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function validYmd(y: number, m: number, d: number): string {
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return "";
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Chuẩn hóa một chuỗi ngày thường gặp về YYYY-MM-DD; không hiểu thì trả rỗng. */
export function normalizeDate(raw: string): string {
  const s = raw.trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return validYmd(+m[1], +m[2], +m[3]);
  // 07/10/2024 (ngày/tháng/năm, kiểu Việt Nam)
  m = s.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (m) return validYmd(+m[3], +m[2], +m[1]);
  // October 7, 2024 · Oct 7 2024
  m = s.match(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/);
  if (m && MONTHS[m[1].slice(0, 3).toLowerCase()]) return validYmd(+m[3], MONTHS[m[1].slice(0, 3).toLowerCase()], +m[2]);
  // 7 October 2024
  m = s.match(/\b(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})\b/);
  if (m && MONTHS[m[2].slice(0, 3).toLowerCase()]) return validYmd(+m[3], MONTHS[m[2].slice(0, 3).toLowerCase()], +m[1]);
  // ngày 7 tháng 10 năm 2024
  m = s.match(/ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{4})/i);
  if (m) return validYmd(+m[3], +m[2], +m[1]);
  return "";
}

function findPublishedDate(html: string, text: string, allowTextGuess: boolean): string {
  const fromMeta =
    metaContent(html, "article:published_time") ||
    metaContent(html, "og:published_time") ||
    metaContent(html, "datePublished") ||
    metaContent(html, "pubdate") ||
    metaContent(html, "publish-date") ||
    metaContent(html, "date");
  if (fromMeta && normalizeDate(fromMeta)) return normalizeDate(fromMeta);

  const jsonLd = html.match(/"datePublished"\s*:\s*"([^"]+)"/i)?.[1];
  if (jsonLd && normalizeDate(jsonLd)) return normalizeDate(jsonLd);

  const timeAttr = html.match(/<time\b[^>]*datetime\s*=\s*["']([^"']+)["']/i)?.[1];
  if (timeAttr && normalizeDate(timeAttr)) return normalizeDate(timeAttr);

  // Cuối cùng: ngày đầu tiên xuất hiện trong 600 ký tự đầu của nội dung chính.
  // Không đoán trên trang không phải bài viết (trang danh sách có ngày của tin khác).
  return allowTextGuess ? normalizeDate(text.slice(0, 600)) : "";
}

/** Bỏ khối không phải nội dung chính. */
function stripNoise(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|template|svg|iframe|form|button|select)\b[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<(nav|header|footer|aside|menu)\b[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]+\b(?:role\s*=\s*["'](?:navigation|banner|contentinfo|complementary)["'])[^>]*>[\s\S]*?<\/[a-z0-9]+\s*>/gi, " ");
}

/** Lấy phần trong thẻ đầu tiên khớp, kể cả thẻ lồng cùng tên. */
function innerOf(html: string, tag: string): string | undefined {
  const open = new RegExp(`<${tag}\\b[^>]*>`, "i");
  const start = html.search(open);
  if (start < 0) return undefined;
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
  re.lastIndex = start;
  let depth = 0;
  let contentStart = -1;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    if (m[1] === "") {
      if (depth === 0) contentStart = m.index + m[0].length;
      depth++;
    } else {
      depth--;
      if (depth === 0) return html.slice(contentStart, m.index);
    }
  }
  return html.slice(contentStart);
}

/** HTML → văn bản thuần: thẻ khối thành xuống dòng, gộp khoảng trắng. */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<li\b[^>]*>/gi, "\n- ")
      .replace(/<\/(p|div|section|article|h[1-6]|li|ul|ol|tr|blockquote|figure|figcaption|table)>/gi, "\n")
      .replace(/<(p|div|section|h[1-6]|ul|ol|tr|blockquote|table)\b[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/ /g, " ")
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Lấy tiêu đề, nhà phát hành, ngày, nội dung chính từ HTML của một trang bài viết. */
export function extractFromHtml(html: string, url: string): ExtractedSource {
  const cleaned = stripNoise(html);
  const main = innerOf(cleaned, "article") ?? innerOf(cleaned, "main") ?? innerOf(cleaned, "body") ?? cleaned;
  const text = htmlToText(main);

  const h1 = innerOf(main, "h1");
  const title =
    metaContent(html, "og:title") ||
    (h1 ? htmlToText(h1) : "") ||
    decodeEntities(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "");

  const publisher = metaContent(html, "og:site_name") || hostnameOf(url);

  const ogType = metaContent(html, "og:type").toLowerCase();
  const looks_like_article = !ogType || ogType === "article";

  return {
    title,
    publisher,
    published_date: findPublishedDate(html, text, looks_like_article),
    url,
    text,
    looks_like_article,
  };
}
