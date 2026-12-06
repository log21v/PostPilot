// Người giữ: Thùy (C12). Tách câu, định vị cờ theo câu và gộp cảnh báo cùng câu thành 1 thẻ (dùng chung server + client).
import { formatTier1EuphemismPairs, lookupTier1Euphemism } from "@/lib/policy";
import {
  SENSITIVE_SELF_RESPONSIBILITY_RULE_IDS,
  findPolicySensitiveTerms,
} from "./circumvention";
import { isHardPlatformSpecFlag, isHardPlatformSpecRuleId } from "./platform";
import { normalizeForMatch } from "./text";
import type { CheckFlag, CheckSeverity, MergedFlagSource } from "./types";

export interface TextSentence {
  index: number;
  /** Nội dung câu đã cắt khoảng trắng hai đầu (và bỏ dấu gạch đầu dòng ở đầu dòng nếu có). */
  text: string;
  /** Vị trí bắt đầu của `text` trong chuỗi đã chuẩn hóa NFC. */
  start: number;
  /** Vị trí kết thúc (exclusive) của `text` trong chuỗi đã chuẩn hóa NFC. */
  end: number;
}

const BULLET_PREFIX_RE = /^\s*(?:[-•*–—]\s+)/;
const SENTENCE_SPLIT_RE = /(?<=[.!?…])["'”’)\]]*\s+/gu;
const QUOTED_EVIDENCE_LIST_RE = /^\s*"[^"]+"(\s*,\s*"[^"]+")*\s*$/;
const WORD_CHAR_RE = /[\p{L}\p{M}\p{N}]/u;

/** Các mã luật mang tính toàn bài / quy cách ngoài văn bản: không gộp vào một câu cụ thể. */
const NON_SENTENCE_RULE_IDS = new Set<string>([
  "IG_CAPTION_LENGTH",
  "IG_HASHTAG_COUNT",
  "IG_HASHTAG_MIN",
  "FB_HASHTAG_COUNT",
  "IG_MENTION_COUNT",
  "VOICE_LENGTH",
  "BRAND_SOURCE_DATE",
  "SOURCE_DATE_MISSING",
  "LAYOUT_LONG_PARAGRAPH",
  "EMAIL_UNSUBSCRIBE_MISSING",
  "EMAIL_ADDRESS_MISSING",
]);

function isNonSentenceFlag(flag: Pick<CheckFlag, "rule_id">): boolean {
  if (NON_SENTENCE_RULE_IDS.has(flag.rule_id)) return true;
  if (
    flag.rule_id.startsWith("IMG-") ||
    flag.rule_id.startsWith("VAR_") ||
    flag.rule_id.startsWith("RAG_")
  ) {
    return true;
  }
  return false;
}

/**
 * Tách văn bản (đã chuẩn hóa NFC) thành danh sách câu theo dấu `.`, `!`, `?`, `…`, xuống dòng và gạch đầu dòng.
 * Giữ chính xác chỉ số `[start, end]` trên chuỗi NFC để thay thế cục bộ không lệch vị trí.
 */
export function splitSentences(rawText: string): { text: string; sentences: TextSentence[] } {
  const nfc = rawText.normalize("NFC");
  if (!nfc.trim()) return { text: nfc, sentences: [] };

  const sentences: TextSentence[] = [];
  let lineStart = 0;

  while (lineStart <= nfc.length) {
    const nlIdx = nfc.indexOf("\n", lineStart);
    const lineEnd = nlIdx === -1 ? nfc.length : nlIdx;
    const rawLine = nfc.slice(lineStart, lineEnd);

    // Bỏ gạch đầu dòng (vd "- ", "• ", "* ") khỏi phạm vi câu để khi AI thay thế vẫn giữ nguyên gạch đầu dòng.
    const bulletMatch = rawLine.match(BULLET_PREFIX_RE);
    const contentOffset = bulletMatch ? bulletMatch[0].length : 0;
    const content = rawLine.slice(contentOffset);
    const contentBase = lineStart + contentOffset;

    if (content.trim().length > 0) {
      // Tìm các điểm cắt câu trong dòng.
      const cutPoints: number[] = [0];
      SENTENCE_SPLIT_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = SENTENCE_SPLIT_RE.exec(content)) !== null) {
        const splitAt = m.index + m[0].length;
        // Không cắt giữa số thập phân hoặc tên viết tắt kiểu "1. 2" nếu không phải hết câu thực sự.
        if (splitAt > 0 && splitAt < content.length) {
          cutPoints.push(splitAt);
        }
      }
      cutPoints.push(content.length);

      for (let i = 0; i < cutPoints.length - 1; i += 1) {
        const segStart = cutPoints[i];
        const segEnd = cutPoints[i + 1];
        const slice = content.slice(segStart, segEnd);
        const leadWs = slice.length - slice.trimStart().length;
        const trailWs = slice.length - slice.trimEnd().length;
        const absStart = contentBase + segStart + leadWs;
        const absEnd = contentBase + segEnd - trailWs;
        if (absEnd > absStart) {
          sentences.push({
            index: sentences.length,
            text: nfc.slice(absStart, absEnd),
            start: absStart,
            end: absEnd,
          });
        }
      }
    }

    if (nlIdx === -1) break;
    lineStart = nlIdx + 1;
  }

  return { text: nfc, sentences };
}

