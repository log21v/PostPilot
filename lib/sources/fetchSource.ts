// Người giữ: Thùy (C07). Tải trang nguồn ở server rồi lấy nội dung chính.
import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { cleanSourceText } from "./clean";
import { extractFootnotes, type SourceFootnote } from "./footnotes";
import { extractFromHtml, type ExtractedSource } from "./html";
import { cleanUrlCandidate, MAX_INPUT_URLS } from "./parseInput";

const TIMEOUT_MS = 10_000;
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 3;

export interface FetchedSource extends ExtractedSource {
  /** Văn bản gốc lấy từ trang (trước khi bỏ ký hiệu chú thích), để đối chiếu (TC-SRC-04). */
  raw_text: string;
  /** Cảnh báo không chặn luồng, ví dụ thiếu ngày (E2). */
  warnings: string[];
  /** Ký hiệu chú thích (n) ↔ nguồn số liệu cuối bài, ghép trước khi làm sạch (T9). */
  footnotes: SourceFootnote[];
  /** Danh sách URL đã tải thành công (khi người dùng đưa 1–3 link). */
  source_urls?: string[];
}

export type FetchSourceResult =
  | { ok: true; source: FetchedSource }
  | { ok: false; error: string };

/** Địa chỉ nội bộ/riêng tư: không cho server tải (tránh dùng app để dò mạng nội bộ). */
export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
    );
  }
  const v6 = ip.toLowerCase();
  if (v6.startsWith("::ffff:")) return isPrivateAddress(v6.slice(7));
  return v6 === "::" || v6 === "::1" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80");
}

async function assertPublicUrl(url: URL): Promise<void> {
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Chỉ nhận link http hoặc https.");
  if (url.username || url.password) throw new Error("Link không được chứa tên đăng nhập hay mật khẩu.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error("Không tải được link nội bộ.");
  }
  const addresses = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);
  if (addresses.length === 0 || addresses.some(isPrivateAddress)) throw new Error("Không tải được link nội bộ.");
}

async function readLimited(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      throw new Error("Trang quá lớn để lấy nội dung.");
    }
    chunks.push(value);
  }
  return new TextDecoder("utf-8").decode(Buffer.concat(chunks));
}

/** Tải link và lấy nội dung chính. Lỗi trả thông báo tiếng Việt để màn hình hiện ô dán văn bản (E1). */
export async function fetchSource(
  input: string,
  deps: { fetch?: typeof fetch; checkUrl?: (url: URL) => Promise<void> } = {},
): Promise<FetchSourceResult> {
  const doFetch = deps.fetch ?? fetch;
  const checkUrl = deps.checkUrl ?? assertPublicUrl;

  let url: URL;
  let originalPath = "/";
  try {
    url = new URL(cleanUrlCandidate(input));
    originalPath = url.pathname;
  } catch {
    return { ok: false, error: "Link không hợp lệ. Hãy kiểm tra lại hoặc dán nội dung bài vào ô bên dưới." };
  }

  try {
    let res: Response | undefined;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await checkUrl(url);
      res = await doFetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "user-agent": "PostPilot/0.1 (source reader)", accept: "text/html,application/xhtml+xml" },
      });
      const location = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && location) {
        url = new URL(location, url);
        continue;
      }
      break;
    }
    if (!res || (res.status >= 300 && res.status < 400)) throw new Error("Link chuyển hướng quá nhiều lần.");
    // Nhiều trang trả 200 cho link hỏng bằng cách chuyển về trang chủ.
    if (originalPath !== "/" && url.pathname === "/") {
      throw new Error("Link dẫn về trang chủ, có thể bài viết không còn tồn tại.");
    }
    if (!res.ok) throw new Error(`Trang trả lỗi ${res.status}.`);
    const type = res.headers.get("content-type") ?? "";
    if (type && !/html/i.test(type)) throw new Error("Link không phải trang web (HTML).");

    const extracted = extractFromHtml(await readLimited(res), url.toString());
    if (extracted.text.length < 200) throw new Error("Không tìm thấy nội dung chính trên trang (có thể trang chặn máy đọc).");

    const warnings: string[] = [];
    if (!extracted.looks_like_article) {
      warnings.push("Trang này có thể không phải một bài viết (ví dụ trang chủ, trang danh sách). Hãy kiểm tra lại link.");
    }
    if (!extracted.published_date) warnings.push("Không tìm thấy ngày công bố. Hãy nhập ngày tay.");
    return {
      ok: true,
      source: {
        ...extracted,
        raw_text: extracted.text,
        text: cleanSourceText(extracted.text),
        warnings,
        footnotes: extractFootnotes(extracted.text),
        source_urls: [extracted.url],
      },
    };
  } catch (err) {
    const reason =
      err instanceof Error && err.name === "TimeoutError"
        ? "Trang phản hồi quá lâu."
        : err instanceof Error
          ? err.message
          : "Lỗi không rõ.";
    return { ok: false, error: `Không lấy được nội dung từ link. ${reason} Hãy dán nội dung bài vào ô bên dưới.` };
  }
}

