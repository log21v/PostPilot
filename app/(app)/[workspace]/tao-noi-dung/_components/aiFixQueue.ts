// Logic thuần cho hàng đợi tác vụ AI sửa bài theo cảnh báo phía client.
// Đảm bảo chạy nền tuần tự đúng thứ tự bấm, không chạy 2 lời gọi AI cùng lúc trên 1 bản,
// mỗi tác vụ áp lên văn bản đã cập nhật bởi tác vụ trước, và gom kết quả thành 1 diff inline.
import type { CheckFlag } from "@/lib/checks/types";
import type { AiEditFlagIssue } from "@/lib/pipeline/aiEditDraft";
import type { VariantDraft } from "@/lib/pipeline/generateVariants";
import type { AiEditDraftActionResult } from "../actions";
import { formatDraftForEditing, parseEditedDraftContent } from "./draftEditLogic";
import {
  buildFlagFixInstruction,
  flagKeyOf,
  locateSingleFlagRange,
  replaceTextRange,
} from "./flagActionsLogic";
import { hasMeaningfulTextChange } from "./inlineDiffLogic";
import { buildTier1AiFixInstruction, shouldShowSensitiveFixChoice } from "./sensitiveFixLogic";

export type AiFixJobStatus = "pending" | "running" | "done" | "error";

export type LocalFixTransform = (rawText: string) => { applied: boolean; nextText: string };

export interface AiFixJob {
  id: string;
  kind: "single" | "batch" | "local";
  flags: readonly CheckFlag[];
  flagKeys: readonly string[];
  status: AiFixJobStatus;
  error?: string;
  /** true khi bằng chứng của thẻ không còn trong bản hiện tại lúc tác vụ chạy (đã được xử lý ở lần sửa trước). */
  alreadyResolved?: boolean;
  /** Ghi đè yêu cầu gửi AI cho tác vụ đơn (vd: chọn "Để AI tự chọn cách nói phù hợp" với uyển ngữ Tầng 1). */
  customInstruction?: string;
  /** Hàm thay thế cục bộ (không gọi AI) cho tác vụ `kind: "local"`. */
  localTransform?: LocalFixTransform;
}

export interface AiFixQueueState {
  /** Văn bản đầy đủ (formatDraftForEditing) trước khi hàng đợi bắt đầu — mốc so sánh diff. */
  baseRawText: string | null;
  /** Văn bản đầy đủ mới nhất sau tác vụ hoàn thành gần nhất — đầu vào cho tác vụ kế tiếp. */
  latestRawText: string | null;
  jobs: readonly AiFixJob[];
  nextId: number;
  /** Tăng mỗi khi hủy/xóa hàng đợi để bỏ qua kết quả AI trả về muộn. */
  generation: number;
}

export type FlagQueueStatus =
  | { kind: "pending"; position: number; label: string }
  | { kind: "running"; label: string }
  | { kind: "done"; label: string }
  | { kind: "error"; error: string; label: string };

export interface FixQueueProgress {
  active: boolean;
  current: number;
  total: number;
  pendingCount: number;
  runningCount: number;
  doneCount: number;
  errorCount: number;
  bannerText: string | null;
}

export function createEmptyFixQueue(generation = 0): AiFixQueueState {
  return {
    baseRawText: null,
    latestRawText: null,
    jobs: [],
    nextId: 1,
    generation,
  };
}

function isFlagActiveOrDone(jobs: readonly AiFixJob[], key: string): boolean {
  return jobs.some(
    (j) => (j.status === "pending" || j.status === "running" || j.status === "done") && j.flagKeys.includes(key),
  );
}

/**
 * Thêm 1 cảnh báo vào cuối hàng đợi (không nhân đôi nếu đang chờ/đang chạy/đã sửa; cho phép thử lại nếu trước đó lỗi).
 * Nếu câu chứa thẻ này trùng câu với một tác vụ `single` đang `pending`, gộp vào tác vụ đó thay vì tạo tác vụ mới.
 */
