// Logic thuần cho D: tùy chọn sửa trên thẻ từ ngữ/chủ đề nhạy cảm (uyển ngữ Tầng 1, bỏ cụm, thay bằng cụm khác)
// và hàm thay thế cục bộ (không cần gọi AI khi thay thế đơn giản).
// TUYỆT ĐỐI KHÔNG sinh Tầng 2–4 (lách kiểm duyệt): mọi gợi ý chỉ lấy từ TIER1_EUPHEMISM_GROUPS trong lib/policy.
import {
  SENSITIVE_SELF_RESPONSIBILITY_RULE_IDS,
  findPolicySensitiveTerms,
  getSelfResponsibilityKind,
} from "@/lib/checks/circumvention";
import type { CheckFlag } from "@/lib/checks/types";
import { formatTier1EuphemismPairs, lookupTier1Euphemism } from "@/lib/policy";
import { excerptCandidates, findExcerptRanges, type TextRange } from "./flagHighlightLogic";

export interface SensitiveTermOption {
  term: string;
  euphemisms: readonly string[];
}

export type LocalSensitiveFixAction =
  | { kind: "euphemism"; replacements: Readonly<Record<string, string>> }
  | { kind: "remove" }
  | { kind: "custom"; replacement: string };

export interface LocalSensitiveFixResult {
  applied: boolean;
  nextText: string;
  matchCount: number;
}

/** Thẻ từ ngữ/chủ đề nhạy cảm (A, B, CNT-01, CNT-08, AI_SENSITIVE_TOPIC, REACH_SENSITIVE_WORDING, POL_PERSONAL_ATTRIBUTE) mở hộp chọn cách sửa khi bấm ✓. */
export function shouldShowSensitiveFixChoice(flag: CheckFlag): boolean {
  return getSelfResponsibilityKind(flag) === "sensitive";
}

/** True nếu đây là thẻ cờ khác có chứa từ nhạy cảm (trường hợp B, vd "Thông tin không có trong nguồn"). */
export function isNonSensitiveHostFlag(flag: CheckFlag): boolean {
  return (
    flag.has_sensitive_terms === true &&
    !SENSITIVE_SELF_RESPONSIBILITY_RULE_IDS.has(flag.rule_id)
  );
}

/** Rút danh sách các từ nhạy cảm có gợi ý uyển ngữ Tầng 1 từ bằng chứng của thẻ. */
export function extractSensitiveTermOptions(flag: Pick<CheckFlag, "evidence">): SensitiveTermOption[] {
  const seen = new Set<string>();
  const out: SensitiveTermOption[] = [];

  const addTerm = (rawTerm: string) => {
    const hit = lookupTier1Euphemism(rawTerm);
    if (!hit) return;
    const key = hit.entry.term.normalize("NFC").toLocaleLowerCase("vi");
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ term: hit.entry.term, euphemisms: hit.entry.euphemisms });
  };

  for (const term of findPolicySensitiveTerms(flag.evidence)) {
    addTerm(term);
  }
  for (const m of (flag.evidence ?? "").matchAll(/"([^"]+)"/g)) {
    addTerm(m[1]);
  }

  return out;
}

function preserveLeadingCase(original: string, replacement: string): string {
  if (!original || !replacement) return replacement;
  const origFirst = original[0];
  const isOrigUpper =
    origFirst !== origFirst.toLocaleLowerCase("vi") &&
    origFirst === origFirst.toLocaleUpperCase("vi");
  if (!isOrigUpper) return replacement;
  const repFirst = replacement[0];
  return repFirst.toLocaleUpperCase("vi") + replacement.slice(1);
}

function selectNonOverlappingMatches<T extends TextRange>(matches: readonly T[]): T[] {
  const sorted = [...matches].sort((a, b) =>
    a.start !== b.start ? a.start - b.start : b.end - b.start - (a.end - a.start),
  );
  const kept: T[] = [];
  let lastEnd = -1;
  for (const m of sorted) {
    if (m.start < lastEnd) continue;
    kept.push(m);
    lastEnd = m.end;
  }
  return kept;
}

