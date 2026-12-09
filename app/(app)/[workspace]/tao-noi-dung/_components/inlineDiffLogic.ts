// Logic thuần cho so sánh trước/sau inline ngay trong khung caption (không dùng thư viện ngoài).

export interface DiffSegment {
  kind: "equal" | "removed" | "added";
  text: string;
}

export type DiffItem =
  | { kind: "equal"; text: string }
  | { kind: "change"; id: string; oldText: string; newText: string };

export type HunkDecision = "accept" | "reject";

/**
 * Gom các đoạn diff liền nhau (removed + added) thành từng cụm thay đổi có mã `h1, h2...`
 * để người dùng có thể bấm ✓ đồng ý hoặc ✕ bỏ qua từng cụm riêng lẻ.
 */
export function groupDiffHunks(segments: readonly DiffSegment[]): DiffItem[] {
  const items: DiffItem[] = [];
  let seq = 0;
  let i = 0;

  while (i < segments.length) {
    const seg = segments[i];
    if (seg.kind === "equal") {
      if (seg.text) items.push({ kind: "equal", text: seg.text });
      i += 1;
      continue;
    }

    let oldText = "";
    let newText = "";
    while (i < segments.length && segments[i].kind !== "equal") {
      if (segments[i].kind === "removed") oldText += segments[i].text;
      else newText += segments[i].text;
      i += 1;
    }

    if (oldText || newText) {
      seq += 1;
      items.push({ kind: "change", id: `h${seq}`, oldText, newText });
    }
  }

  return items;
}

/**
 * Ghép văn bản cuối cùng theo quyết định của từng cụm thay đổi.
 * Mặc định cụm chưa chọn được coi là đồng ý ("accept").
 */
export function assembleDiffWithDecisions(
  items: readonly DiffItem[],
  decisions: Readonly<Record<string, HunkDecision>>,
): string {
  return items
    .map((item) => {
      if (item.kind === "equal") return item.text;
      const decision = decisions[item.id] ?? "accept";
      return decision === "reject" ? item.oldText : item.newText;
    })
    .join("");
}

/** Đếm số cụm thay đổi đang được đồng ý trên tổng số cụm. */
export function countAcceptedHunks(
  items: readonly DiffItem[],
  decisions: Readonly<Record<string, HunkDecision>>,
): { accepted: number; total: number } {
  let total = 0;
  let accepted = 0;
  for (const item of items) {
    if (item.kind !== "change") continue;
    total += 1;
    if ((decisions[item.id] ?? "accept") === "accept") accepted += 1;
  }
  return { accepted, total };
}

/** Chuẩn hóa xuống dòng và bỏ khoảng trắng thừa cuối để so sánh có thay đổi thật hay không. */
export function hasMeaningfulTextChange(oldText: string, newText: string): boolean {
  const a = oldText.replace(/\r\n?/g, "\n").trimEnd();
  const b = newText.replace(/\r\n?/g, "\n").trimEnd();
  return a !== b;
}

/**
 * Tách văn bản thành các token (từ, dấu câu, khoảng trắng/xuống dòng)
 * sao cho ghép lại giữ nguyên 100% văn bản gốc.
 */
export function tokenizeForDiff(text: string): string[] {
  if (!text) return [];
  return text.match(/[\p{L}\p{N}_]+|[^\p{L}\p{N}_\s]+|\s+/gu) ?? [];
}

function mergeSegments(raw: readonly DiffSegment[]): DiffSegment[] {
  const merged: DiffSegment[] = [];
  for (const seg of raw) {
    if (!seg.text) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.kind === seg.kind) {
      prev.text += seg.text;
    } else {
      merged.push({ kind: seg.kind, text: seg.text });
    }
  }
  return merged;
}

const HORIZONTAL_SPACE_ONLY_RE = /^[^\S\n]+$/;

/**
 * Gom các cụm thay đổi liền nhau chỉ bị ngăn bởi khoảng trắng đơn (vd: "ra mắt" -> "giới thiệu")
 * thành 1 cặp [removed][added] liền mạch thay vì xen kẽ từng từ khó đọc.
 */
function coalesceChangedHunks(segments: readonly DiffSegment[]): DiffSegment[] {
  const out: DiffSegment[] = [];
  let i = 0;

  while (i < segments.length) {
    const cur = segments[i];
    if (cur.kind === "equal") {
      out.push(cur);
      i += 1;
      continue;
    }

    let removed = "";
    let added = "";
    while (i < segments.length) {
      const seg = segments[i];
      if (seg.kind === "removed") {
        removed += seg.text;
        i += 1;
      } else if (seg.kind === "added") {
        added += seg.text;
        i += 1;
      } else if (
        HORIZONTAL_SPACE_ONLY_RE.test(seg.text) &&
        i + 1 < segments.length &&
        segments[i + 1].kind !== "equal"
      ) {
        removed += seg.text;
        added += seg.text;
        i += 1;
      } else {
        break;
      }
    }

    if (removed) out.push({ kind: "removed", text: removed });
    if (added) out.push({ kind: "added", text: added });
  }

  return mergeSegments(out);
}

/** Giới hạn số ô bảng DP để đảm bảo chạy tức thì trên trình duyệt. */
const MAX_DP_CELLS = 120_000;