export function enqueueSingleFlagFix(
  state: AiFixQueueState,
  flag: CheckFlag,
  currentDraftRawText: string,
  customInstruction?: string,
): AiFixQueueState {
  const key = flagKeyOf(flag);
  if (isFlagActiveOrDone(state.jobs, key)) return state;

  // Gỡ tác vụ lỗi cũ cùng cờ (nếu có) trước khi xếp hàng thử lại.
  const cleanedJobs = state.jobs
    .map((j) => {
      if (j.status !== "error" || !j.flagKeys.includes(key)) return j;
      const nextFlags = j.flags.filter((f) => flagKeyOf(f) !== key);
      if (nextFlags.length === 0) return null;
      return { ...j, flags: nextFlags, flagKeys: nextFlags.map(flagKeyOf) };
    })
    .filter((j): j is AiFixJob => j !== null);

  const workingRaw = state.latestRawText ?? currentDraftRawText;
  const workingText = parseEditedDraftContent(workingRaw).text || workingRaw.trim();
  const incomingRange = locateSingleFlagRange(workingText, flag).range;

  if (incomingRange) {
    const mergeIdx = cleanedJobs.findIndex((j) => {
      if (j.status !== "pending" || j.kind !== "single" || j.flags.length === 0) return false;
      const existingRange = locateSingleFlagRange(workingText, j.flags[0]).range;
      return (
        existingRange !== null &&
        existingRange.start === incomingRange.start &&
        existingRange.end === incomingRange.end
      );
    });

    if (mergeIdx >= 0) {
      const target = cleanedJobs[mergeIdx];
      const mergedInstruction = [target.customInstruction, customInstruction]
        .filter((s): s is string => Boolean(s && s.trim()))
        .join(" — ")
        .slice(0, 300)
        .trim();
      const updatedJob: AiFixJob = {
        ...target,
        flags: [...target.flags, flag],
        flagKeys: [...target.flagKeys, key],
        ...(mergedInstruction ? { customInstruction: mergedInstruction } : {}),
      };
      const nextJobs = cleanedJobs.map((j, i) => (i === mergeIdx ? updatedJob : j));
      return {
        baseRawText: state.baseRawText ?? currentDraftRawText,
        latestRawText: state.latestRawText ?? currentDraftRawText,
        jobs: nextJobs,
        nextId: state.nextId,
        generation: state.generation,
      };
    }
  }

  const job: AiFixJob = {
    id: `fix-${state.nextId}`,
    kind: "single",
    flags: [flag],
    flagKeys: [key],
    status: "pending",
    ...(customInstruction ? { customInstruction } : {}),
  };

  return {
    baseRawText: state.baseRawText ?? currentDraftRawText,
    latestRawText: state.latestRawText ?? currentDraftRawText,
    jobs: [...cleanedJobs, job],
    nextId: state.nextId + 1,
    generation: state.generation,
  };
}

/**
 * Thêm 1 tác vụ sửa cục bộ (không cần gọi AI) vào cuối hàng đợi, giữ đúng thứ tự bấm
 * và đưa kết quả vào chung so sánh inline (InlineDiffCaptionBox).
 */
export function enqueueLocalFlagFix(
  state: AiFixQueueState,
  flag: CheckFlag,
  currentDraftRawText: string,
  localTransform: LocalFixTransform,
): AiFixQueueState {
  const key = flagKeyOf(flag);
  if (isFlagActiveOrDone(state.jobs, key)) return state;

  const cleanedJobs = state.jobs
    .map((j) => {
      if (j.status !== "error" || !j.flagKeys.includes(key)) return j;
      const nextFlags = j.flags.filter((f) => flagKeyOf(f) !== key);
      if (nextFlags.length === 0) return null;
      return { ...j, flags: nextFlags, flagKeys: nextFlags.map(flagKeyOf) };
    })
    .filter((j): j is AiFixJob => j !== null);

  const job: AiFixJob = {
    id: `fix-${state.nextId}`,
    kind: "local",
    flags: [flag],
    flagKeys: [key],
    status: "pending",
    localTransform,
  };

  return {
    baseRawText: state.baseRawText ?? currentDraftRawText,
    latestRawText: state.latestRawText ?? currentDraftRawText,
    jobs: [...cleanedJobs, job],
    nextId: state.nextId + 1,
    generation: state.generation,
  };
}