const MAX_COMBINED_SOURCE_CHARS = 29_000;

/**
 * Tải tối đa 3 link công khai và ghép nội dung thành một `FetchedSource` thống nhất,
 * giữ đủ `source_urls` cho dòng "Nguồn:" ở bước viết bài.
 */
export async function fetchSources(
  inputs: readonly string[],
  deps: { fetch?: typeof fetch; checkUrl?: (url: URL) => Promise<void> } = {},
): Promise<FetchSourceResult> {
  const uniqueUrls: string[] = [];
  const seen = new Set<string>();
  for (const raw of inputs) {
    const cleaned = cleanUrlCandidate(raw);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    uniqueUrls.push(cleaned);
    if (uniqueUrls.length >= MAX_INPUT_URLS) break;
  }

  if (uniqueUrls.length === 0) {
    return { ok: false, error: "Chưa có link hợp lệ để tải. Hãy kiểm tra lại hoặc dán nội dung bài vào ô bên dưới." };
  }

  if (uniqueUrls.length === 1) {
    return fetchSource(uniqueUrls[0], deps);
  }

  const results = await Promise.all(uniqueUrls.map((u) => fetchSource(u, deps)));
  const succeeded: FetchedSource[] = [];
  const failed: Array<{ url: string; error: string }> = [];

  results.forEach((res, idx) => {
    if (res.ok) succeeded.push(res.source);
    else failed.push({ url: uniqueUrls[idx], error: res.error });
  });

  if (succeeded.length === 0) {
    return {
      ok: false,
      error: `Không lấy được nội dung từ ${failed.length} link đã dán. ${failed[0]?.error ?? "Hãy dán nội dung bài vào ô bên dưới."}`,
    };
  }

  if (succeeded.length === 1) {
    const only = succeeded[0];
    const warnings = [...only.warnings];
    if (failed.length > 0) {
      warnings.push(
        `Không tải được ${failed.length} link (${failed.map((f) => f.url).join(", ")}); hệ thống dùng nội dung từ link còn lại.`,
      );
    }
    return { ok: true, source: { ...only, warnings } };
  }

  const perSourceBudget = Math.floor(MAX_COMBINED_SOURCE_CHARS / succeeded.length);
  const combinedText = succeeded
    .map((s, idx) => {
      const header = `--- Nguồn ${idx + 1}: ${s.title || s.publisher || s.url} (${s.url}) ---`;
      const body = s.text.length > perSourceBudget ? `${s.text.slice(0, perSourceBudget).trimEnd()}…` : s.text;
      return `${header}\n${body}`;
    })
    .join("\n\n");

  const combinedRaw = succeeded
    .map((s, idx) => `--- Nguồn ${idx + 1}: ${s.url} ---\n${s.raw_text}`)
    .join("\n\n");

  const publishers = [...new Set(succeeded.map((s) => s.publisher.trim()).filter(Boolean))];
  const firstDate = succeeded.find((s) => s.published_date)?.published_date ?? "";
  const title = succeeded.map((s) => s.title.trim()).filter(Boolean).slice(0, 2).join(" | ") || succeeded[0].title;
  const warnings = [...new Set(succeeded.flatMap((s) => s.warnings))];
  if (failed.length > 0) {
    warnings.push(
      `Không tải được ${failed.length} link (${failed.map((f) => f.url).join(", ")}); hệ thống dùng nội dung từ ${succeeded.length} link còn lại.`,
    );
  }

  return {
    ok: true,
    source: {
      title,
      publisher: publishers.join(", "),
      published_date: firstDate,
      url: succeeded[0].url,
      source_urls: succeeded.map((s) => s.url),
      looks_like_article: succeeded.some((s) => s.looks_like_article),
      raw_text: combinedRaw,
      text: combinedText,
      warnings,
      footnotes: succeeded[0].footnotes,
    },
  };
}