function normalizeSpaceLower(s: string): string {
  return s.normalize("NFC").replace(/\s+/g, " ").trim().toLocaleLowerCase("vi");
}

function containsWholeWord(haystackNorm: string, needleNorm: string): boolean {
  if (!needleNorm) return false;
  const checkStart = WORD_CHAR_RE.test(needleNorm[0]);
  const checkEnd = WORD_CHAR_RE.test(needleNorm[needleNorm.length - 1]);
  let from = 0;
  while (from <= haystackNorm.length - needleNorm.length) {
    const pos = haystackNorm.indexOf(needleNorm, from);
    if (pos === -1) return false;
    const prev = pos > 0 ? haystackNorm[pos - 1] : "";
    const next = pos + needleNorm.length < haystackNorm.length ? haystackNorm[pos + needleNorm.length] : "";
    const startOk = !checkStart || !prev || !WORD_CHAR_RE.test(prev);
    const endOk = !checkEnd || !next || !WORD_CHAR_RE.test(next);
    if (startOk && endOk) return true;
    from = pos + 1;
  }
  return false;
}

function stripOuterQuotesAndEllipsis(raw: string): string {
  let cleaned = raw.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").trim();
  cleaned = cleaned.replace(/^(?:\.{3}|…)+|(?:\.{3}|…)+$/g, "").trim();
  return cleaned;
}

function sentenceMatchesPartsInOrder(sentenceNorm: string, parts: readonly string[]): boolean {
  let cursor = 0;
  for (const part of parts) {
    const pos = sentenceNorm.indexOf(part, cursor);
    if (pos === -1) return false;
    cursor = pos + part.length;
  }
  return true;
}

/**
 * Định vị câu chứa `flag.evidence` trong danh sách câu đã tách.
 * - Chuẩn hóa dấu (NFC), khoảng trắng, không phân biệt hoa thường.
 * - Chịu được dấu `"..."` / `…` ở đầu, cuối hoặc giữa đoạn trích AI.
 * - Trả về `null` nếu không định vị được hoặc là cờ toàn bài/quy cách ảnh/hashtag.
 */