/**
 * Thêm MỘT tác vụ gộp chứa toàn bộ cảnh báo chưa xử lý (không gồm đã bỏ qua / đã xếp hàng / đã sửa).
 * Tác vụ gộp gửi một lời gọi `aiEditDraft` duy nhất.
 */
export function enqueueBatchFlagFix(
  state: AiFixQueueState,
  flags: readonly CheckFlag[],
  currentDraftRawText: string,
): AiFixQueueState {
  const seen = new Set<string>();
  const remaining: CheckFlag[] = [];
  for (const f of flags) {
    const key = flagKeyOf(f);
    if (seen.has(key) || isFlagActiveOrDone(state.jobs, key)) continue;
    seen.add(key);
    remaining.push(f);
  }
  if (remaining.length === 0) return state;

  const remainingKeys = new Set(remaining.map(flagKeyOf));
  const cleanedJobs = state.jobs
    .map((j) => {
      if (j.status !== "error") return j;
      const kept = j.flags.filter((f) => !remainingKeys.has(flagKeyOf(f)));
      if (kept.length === 0) return null;
      return { ...j, flags: kept, flagKeys: kept.map(flagKeyOf) };
    })
    .filter((j): j is AiFixJob => j !== null);

  const job: AiFixJob = {
    id: `fix-${state.nextId}`,
    kind: "batch",
    flags: remaining,
    flagKeys: remaining.map(flagKeyOf),
    status: "pending",
  };

  return {
    baseRawText: state.baseRawText ?? currentDraftRawText,
    latestRawText: state.latestRawText ?? currentDraftRawText,
    jobs: [...cleanedJobs, job],
    nextId: state.nextId + 1,
    generation: state.generation,
  };
}

/**
 * Gỡ một cảnh báo khỏi các tác vụ đang chờ (hoặc đang lỗi) khi người dùng bấm ✕ bỏ qua.
 * Không làm hỏng tác vụ đang chạy hoặc đã hoàn thành.
 */
export function removeFlagFromQueue(state: AiFixQueueState, flagKey: string): AiFixQueueState {
  let changed = false;
  const nextJobs: AiFixJob[] = [];

  for (const j of state.jobs) {
    if ((j.status === "pending" || j.status === "error") && j.flagKeys.includes(flagKey)) {
      changed = true;
      const kept = j.flags.filter((f) => flagKeyOf(f) !== flagKey);
      if (kept.length > 0) {
        nextJobs.push({ ...j, flags: kept, flagKeys: kept.map(flagKeyOf) });
      }
    } else {
      nextJobs.push(j);
    }
  }

  if (!changed) return state;

  const hasPreviewDiff =
    state.baseRawText !== null &&
    state.latestRawText !== null &&
    hasMeaningfulTextChange(state.baseRawText, state.latestRawText);

  if (nextJobs.length === 0 && !hasPreviewDiff) {
    return createEmptyFixQueue(state.generation);
  }

  return {
    ...state,
    jobs: nextJobs,
  };
}

/**
 * Lấy tác vụ `pending` tiếp theo để chạy nếu chưa có tác vụ nào đang `running`.
 * Đảm bảo tuyệt đối không có 2 lời gọi AI chạy song song trên cùng một bản nháp.
 */
export function startNextPendingJob(state: AiFixQueueState): {
  state: AiFixQueueState;
  job: AiFixJob | null;
} {
  if (state.jobs.some((j) => j.status === "running")) {
    return { state, job: null };
  }
  const idx = state.jobs.findIndex((j) => j.status === "pending");
  if (idx === -1) return { state, job: null };

  const target: AiFixJob = { ...state.jobs[idx], status: "running", error: undefined };
  const nextJobs = state.jobs.map((j, i) => (i === idx ? target : j));
  return {
    state: { ...state, jobs: nextJobs },
    job: target,
  };
}

