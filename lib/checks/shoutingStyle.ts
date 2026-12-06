// Người giữ: Thùy. Giấy 2.20 T3 (Long 06/12/2026): viết HOA cả câu và dãy "!!!" trong bài mạng xã hội.
// Mức "Thông tin" (info), không chặn. Email đã có luật riêng (EMAIL_SUBJECT_CAPS, EMAIL_PUNCT_ABUSE) nên không chạy ở đây.
// Thuần code, dùng được ở server và client (kiểm lại ngay khi người dùng sửa tay).
import { formatPolicySource, POLICY_SOURCES } from "@/lib/policy";
import type { CheckFlag } from "./types";

type SocialChannel = "facebook" | "instagram" | "tiktok";

function isSocial(channel: string): channel is SocialChannel {
  return channel === "facebook" || channel === "instagram" || channel === "tiktok";
}

/** Bỏ hashtag, @tag và link trước khi xét chữ hoa (#TikTokShop, @Ecomdy không tính là "hét"). */
function stripTokens(line: string): string {
  return line
    .replace(/(?<![\p{L}\p{N}_])[#@][\p{L}\p{N}_.]+/gu, " ")
    .replace(/https?:\/\/\S+|www\.\S+/giu, " ");
}

/**
 * Câu viết HOA toàn bộ: ít nhất 3 từ có chữ, mỗi từ ≥ 2 chữ cái, tổng ≥ 10 chữ cái, và không còn chữ thường nào.
 * Ngưỡng này bỏ qua tên viết tắt ngắn đứng riêng (GMV MAX, TIKTOK SHOP) nhưng bắt được câu hét cả dòng.
 */
export function findShoutingLines(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.normalize("NFC").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const core = stripTokens(line);
    const words = core.split(/\s+/).filter((w) => (w.match(/\p{L}/gu) ?? []).length >= 2);
    const letters = core.match(/\p{L}/gu) ?? [];
    if (words.length < 3 || letters.length < 10) continue;
    if (core === core.toLocaleUpperCase("vi") && core !== core.toLocaleLowerCase("vi")) out.push(line);
  }
  return out;
}

/** Dãy từ 3 dấu trở lên có ít nhất 2 dấu chấm than: "!!!", "!!?", "?!!". */
const EXCLAIM_RUN_RE = /[!?]{3,}/g;

export function findExclaimRuns(text: string): string[] {
  const runs = [...text.matchAll(EXCLAIM_RUN_RE)]
    .map((m) => m[0])
    .filter((r) => (r.match(/!/g) ?? []).length >= 2);
  return [...new Set(runs)];
}

function shorten(line: string, max = 80): string {
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

/** SOCIAL_SHOUTING_CAPS và SOCIAL_EXCLAIM_RUN: mức Thông tin cho Facebook, Instagram, TikTok. */
export function checkShoutingStyle(channel: string, text: string): CheckFlag[] {
  if (!isSocial(channel)) return [];
  const flags: CheckFlag[] = [];
  const source = formatPolicySource(POLICY_SOURCES.teamShouting);

  const caps = findShoutingLines(text);
  if (caps.length > 0) {
    flags.push({
      rule_id: "SOCIAL_SHOUTING_CAPS",
      category: "voice",
      severity: "info",
      evidence: caps.map((l) => `"${shorten(l)}"`).join(", "),
      explanation: "Có câu viết HOA toàn bộ. Người đọc dễ thấy như đang bị la và bài trông giống quảng cáo rẻ tiền.",
      suggestion: "Chỉ viết hoa chữ cái đầu câu và tên riêng; muốn nhấn mạnh thì đưa ý đó lên dòng đầu.",
      overridable: true,
      detected_by: "code",
      policy_source: source,
    });
  }

  const runs = findExclaimRuns(text);
  if (runs.length > 0) {
    flags.push({
      rule_id: "SOCIAL_EXCLAIM_RUN",
      category: "voice",
      severity: "info",
      evidence: runs.map((r) => `"${r}"`).join(", "),
      explanation: "Có dãy nhiều dấu chấm than liên tiếp, làm bài kém chuyên nghiệp và giống văn câu khách.",
      suggestion: "Giữ tối đa một dấu chấm than ở cuối câu.",
      overridable: true,
      detected_by: "code",
      policy_source: source,
    });
  }
  return flags;
}