export function findSentenceIndexForFlag(
  sentences: readonly TextSentence[],
  flag: Pick<CheckFlag, "rule_id" | "evidence">,
): number | null {
  if (sentences.length === 0 || isNonSentenceFlag(flag)) return null;
  const raw = (flag.evidence ?? "").trim();
  if (!raw) return null;

  const normSentences = sentences.map((s) => normalizeSpaceLower(s.text));

  // 1) Danh sách từ trong ngoặc kép: "tự tử", "tự sát"
  if (QUOTED_EVIDENCE_LIST_RE.test(raw)) {
    const tokens = [...raw.matchAll(/"([^"]+)"/g)]
      .map((m) => normalizeSpaceLower(m[1]))
      .filter(Boolean);
    if (tokens.length === 0) return null;

    // Ưu tiên câu chứa TẤT CẢ các token của cờ.
    const allInOne = normSentences.findIndex((s) => tokens.every((tok) => containsWholeWord(s, tok)));
    if (allInOne !== -1) return allInOne;

    // Nếu token nằm rải rác nhiều câu (cờ cũ chưa tách câu), trả câu đầu tiên chứa token.
    const anyIdx = normSentences.findIndex((s) => tokens.some((tok) => containsWholeWord(s, tok)));
    return anyIdx === -1 ? null : anyIdx;
  }

  // 2) Danh sách số không có trong nguồn: "15, 88%"
  if (flag.rule_id === "NUMBER_NOT_IN_SOURCES") {
    const nums = raw
      .split(/,\s*/)
      .map((t) => normalizeSpaceLower(t))
      .filter(Boolean);
    if (nums.length === 0) return null;
    const allInOne = normSentences.findIndex((s) => nums.every((n) => containsWholeWord(s, n)));
    if (allInOne !== -1) return allInOne;
    const anyIdx = normSentences.findIndex((s) => nums.some((n) => containsWholeWord(s, n)));
    return anyIdx === -1 ? null : anyIdx;
  }

  // 3) Trích dẫn nguyên văn hoặc có "..." / "…" ở giữa (evidence của AI)
  const cleaned = stripOuterQuotesAndEllipsis(raw);
  if (!cleaned) return null;

  if (/(?:\.{3}|…)/.test(cleaned)) {
    const parts = cleaned
      .split(/(?:\.{3}|…)+/)
      .map((p) => normalizeSpaceLower(p))
      .filter(Boolean);
    if (parts.length > 0) {
      const idx = normSentences.findIndex((s) => sentenceMatchesPartsInOrder(s, parts));
      if (idx !== -1) return idx;
    }
  }

  const needle = normalizeSpaceLower(cleaned);
  if (!needle) return null;

  const exactIdx = normSentences.findIndex((s) => s.includes(needle));
  if (exactIdx !== -1) return exactIdx;

  // Trường hợp AI trích kèm cả dấu câu cuối hoặc xuống dòng nhẹ: so khớp theo chứa ngược khi câu đủ dài.
  const reverseIdx = normSentences.findIndex((s) => s.length >= 8 && needle.includes(s));
  if (reverseIdx !== -1) return reverseIdx;

  return null;
}

/** Tìm câu chứa bằng chứng của một cờ trong văn bản bài nháp (trả cả chuỗi NFC và câu). */
export function locateFlagSentence(
  rawText: string,
  flag: Pick<CheckFlag, "rule_id" | "evidence">,
): { text: string; sentence: TextSentence | null } {
  const { text, sentences } = splitSentences(rawText);
  const idx = findSentenceIndexForFlag(sentences, flag);
  return { text, sentence: idx !== null ? sentences[idx] : null };
}

export const SEVERITY_RANK: Record<CheckSeverity, number> = {
  block: 3,
  review: 2,
  info: 1,
};

/** Nhóm luật cùng chủ đề (nhạy cảm / từ rủi ro cao / gợi ý uyển ngữ). */
export const SENSITIVE_RULE_GROUP = new Set<string>([
  "CNT-01",
  "CNT-08",
  "AI_SENSITIVE_TOPIC",
  "REACH_SENSITIVE_WORDING",
]);

export function sourcesOf(flag: CheckFlag): MergedFlagSource[] {
  if (flag.merged_sources && flag.merged_sources.length > 0) {
    return [...flag.merged_sources];
  }
  return [
    {
      rule_id: flag.rule_id,
      evidence: flag.evidence,
      explanation: flag.explanation,
      ...(flag.suggestion ? { suggestion: flag.suggestion } : {}),
      detected_by: flag.detected_by,
      ...(flag.policy_source ? { policy_source: flag.policy_source } : {}),
    },
  ];
}