/** Đánh dấu tác vụ đang chạy hoàn thành và cập nhật văn bản mới nhất làm đầu vào cho tác vụ kế tiếp. */
export function completeRunningJob(
  state: AiFixQueueState,
  jobId: string,
  nextRawText: string,
  options?: { alreadyResolved?: boolean },
): AiFixQueueState {
  const exists = state.jobs.some((j) => j.id === jobId);
  if (!exists) return state;
  return {
    ...state,
    latestRawText: nextRawText,
    jobs: state.jobs.map((j) =>
      j.id === jobId
        ? {
            ...j,
            status: "done",
            error: undefined,
            ...(options?.alreadyResolved ? { alreadyResolved: true } : {}),
          }
        : j,
    ),
  };
}

/** Đánh dấu tác vụ đang chạy thất bại (người dùng có thể bấm lại trên thẻ để thử lại). */
export function failRunningJob(
  state: AiFixQueueState,
  jobId: string,
  errorMessage: string,
): AiFixQueueState {
  const exists = state.jobs.some((j) => j.id === jobId);
  if (!exists) return state;
  return {
    ...state,
    jobs: state.jobs.map((j) =>
      j.id === jobId ? { ...j, status: "error", error: errorMessage } : j,
    ),
  };
}

/**
 * Hủy toàn bộ tác vụ đang chờ và đang chạy (tăng generation để bỏ qua phản hồi AI đến muộn).
 * Nếu trước đó đã có tác vụ hoàn thành tạo thay đổi, giữ lại diff để người dùng quyết định Dùng/Bỏ.
 */
export function cancelFixQueue(state: AiFixQueueState): AiFixQueueState {
  const nextGeneration = state.generation + 1;
  const doneJobs = state.jobs.filter((j) => j.status === "done");
  const hasPreviewDiff =
    doneJobs.length > 0 &&
    state.baseRawText !== null &&
    state.latestRawText !== null &&
    hasMeaningfulTextChange(state.baseRawText, state.latestRawText);

  if (!hasPreviewDiff) {
    return createEmptyFixQueue(nextGeneration);
  }

  return {
    ...state,
    jobs: doneJobs,
    generation: nextGeneration,
  };
}

/** Xóa sạch hàng đợi và xem trước (khi bấm Dùng, Bỏ, hoặc chuyển sang sửa tay). */
export function clearFixQueue(state: AiFixQueueState): AiFixQueueState {
  return createEmptyFixQueue(state.generation + 1);
}

/** Tra trạng thái hiển thị nhỏ trên từng thẻ cảnh báo. */
export function getFlagQueueStatus(
  state: AiFixQueueState,
  flagKey: string,
): FlagQueueStatus | null {
  let pendingPos = 0;
  let lastDoneOrError: FlagQueueStatus | null = null;

  for (const job of state.jobs) {
    if (job.status === "pending") {
      pendingPos += 1;
      if (job.flagKeys.includes(flagKey)) {
        return {
          kind: "pending",
          position: pendingPos,
          label: `Đang chờ sửa (vị trí ${pendingPos})`,
        };
      }
      continue;
    }
    if (!job.flagKeys.includes(flagKey)) continue;
    if (job.status === "running") {
      return { kind: "running", label: "AI đang sửa..." };
    }
    if (job.status === "done") {
      lastDoneOrError = {
        kind: "done",
        label: job.alreadyResolved ? "Đã xử lý ở lần sửa trước" : "Đã sửa",
      };
    } else if (job.status === "error") {
      lastDoneOrError = {
        kind: "error",
        error: job.error ?? "Chưa sửa được.",
        label: "Lỗi, thử lại",
      };
    }
  }

  return lastDoneOrError;
}

