// Người giữ: Thùy (C12). Hàm thuần phát hiện chuỗi ký tự Latin vô nghĩa / gõ nhầm bàn phím (CNT-GIBBERISH).

/**
 * Các cặp 2 chữ cái gần như không xuất hiện trong tiếng Anh thông dụng và tiếng Việt không dấu.
 * - Nhóm q + phụ âm khác u (bỏ ql để tránh báo nhầm PostgreSQL/GraphQL).
 * - Nhóm j + phụ âm (tiếng Anh chỉ dùng j trước nguyên âm; tiếng Việt không có).
 * - Nhóm v/x/z/f/g/h/k/m/p/t/w + phụ âm rất hiếm (đã loại các cặp có thể xuất hiện trong từ ghép như bv/vt/vm/zh/zw).
 * - Cặp cv: hiếm trong cả tiếng Anh lẫn tiếng Việt không dấu.
 */
const RARE_BIGRAMS = new Set<string>([
  // q + phụ âm (trừ u, l)
  "qb", "qc", "qd", "qf", "qg", "qh", "qj", "qk", "qm", "qn", "qp", "qr", "qs", "qt", "qv", "qw", "qx", "qy", "qz",
  // j + phụ âm
  "jb", "jc", "jd", "jf", "jg", "jh", "jj", "jk", "jl", "jm", "jn", "jp", "jq", "jr", "js", "jt", "jv", "jw", "jx", "jz",
  // v + phụ âm hiếm
  "vb", "vc", "vf", "vg", "vh", "vj", "vk", "vp", "vq", "vw", "vx", "vz",
  // x + phụ âm hiếm
  "xb", "xd", "xf", "xg", "xj", "xk", "xm", "xn", "xq", "xr", "xv", "xw", "xz",
  // z + phụ âm hiếm
  "zb", "zc", "zd", "zf", "zg", "zj", "zk", "zm", "zn", "zp", "zq", "zr", "zt", "zv", "zx",
  // cặp hiếm khác
  "cv", "fq", "fk", "fv", "fx", "fz", "gq", "gx", "gz", "hx", "hz", "kq", "kx", "kz", "mx", "mz", "pq", "px", "pz", "tq", "tx", "wq", "wx", "wz",
]);

/** Cụm `bj` đi sau phụ âm (cho phép `object`, `subject` vì trước `bj` là nguyên âm). */
const CONSONANT_BJ_RE = /[bcdfghjklmnpqrstvwxz]bj/;

/** Chuỗi ≥ 5 phụ âm liền nhau (không tính `y` là phụ âm; dùng ngưỡng 5 để không báo nhầm subscribe/workflow/screenshot/rhythms). */
const LONG_CONSONANT_RUN_RE = /[bcdfghjklmnpqrstvwxz]{5,}/g;

/** Một số cụm 5 phụ âm hợp lệ trong tiếng Anh (ví dụ strengths, matchstick, catchphrase). */
const ALLOWED_CONSONANT_CLUSTERS = new Set<string>(["ngths", "tchst", "chphr"]);

/** Từ tiếng Anh hợp lệ dài ≥ 8 nhưng tỷ lệ nguyên âm < 0.2. */
const KNOWN_LOW_VOWEL_WORDS = new Set<string>(["strengths", "twelfths"]);

const VOWEL_RE = /[aeiouy]/g;
const URL_RE = /(?:https?:\/\/|www\.)\S+|(?<![@\w.-])(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/\S*)?/gi;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const HASHTAG_OR_MENTION_RE = /(?:^|(?<=[\s([{"'“‘]))[#@][\p{L}\p{N}_.]+/gu;
const TOKEN_SPLIT_RE = /[\s,.;:!?()[\]{}"'“”‘’/\\|—–-]+/;
const ASCII_LETTERS_ONLY_RE = /^[A-Za-z]+$/;
const UPPERCASE_ACRONYM_RE = /^[A-Z]{1,6}$/;

export interface GibberishOptions {
  /** Danh sách tên thương hiệu/nguồn cần bỏ qua (có thể truyền cả cụm tên, sẽ tách thành từng từ). */
  ignoreNames?: readonly string[];
}

function buildIgnoreSet(ignoreNames?: readonly string[]): Set<string> {
  const set = new Set<string>();
  if (!ignoreNames) return set;
  for (const name of ignoreNames) {
    for (const part of name.split(TOKEN_SPLIT_RE)) {
      const cleaned = part.trim().toLowerCase();
      if (cleaned && ASCII_LETTERS_ONLY_RE.test(cleaned)) {
        set.add(cleaned);
      }
    }
  }
  return set;
}

function hasRareBigram(lower: string): boolean {
  if (CONSONANT_BJ_RE.test(lower)) return true;
  for (let i = 0; i < lower.length - 1; i += 1) {
    if (RARE_BIGRAMS.has(lower.slice(i, i + 2))) return true;
  }
  return false;
}

function hasExcessiveConsonantRun(lower: string): boolean {
  LONG_CONSONANT_RUN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = LONG_CONSONANT_RUN_RE.exec(lower)) !== null) {
    if (!ALLOWED_CONSONANT_CLUSTERS.has(match[0])) return true;
  }
  return false;
}

function hasTooFewVowels(lower: string): boolean {
  if (lower.length < 8) return false;
  if (KNOWN_LOW_VOWEL_WORDS.has(lower)) return false;
  const vowels = lower.match(VOWEL_RE)?.length ?? 0;
  return vowels / lower.length < 0.2;
}

/** Kiểm tra 1 token đơn lẻ có phải chuỗi ký tự Latin không dấu vô nghĩa hay không. */
export function isGibberishToken(token: string, ignoreSet?: ReadonlySet<string>): boolean {
  const trimmed = token.trim();
  if (!trimmed) return false;
  if (UPPERCASE_ACRONYM_RE.test(trimmed)) return false;
  if (trimmed.length < 7) return false;
  // Bỏ qua token có số, dấu +, hoặc ký tự có dấu / không phải chữ cái Latin không dấu.
  if (!ASCII_LETTERS_ONLY_RE.test(trimmed)) return false;

  const lower = trimmed.toLowerCase();
  if (ignoreSet?.has(lower)) return false;

  return hasRareBigram(lower) || hasExcessiveConsonantRun(lower) || hasTooFewVowels(lower);
}

/**
 * Tìm các token vô nghĩa trong một đoạn văn bản (giữ thứ tự xuất hiện, khử trùng theo chữ thường).
 * Bỏ qua URL, email, #hashtag, @mention, chữ IN HOA viết tắt ≤ 6, token có số/dấu +, tiếng Việt có dấu và tên trong `ignoreNames`.
 */
export function findGibberishTokens(text: string, options: GibberishOptions = {}): string[] {
  if (!text.trim()) return [];
  const ignoreSet = buildIgnoreSet(options.ignoreNames);

  const sanitized = text
    .replace(EMAIL_RE, " ")
    .replace(URL_RE, " ")
    .replace(HASHTAG_OR_MENTION_RE, " ");

  const seen = new Set<string>();
  const hits: string[] = [];
  for (const raw of sanitized.split(TOKEN_SPLIT_RE)) {
    const token = raw.trim();
    if (!token) continue;
    if (!isGibberishToken(token, ignoreSet)) continue;
    const key = token.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push(token);
  }
  return hits;
}