function cleanupAfterRemoval(text: string): string {
  return text
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([,.;:!?])/g, "$1")
    .replace(/,[ \t]*,/g, ",")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Thực hiện thay thế cục bộ (không cần gọi AI) cho các phương án:
 * - "euphemism": thay từng từ nhạy cảm bằng uyển ngữ Tầng 1 đã chọn (mọi lần xuất hiện, giữ viết hoa đầu câu).
 * - "remove": xóa đúng cụm/đoạn bị gắn cờ và dọn khoảng trắng dư thừa.
 * - "custom": thay đúng cụm/đoạn bị gắn cờ bằng cụm người dùng tự nhập.
 */
export function applyLocalSensitiveFix(
  rawText: string,
  flag: Pick<CheckFlag, "rule_id" | "evidence">,
  action: LocalSensitiveFixAction,
): LocalSensitiveFixResult {
  const nfc = rawText.normalize("NFC");

  if (action.kind === "euphemism") {
    const entries = Object.entries(action.replacements).filter(
      ([term, rep]) => term.trim().length > 0 && rep.trim().length > 0,
    );
    if (entries.length === 0) {
      return { applied: false, nextText: nfc, matchCount: 0 };
    }

    const rawMatches: Array<TextRange & { replacement: string }> = [];
    for (const [term, rep] of entries) {
      const ranges = findExcerptRanges(nfc, term, true);
      for (const r of ranges) {
        rawMatches.push({ ...r, replacement: rep.trim() });
      }
    }

    const matches = selectNonOverlappingMatches(rawMatches);
    if (matches.length === 0) {
      return { applied: false, nextText: nfc, matchCount: 0 };
    }

    let next = nfc;
    for (let i = matches.length - 1; i >= 0; i -= 1) {
      const m = matches[i];
      const original = next.slice(m.start, m.end);
      const rep = preserveLeadingCase(original, m.replacement);
      next = `${next.slice(0, m.start)}${rep}${next.slice(m.end)}`;
    }
    return { applied: true, nextText: next, matchCount: matches.length };
  }

  const { texts, wholeWord } = excerptCandidates(flag);
  if (texts.length === 0) {
    return { applied: false, nextText: nfc, matchCount: 0 };
  }

  const rawRanges: TextRange[] = [];
  for (const candidate of texts) {
    rawRanges.push(...findExcerptRanges(nfc, candidate, wholeWord));
  }
  const matches = selectNonOverlappingMatches(rawRanges);
  if (matches.length === 0) {
    return { applied: false, nextText: nfc, matchCount: 0 };
  }

  if (action.kind === "remove") {
    let next = nfc;
    for (let i = matches.length - 1; i >= 0; i -= 1) {
      const m = matches[i];
      next = `${next.slice(0, m.start)}${next.slice(m.end)}`;
    }
    return { applied: true, nextText: cleanupAfterRemoval(next), matchCount: matches.length };
  }

  const customRep = action.replacement.trim();
  if (!customRep) {
    return { applied: false, nextText: nfc, matchCount: 0 };
  }

  let next = nfc;
  for (let i = matches.length - 1; i >= 0; i -= 1) {
    const m = matches[i];
    const original = next.slice(m.start, m.end);
    const rep = wholeWord ? preserveLeadingCase(original, customRep) : customRep;
    next = `${next.slice(0, m.start)}${rep}${next.slice(m.end)}`;
  }
  return { applied: true, nextText: next, matchCount: matches.length };
}

/** Dựng yêu cầu cho AI khi người dùng chọn "Để AI tự chọn cách nói phù hợp" (hoặc sửa hàng loạt). Chỉ dùng uyển ngữ Tầng 1. */
export function buildTier1AiFixInstruction(flag: Pick<CheckFlag, "evidence" | "suggestion">): string {
  const terms = findPolicySensitiveTerms(flag.evidence);
  const pairs = formatTier1EuphemismPairs(terms);
  const base =
    pairs.length > 0
      ? `Thay từ nhạy cảm bằng uyển ngữ Tầng 1 tự nhiên, đúng ngữ pháp (${pairs.join("; ")}). Không dùng ký tự né kiểm duyệt.`
      : "Diễn đạt lại đoạn chứa từ nhạy cảm bằng uyển ngữ Tầng 1 trang trọng, đúng ngữ cảnh. Không dùng ký tự né kiểm duyệt.";
  return base.slice(0, 300).trim();
}