/** Tóm tắt tiến độ hàng đợi cho thanh nhỏ phía trên danh sách cảnh báo ("AI đang sửa 2/5"). */
export function getFixQueueProgress(state: AiFixQueueState): FixQueueProgress {
  let pendingCount = 0;
  let runningCount = 0;
  let doneCount = 0;
  let errorCount = 0;

  for (const job of state.jobs) {
    if (job.status === "pending") pendingCount += 1;
    else if (job.status === "running") runningCount += 1;
    else if (job.status === "done") doneCount += 1;
    else if (job.status === "error") errorCount += 1;
  }

  const total = state.jobs.length;
  const active = runningCount > 0 || pendingCount > 0;
  const current = Math.min(total, doneCount + errorCount + (runningCount > 0 ? 1 : 0));

  const bannerText = active ? `AI đang sửa ${Math.max(1, current)}/${total}` : null;

  return {
    active,
    current,
    total,
    pendingCount,
    runningCount,
    doneCount,
    errorCount,
    bannerText,
  };
}

/** Có bản xem trước diff inline để hiển thị trong khung caption hay không. */
export function hasFixQueuePreview(state: AiFixQueueState): boolean {
  return (
    state.baseRawText !== null &&
    state.latestRawText !== null &&
    hasMeaningfulTextChange(state.baseRawText, state.latestRawText)
  );
}

/** Gom tất cả cờ thuộc các tác vụ đã hoàn thành trong hàng đợi (để đánh dấu đã xử lý khi bấm Dùng). */
export function getCompletedQueueFlags(state: AiFixQueueState): CheckFlag[] {
  const seen = new Set<string>();
  const out: CheckFlag[] = [];
  for (const job of state.jobs) {
    if (job.status !== "done") continue;
    for (const flag of job.flags) {
      const key = flagKeyOf(flag);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(flag);
    }
  }
  return out;
}

/** Chuyển 1 thẻ cảnh báo (kể cả thẻ gộp có `merged_sources`) thành danh sách vấn đề gửi AI. */
export function flagToAiEditIssues(flag: CheckFlag): AiEditFlagIssue[] {
  const tier1Suggestion =
    shouldShowSensitiveFixChoice(flag) && !flag.suggestion.toLocaleLowerCase("vi").includes("uyển ngữ")
      ? [flag.suggestion.trim(), buildTier1AiFixInstruction(flag)].filter(Boolean).join(" — ")
      : flag.suggestion;

  if (flag.merged_sources && flag.merged_sources.length > 1) {
    return flag.merged_sources.map((src) => ({
      ruleId: src.rule_id,
      evidence: src.evidence,
      explanation: src.explanation,
      suggestion: src.suggestion ?? tier1Suggestion,
    }));
  }

  return [
    {
      ruleId: flag.rule_id,
      evidence: flag.evidence,
      explanation: flag.explanation,
      suggestion: tier1Suggestion,
    },
  ];
}

export interface QueueAiEditRequest {
  ref: string;
  draft: VariantDraft;
  mode: "selection" | "full";
  currentText: string;
  currentHashtags: string[];
  selection?: string;
  selectionStart?: number;
  selectionEnd?: number;
  instruction?: string;
  flagIssues?: readonly AiEditFlagIssue[];
}

export type ExecuteQueueJobResult =
  | { ok: true; nextRawText: string; alreadyResolved?: boolean; notice?: string }
  | { ok: false; error: string };

/**
 * Thực thi MỘT tác vụ trong hàng đợi trên `baseRawForJob` mới nhất.
 * - `local`: chạy transform cục bộ, không gọi AI; nếu không còn tìm thấy thì đánh dấu `alreadyResolved`.
 * - `single`: định vị lại CÂU chứa evidence tại thời điểm chạy. Nếu không còn thấy → KHÔNG gọi AI, giữ nguyên văn bản,
 *   trả `alreadyResolved: true` ("Đã xử lý ở lần sửa trước"). Nếu thấy → gọi AI ở mode `"selection"` (tuyệt đối không
 *   fall-through sang `"full"`), gửi toàn bài làm ngữ cảnh + mọi `merged_sources`, và chỉ thay đúng range câu đó.
 * - `batch`: dùng mode `"full"` duy nhất 1 lần cho "Đồng ý sửa tất cả theo đề xuất".
 */