function lcsDiffTokens(oldTokens: readonly string[], newTokens: readonly string[]): DiffSegment[] {
  const m = oldTokens.length;
  const n = newTokens.length;
  if (m === 0 && n === 0) return [];
  if (m === 0) return [{ kind: "added", text: newTokens.join("") }];
  if (n === 0) return [{ kind: "removed", text: oldTokens.join("") }];

  // Cắt tiền tố và hậu tố giống nhau để giảm kích thước bảng DP.
  let prefix = 0;
  const minLen = Math.min(m, n);
  while (prefix < minLen && oldTokens[prefix] === newTokens[prefix]) {
    prefix += 1;
  }

  let suffix = 0;
  while (
    suffix < minLen - prefix &&
    oldTokens[m - 1 - suffix] === newTokens[n - 1 - suffix]
  ) {
    suffix += 1;
  }

  const midOld = oldTokens.slice(prefix, m - suffix);
  const midNew = newTokens.slice(prefix, n - suffix);
  const aLen = midOld.length;
  const bLen = midNew.length;

  const out: DiffSegment[] = [];
  if (prefix > 0) {
    out.push({ kind: "equal", text: oldTokens.slice(0, prefix).join("") });
  }

  if (aLen === 0 && bLen > 0) {
    out.push({ kind: "added", text: midNew.join("") });
  } else if (bLen === 0 && aLen > 0) {
    out.push({ kind: "removed", text: midOld.join("") });
  } else if (aLen > 0 && bLen > 0) {
    if (aLen * bLen > MAX_DP_CELLS) {
      out.push({ kind: "removed", text: midOld.join("") });
      out.push({ kind: "added", text: midNew.join("") });
    } else {
      const cols = bLen + 1;
      const dp = new Uint32Array((aLen + 1) * cols);

      for (let i = aLen - 1; i >= 0; i -= 1) {
        const row = i * cols;
        const nextRow = (i + 1) * cols;
        for (let j = bLen - 1; j >= 0; j -= 1) {
          if (midOld[i] === midNew[j]) {
            dp[row + j] = dp[nextRow + j + 1] + 1;
          } else {
            const down = dp[nextRow + j];
            const right = dp[row + j + 1];
            dp[row + j] = down >= right ? down : right;
          }
        }
      }

      let i = 0;
      let j = 0;
      while (i < aLen && j < bLen) {
        if (midOld[i] === midNew[j]) {
          out.push({ kind: "equal", text: midOld[i] });
          i += 1;
          j += 1;
        } else if (dp[(i + 1) * cols + j] >= dp[i * cols + (j + 1)]) {
          out.push({ kind: "removed", text: midOld[i] });
          i += 1;
        } else {
          out.push({ kind: "added", text: midNew[j] });
          j += 1;
        }
      }
      while (i < aLen) {
        out.push({ kind: "removed", text: midOld[i] });
        i += 1;
      }
      while (j < bLen) {
        out.push({ kind: "added", text: midNew[j] });
        j += 1;
      }
    }
  }

  if (suffix > 0) {
    out.push({ kind: "equal", text: oldTokens.slice(m - suffix).join("") });
  }

  return coalesceChangedHunks(mergeSegments(out));
}

/**
 * Tính danh sách đoạn diff inline giữa bản cũ và bản mới (theo từ/dấu câu; nếu văn bản quá dài thì lùi về theo dòng).
 */
export function computeInlineDiff(oldText: string, newText: string): DiffSegment[] {
  const normalizedOld = oldText.replace(/\r\n?/g, "\n");
  const normalizedNew = newText.replace(/\r\n?/g, "\n");
  if (normalizedOld === normalizedNew) {
    return normalizedOld ? [{ kind: "equal", text: normalizedOld }] : [];
  }

  const oldTokens = tokenizeForDiff(normalizedOld);
  const newTokens = tokenizeForDiff(normalizedNew);

  if (oldTokens.length * newTokens.length <= MAX_DP_CELLS) {
    return lcsDiffTokens(oldTokens, newTokens);
  }

  // Fallback theo dòng/câu khi bài quá dài.
  const oldLines = normalizedOld.split(/(\n+)/);
  const newLines = normalizedNew.split(/(\n+)/);
  return lcsDiffTokens(oldLines, newLines);
}

/**
 * Tạo danh sách đoạn diff inline cho chế độ sửa một đoạn [start, end) trong bài:
 * giữ nguyên phần trước và sau, gạch ngang đoạn cũ, hiện đoạn mới ngay bên cạnh.
 */
export function buildSelectionDiffSegments(
  fullText: string,
  start: number,
  end: number,
  replacement: string,
): DiffSegment[] {
  const safeStart = Math.max(0, Math.min(fullText.length, Math.trunc(start)));
  const safeEnd = Math.max(safeStart, Math.min(fullText.length, Math.trunc(end)));
  const before = fullText.slice(0, safeStart);
  const oldSlice = fullText.slice(safeStart, safeEnd);
  const after = fullText.slice(safeEnd);

  return mergeSegments([
    { kind: "equal", text: before },
    { kind: "removed", text: oldSlice },
    { kind: "added", text: replacement },
    { kind: "equal", text: after },
  ]);
}