export function dedupeSources(list: readonly MergedFlagSource[]): MergedFlagSource[] {
  const seen = new Set<string>();
  const out: MergedFlagSource[] = [];
  for (const s of list) {
    const key = `${s.rule_id}::${(s.evidence ?? "").trim()}::${(s.explanation ?? "").trim()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
}

export function collectSensitiveTermsFromFlags(flags: readonly Pick<CheckFlag, "evidence">[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (term: string) => {
    const key = term.normalize("NFC").trim().toLocaleLowerCase("vi");
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(term.normalize("NFC").trim());
  };
  for (const f of flags) {
    for (const t of findPolicySensitiveTerms(f.evidence)) add(t);
    if (QUOTED_EVIDENCE_LIST_RE.test((f.evidence ?? "").trim())) {
      for (const m of f.evidence.matchAll(/"([^"]+)"/g)) {
        if (lookupTier1Euphemism(m[1])) add(m[1]);
      }
    }
  }
  return out;
}

function dedupeSentencesText(parts: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of parts) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const norm = normalizeForMatch(trimmed);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(trimmed);
  }
  return out;
}

/** Gộp hai cờ có liên quan thành 1 thẻ duy nhất, giữ mức cao nhất, tính chặn cứng, nguồn gộp và gợi ý uyển ngữ. */
export function combineMergedFlags(a: CheckFlag, b: CheckFlag, overrideEvidence?: string): CheckFlag {
  const rankA = SEVERITY_RANK[a.severity];
  const rankB = SEVERITY_RANK[b.severity];
  const severity: CheckSeverity = rankA >= rankB ? a.severity : b.severity;

  const mergedSources = dedupeSources([...sourcesOf(a), ...sourcesOf(b)]);
  const hardFlag = isHardPlatformSpecFlag(a) ? a : isHardPlatformSpecFlag(b) ? b : null;
  const isHard = hardFlag !== null || mergedSources.some((s) => isHardPlatformSpecRuleId(s.rule_id));

  // Nếu có cờ quy cách API cứng (D53) hoặc cờ không cho bỏ qua (vd CNT-SELF-HARM / AI_SELF_HARM), giữ làm cờ chính.
  // Ngược lại ưu tiên cờ có mức nghiêm trọng cao hơn, rồi mới đến giải thích từ AI.
  const nonOverridableFlag = !a.overridable ? a : !b.overridable ? b : null;
  const aiFlag = a.detected_by === "gemini" ? a : b.detected_by === "gemini" ? b : null;
  const primary =
    hardFlag ??
    nonOverridableFlag ??
    (rankA !== rankB
      ? rankA > rankB
        ? a
        : b
      : aiFlag ?? a);
  const secondary = primary === a ? b : a;

  const allSensitiveGroup =
    !isHard &&
    mergedSources.every((s) => SENSITIVE_RULE_GROUP.has(s.rule_id)) &&
    mergedSources.some((s) => s.rule_id === "CNT-01" || s.rule_id === "REACH_SENSITIVE_WORDING");

  const evidence =
    overrideEvidence?.trim() ||
    (aiFlag && aiFlag.evidence.trim()
      ? aiFlag.evidence
      : primary.evidence.trim() || secondary.evidence);

  const sensitiveTerms = collectSensitiveTermsFromFlags([
    ...(overrideEvidence ? [{ evidence: overrideEvidence }] : []),
    a,
    b,
    ...mergedSources,
  ]);
  const tier1Pairs = formatTier1EuphemismPairs(sensitiveTerms);

  if (allSensitiveGroup) {
    const aiExp = aiFlag?.explanation.trim() ?? "";
    const mergedExplanation = aiExp
      ? aiExp.toLocaleLowerCase("vi").includes("uyển ngữ")
        ? aiExp
        : `${aiExp.replace(/[.!?]+$/, "")}. Nên thay bằng cách nói trang trọng hơn (uyển ngữ), giữ nguyên nghĩa.`
      : "Bài có từ ngữ nhạy cảm, kể cả khi đúng ngữ cảnh. Nên thay bằng cách nói trang trọng hơn (uyển ngữ), giữ nguyên nghĩa.";
    const mergedSuggestion =
      tier1Pairs.length > 0
        ? `Viết uyển ngữ Tầng 1: ${tier1Pairs.join("; ")}.`
        : aiFlag?.suggestion.trim() || primary.suggestion.trim() || secondary.suggestion;
    const policySource = primary.policy_source ?? secondary.policy_source;

    return {
      ...primary,
      rule_id: "CNT-01",
      category: "content",
      severity,
      evidence,
      explanation: mergedExplanation,
      suggestion: mergedSuggestion,
      overridable: a.overridable && b.overridable,
      has_sensitive_terms: true,
      ...(policySource ? { policy_source: policySource } : {}),
      merged_sources: mergedSources,
    };
  }

  const hasSensitive = Boolean(
    a.has_sensitive_terms ||
      b.has_sensitive_terms ||
      sensitiveTerms.length > 0 ||
      mergedSources.some((s) => SENSITIVE_SELF_RESPONSIBILITY_RULE_IDS.has(s.rule_id)),
  );

  // Ghép giải thích gọn (không lặp).
  const explanationParts = dedupeSentencesText([
    primary.explanation,
    secondary.explanation,
  ]);
  const explanation =
    overrideEvidence && explanationParts.length > 1
      ? explanationParts.map((p) => p.replace(/[.!?]+$/, "")).join(". ") + "."
      : aiFlag && aiFlag.explanation.trim()
        ? aiFlag.explanation
        : primary.explanation.trim() || secondary.explanation;

  // Ghép gợi ý chung, ưu tiên uyển ngữ Tầng 1 nếu có từ nhạy cảm.
  const suggestionParts = dedupeSentencesText([primary.suggestion, secondary.suggestion]);
  let suggestion =
    overrideEvidence && suggestionParts.length > 1
      ? suggestionParts.map((p) => p.replace(/[.!?]+$/, "")).join(". ") + "."
      : aiFlag && aiFlag.suggestion.trim()
        ? aiFlag.suggestion
        : primary.suggestion.trim() || secondary.suggestion;

  if (tier1Pairs.length > 0 && !suggestion.toLocaleLowerCase("vi").includes("uyển ngữ")) {
    const tier1Note = `Ưu tiên uyển ngữ Tầng 1: ${tier1Pairs.join("; ")}.`;
    suggestion = suggestion ? `${suggestion.replace(/[.!?]+$/, "")}. ${tier1Note}` : tier1Note;
  }

  const policySource = primary.policy_source ?? secondary.policy_source;

  return {
    ...primary,
    severity: isHard ? "block" : severity,
    evidence,
    explanation,
    suggestion,
    overridable: isHard ? false : a.overridable && b.overridable,
    ...(hasSensitive ? { has_sensitive_terms: true } : {}),
    ...(policySource ? { policy_source: policySource } : {}),
    merged_sources: mergedSources,
  };
}

/**
 * Gom các cảnh báo rơi vào CÙNG MỘT CÂU thành 1 thẻ duy nhất (qua `combineMergedFlags` + `merged_sources`).
 * - Giữ nguyên thứ tự xuất hiện đầu tiên.
 * - Cờ không định vị được câu (quy cách ảnh, số hashtag, độ dài...) giữ nguyên.
 * - Thẻ chỉ có 1 cờ trong câu giữ nguyên không đổi.
 */
export function groupFlagsBySentence(text: string, flags: readonly CheckFlag[]): CheckFlag[] {
  if (flags.length <= 1 || !text.trim()) return [...flags];

  const { sentences } = splitSentences(text);
  if (sentences.length === 0) return [...flags];

  const entries: Array<
    | { kind: "sentence"; sentenceIdx: number; flags: CheckFlag[] }
    | { kind: "standalone"; flag: CheckFlag }
  > = [];
  const sentenceEntryByIdx = new Map<number, { kind: "sentence"; sentenceIdx: number; flags: CheckFlag[] }>();

  for (const flag of flags) {
    const sentenceIdx = findSentenceIndexForFlag(sentences, flag);
    if (sentenceIdx === null) {
      entries.push({ kind: "standalone", flag });
      continue;
    }
    const existing = sentenceEntryByIdx.get(sentenceIdx);
    if (existing) {
      existing.flags.push(flag);
    } else {
      const created = { kind: "sentence" as const, sentenceIdx, flags: [flag] };
      sentenceEntryByIdx.set(sentenceIdx, created);
      entries.push(created);
    }
  }

  const out: CheckFlag[] = [];
  for (const entry of entries) {
    if (entry.kind === "standalone") {
      out.push(entry.flag);
      continue;
    }
    if (entry.flags.length === 1) {
      out.push(entry.flags[0]);
      continue;
    }
    const sentenceText = sentences[entry.sentenceIdx].text;
    let combined = entry.flags[0];
    for (let i = 1; i < entry.flags.length; i += 1) {
      combined = combineMergedFlags(combined, entry.flags[i], sentenceText);
    }
    // Đảm bảo evidence luôn là câu chứa nhóm cờ.
    out.push({ ...combined, evidence: sentenceText });
  }

  return out;
}