export async function executeFixQueueJob(params: {
  job: AiFixJob;
  baseRawForJob: string;
  ref: string;
  draft: VariantDraft;
  aiEditFn?: (req: QueueAiEditRequest) => Promise<AiEditDraftActionResult>;
}): Promise<ExecuteQueueJobResult> {
  const { job, baseRawForJob, ref, draft, aiEditFn } = params;

  if (job.kind === "local" && job.localTransform) {
    const localRes = job.localTransform(baseRawForJob);
    if (!localRes.applied || !hasMeaningfulTextChange(baseRawForJob, localRes.nextText)) {
      return {
        ok: true,
        nextRawText: baseRawForJob,
        alreadyResolved: true,
        notice: "Đã xử lý ở lần sửa trước.",
      };
    }
    return { ok: true, nextRawText: localRes.nextText };
  }

  if (!aiEditFn) {
    return { ok: false, error: "Chưa có kết nối AI để sửa bài." };
  }

  const parsed = parseEditedDraftContent(baseRawForJob);
  const currentText = parsed.text || baseRawForJob.trim();
  const currentHashtags = parsed.hashtags;

  if (job.kind === "single" && job.flags.length >= 1) {
    let located: { text: string; range: { start: number; end: number } | null } = {
      text: currentText.normalize("NFC"),
      range: null,
    };
    for (const f of job.flags) {
      const candidate = locateSingleFlagRange(currentText, f);
      if (candidate.range) {
        located = candidate;
        break;
      }
    }

    // Bỏ hoàn toàn fall-through sang mode "full": không tìm thấy evidence trong bản hiện tại → đã xử lý ở lần trước.
    if (!located.range) {
      return {
        ok: true,
        nextRawText: baseRawForJob,
        alreadyResolved: true,
        notice: "Đã xử lý ở lần sửa trước.",
      };
    }

    const nfcText = located.text;
    const range = located.range;
    const oldSlice = nfcText.slice(range.start, range.end);
    const allIssues = job.flags.flatMap(flagToAiEditIssues);
    const combinedInstruction =
      job.customInstruction ??
      job.flags
        .map((f) => buildFlagFixInstruction(f))
        .filter(Boolean)
        .join(" — ")
        .slice(0, 300)
        .trim();

    const res = await aiEditFn({
      ref,
      draft,
      mode: "selection",
      currentText: nfcText,
      currentHashtags,
      selection: oldSlice,
      selectionStart: range.start,
      selectionEnd: range.end,
      instruction: combinedInstruction,
      flagIssues: allIssues,
    });
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    if (res.mode === "selection") {
      const replacedText = replaceTextRange(nfcText, range.start, range.end, res.replacement);
      const nextRaw = formatDraftForEditing({ text: replacedText, hashtags: currentHashtags });
      return {
        ok: true,
        nextRawText: nextRaw,
        ...(!hasMeaningfulTextChange(oldSlice, res.replacement)
          ? { notice: "AI giữ nguyên nội dung ở mục này, chưa có thay đổi mới." }
          : {}),
      };
    }
    return { ok: true, nextRawText: baseRawForJob };
  }

  // Tác vụ gộp ("Đồng ý sửa tất cả theo đề xuất"): 1 lời gọi aiEditDraft mode "full" duy nhất.
  const res = await aiEditFn({
    ref,
    draft,
    mode: "full",
    currentText,
    currentHashtags,
    flagIssues: job.flags.flatMap(flagToAiEditIssues),
  });
  if (!res.ok) {
    return { ok: false, error: res.error };
  }
  if (res.mode === "full") {
    const nextRaw = formatDraftForEditing({ text: res.text, hashtags: res.hashtags });
    return {
      ok: true,
      nextRawText: nextRaw,
      ...(!hasMeaningfulTextChange(baseRawForJob, nextRaw)
        ? { notice: "AI giữ nguyên nội dung, chưa có thay đổi mới." }
        : {}),
    };
  }
  return { ok: true, nextRawText: baseRawForJob };
}
