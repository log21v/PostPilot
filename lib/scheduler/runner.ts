import "server-only";
import { contentHash } from "@/lib/approval/hash";
import {
  PublishGateError,
  runChannel,
  type ChannelResult,
  type PublishItemOptions,
  type PublishVariantRow,
} from "@/lib/publish/publish";
import { fetchTikTokPublishStatus, type TikTokPublishStatusResult } from "@/lib/publish/tiktok";
import { ensureValidTikTokAccessToken } from "@/lib/publish/tiktokOAuth";
import { createAdminClient } from "@/lib/supabase/server";
import type { ScheduleJob } from "@/lib/types/db";

export const MAX_JOBS_PER_RUN = 3;
export const MAX_SCHEDULE_ATTEMPTS = 3;
/** Thời gian chờ retry (phút) cho lỗi tạm thời: lần 1 -> 2 phút, lần 2 -> 5 phút. */
export const RETRY_BACKOFF_MINUTES = [2, 5] as const;

export interface RunScheduleSummary {
  processed: number;
  published: number;
  retrying: number;
  failed: number;
  needsReview: number;
}

export interface RunnerDeps {
  createDb?: typeof createAdminClient;
  runChannel?: (
    variant: PublishVariantRow,
    actorId: string,
    options?: PublishItemOptions,
  ) => Promise<ChannelResult>;
  reconcileTikTok?: (
    db: ReturnType<typeof createAdminClient>,
    workspaceId: string,
    publishId: string,
  ) => Promise<TikTokPublishStatusResult>;
  now?: () => Date;
}

const PERMANENT_ERROR_PATTERN =
  /token|oauth|permission|unauthorized|forbidden|expired|hết hạn|thiếu quyền|chưa kết nối|kết nối lại|kết nối tiktok|scope_not_authorized|sandbox|target user|unknown|không rõ|cần đối soát|cần kiểm tra|định dạng|vượt quá giới hạn|thời lượng|chỉ đăng video|chỉ nhận tối đa|trùng lặp|không tìm thấy ảnh|không tìm thấy video|chưa đính kèm|mã trang/i;

/**
 * Phân loại lỗi có nên thử lại tự động không.
 * - KHÔNG retry nếu: overridable===false (preflight/asset/token), lỗi token/quyền, lỗi 'unknown', lỗi cấu hình.
 * - CHỈ retry các lỗi tạm thời (mạng, 5xx, timeout, rate limit) khi chưa chạm ngưỡng MAX_SCHEDULE_ATTEMPTS.
 */
export function isTransientScheduleError(
  result: ChannelResult,
  publishRecordError?: string | null,
): boolean {
  if (publishRecordError === "unknown") return false;
  if (result.overridable === false) return false;
  const msg = (result.message ?? "").trim();
  if (!msg) return true;
  if (PERMANENT_ERROR_PATTERN.test(msg)) return false;
  return true;
}

export function computeNextRetryAt(attempts: number, now: Date): string {
  const idx = Math.max(0, Math.min(attempts - 1, RETRY_BACKOFF_MINUTES.length - 1));
  const minutes = RETRY_BACKOFF_MINUTES[idx];
  return new Date(now.getTime() + minutes * 60 * 1000).toISOString();
}

async function hasReviewerOrAdminRole(
  db: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  userId: string,
): Promise<boolean> {
  const { data, error } = await db
    .from("memberships")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return false;
  return data.role === "reviewer" || data.role === "admin";
}

/**
 * Xác định actor hợp lệ khi cron chạy:
 * 1) Ưu tiên người hẹn (scheduled_by, fallback created_by) nếu vẫn còn quyền reviewer/admin.
 * 2) Nếu không, tìm người duyệt hợp lệ gần nhất trong approval_events (action='approve').
 * 3) Nếu không có ai còn quyền -> trả null (job chuyển failed, không đăng).
 */
export async function resolveScheduleActor(
  db: ReturnType<typeof createAdminClient>,
  job: Pick<ScheduleJob, "workspace_id" | "variant_id" | "scheduled_by" | "created_by">,
): Promise<string | null> {
  const primaryActor = job.scheduled_by ?? job.created_by;
  if (primaryActor && (await hasReviewerOrAdminRole(db, job.workspace_id, primaryActor))) {
    return primaryActor;
  }

  const { data: approvals, error } = await db
    .from("approval_events")
    .select("actor_id")
    .eq("workspace_id", job.workspace_id)
    .eq("variant_id", job.variant_id)
    .eq("action", "approve")
    .order("created_at", { ascending: false })
    .limit(10);

  if (error || !Array.isArray(approvals)) return null;

  const checked = new Set<string>(primaryActor ? [primaryActor] : []);
  for (const row of approvals as { actor_id: string | null }[]) {
    const candidate = row.actor_id;
    if (!candidate || checked.has(candidate)) continue;
    checked.add(candidate);
    if (await hasReviewerOrAdminRole(db, job.workspace_id, candidate)) {
      return candidate;
    }
  }
  return null;
}

async function defaultReconcileTikTok(
  db: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  publishId: string,
): Promise<TikTokPublishStatusResult> {
  const { data: connection, error } = await db
    .from("channel_connections")
    .select(
      "id,page_id,ig_id,open_id,token_encrypted,token_expires_at,refresh_token_encrypted,refresh_token_expires_at,status",
    )
    .eq("workspace_id", workspaceId)
    .eq("channel", "tiktok")
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (error || !connection) {
    throw new Error("Chưa kết nối tài khoản TikTok để đối soát trạng thái video.");
  }

  const ensured = await ensureValidTikTokAccessToken(db, workspaceId, connection);
  return fetchTikTokPublishStatus(ensured.accessToken, publishId);
}

/** Đồng bộ trạng thái content_items dựa trên trạng thái các phiên bản có thể đăng. */
export async function syncContentItemStatus(
  db: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  contentItemId: string,
  nowIso: string,
): Promise<void> {
  const { data: rows, error } = await db
    .from("variants")
    .select("id,status")
    .eq("workspace_id", workspaceId)
    .eq("content_item_id", contentItemId)
    .in("channel", ["facebook", "instagram", "tiktok"]);

  if (error || !Array.isArray(rows) || rows.length === 0) return;

  const statuses = (rows as { id: string; status: string }[]).map((r) => r.status);
  let nextStatus: string | null = null;
  if (statuses.every((s) => s === "published")) {
    nextStatus = "published";
  } else if (statuses.some((s) => s === "scheduled" || s === "publishing")) {
    nextStatus = "scheduled";
  } else if (statuses.some((s) => s === "error")) {
    nextStatus = "error";
  } else if (statuses.every((s) => s === "approved")) {
    nextStatus = "approved";
  }

  if (nextStatus) {
    await db
      .from("content_items")
      .update({ status: nextStatus, updated_at: nowIso })
      .eq("id", contentItemId)
      .eq("workspace_id", workspaceId);
  }
}

async function markJobOutcome(
  db: ReturnType<typeof createAdminClient>,
  job: ScheduleJob,
  update: {
    status: "completed" | "failed" | "pending" | "needs_review";
    lastError: string | null;
    nextRetryAt?: string | null;
    variantStatus?: "published" | "error" | "scheduled";
  },
  nowIso: string,
): Promise<void> {
  await db
    .from("schedule_jobs")
    .update({
      status: update.status,
      locked_at: null,
      next_retry_at: update.nextRetryAt ?? null,
      last_error: update.lastError,
      updated_at: nowIso,
    })
    .eq("id", job.id)
    .eq("workspace_id", job.workspace_id);

  if (update.variantStatus) {
    await db
      .from("variants")
      .update({ status: update.variantStatus, updated_at: nowIso })
      .eq("id", job.variant_id)
      .eq("workspace_id", job.workspace_id);
    await syncContentItemStatus(db, job.workspace_id, job.content_item_id, nowIso);
  }
}

async function processSingleJob(
  db: ReturnType<typeof createAdminClient>,
  job: ScheduleJob,
  deps: Required<Pick<RunnerDeps, "runChannel" | "reconcileTikTok" | "now">>,
): Promise<"published" | "retrying" | "failed" | "needsReview"> {
  const now = deps.now();
  const nowIso = now.toISOString();

  // 1. Kiểm tra quyền actor khi cron chạy
  const actorId = await resolveScheduleActor(db, job);
  if (!actorId) {
    await markJobOutcome(
      db,
      job,
      {
        status: "failed",
        lastError: "Người hẹn giờ và người duyệt không còn quyền duyệt/đăng trong thương hiệu này.",
        variantStatus: "error",
      },
      nowIso,
    );
    return "failed";
  }

  // 2. Đọc variant và kiểm tra tính toàn vẹn nội dung
  const { data: variantData, error: variantError } = await db
    .from("variants")
    .select("id,workspace_id,content_item_id,channel,status,content_hash,body,asset_ids,hashtags")
    .eq("id", job.variant_id)
    .eq("workspace_id", job.workspace_id)
    .maybeSingle();

  if (variantError || !variantData) {
    await markJobOutcome(
      db,
      job,
      {
        status: "failed",
        lastError: "Không tìm thấy phiên bản nội dung cần đăng.",
      },
      nowIso,
    );
    return "failed";
  }

  const variant = variantData as PublishVariantRow;
  if (
    (variant.status !== "scheduled" && variant.status !== "approved") ||
    variant.content_hash !== contentHash(variant.body, variant.asset_ids, variant.hashtags)
  ) {
    await markJobOutcome(
      db,
      job,
      {
        status: "failed",
        lastError: "Bài đã thay đổi nội dung hoặc không còn ở trạng thái sẵn sàng đăng.",
        variantStatus: variant.status === "scheduled" ? "error" : undefined,
      },
      nowIso,
    );
    return "failed";
  }

  // 3. Kiểm tra publish_records hiện có để KHÔNG đăng lặp khi unknown hoặc TikTok đang publishing
  const { data: existingRecords } = await db
    .from("publish_records")
    .select("id,status,error,platform_post_id,publish_id,privacy_level")
    .eq("workspace_id", job.workspace_id)
    .eq("variant_id", job.variant_id)
    .order("created_at", { ascending: false })
    .limit(5);

  type ExistingRecord = {
    id: string;
    status: string;
    error: string | null;
    platform_post_id: string | null;
    publish_id?: string | null;
    privacy_level?: string | null;
  };
  const records = (existingRecords ?? []) as ExistingRecord[];

  const alreadySuccess = records.find((r) => r.status === "success" && r.platform_post_id);
  if (alreadySuccess) {
    await markJobOutcome(
      db,
      job,
      {
        status: "completed",
        lastError: null,
        variantStatus: "published",
      },
      nowIso,
    );
    return "published";
  }

  const unknownRecord = records.find((r) => r.status === "failed" && r.error === "unknown");
  if (unknownRecord) {
    await markJobOutcome(
      db,
      job,
      {
        status: "needs_review",
        lastError:
          variant.channel === "tiktok"
            ? "Không rõ TikTok đã nhận video chưa. Hãy kiểm tra trong ứng dụng TikTok trước khi thử lại."
            : "Không rõ nền tảng đã nhận bài chưa. Hãy kiểm tra trên trang trước khi thử lại.",
        variantStatus: "error",
      },
      nowIso,
    );
    return "needsReview";
  }

  const publishingRecord = records.find((r) => r.status === "publishing");
  if (publishingRecord) {
    // Với TikTok đang xử lý và đã có publish_id -> đối soát trạng thái, KHÔNG đăng lại!
    if (variant.channel === "tiktok" && publishingRecord.publish_id) {
      try {
        const statusRes = await deps.reconcileTikTok(
          db,
          job.workspace_id,
          publishingRecord.publish_id,
        );
        if (statusRes.status === "PUBLISH_COMPLETE") {
          await db
            .from("publish_records")
            .update({
              status: "success",
              platform_post_id: statusRes.publiclyAvailablePostId ?? publishingRecord.publish_id,
              error: null,
              published_at: nowIso,
            })
            .eq("id", publishingRecord.id)
            .eq("workspace_id", job.workspace_id);
          await markJobOutcome(
            db,
            job,
            {
              status: "completed",
              lastError: null,
              variantStatus: "published",
            },
            nowIso,
          );
          return "published";
        }
        if (statusRes.status === "FAILED") {
          const failMsg = statusRes.failReason
            ? `TikTok không xử lý được video (${statusRes.failReason}).`
            : "TikTok không xử lý được video.";
          await db
            .from("publish_records")
            .update({
              status: "failed",
              error: failMsg,
            })
            .eq("id", publishingRecord.id)
            .eq("workspace_id", job.workspace_id);
          await markJobOutcome(
            db,
            job,
            {
              status: "failed",
              lastError: failMsg,
              variantStatus: "error",
            },
            nowIso,
          );
          return "failed";
        }
        // Vẫn đang xử lý -> hẹn đối soát lại nếu còn lượt, KHÔNG đăng lặp
        if (job.attempts < MAX_SCHEDULE_ATTEMPTS) {
          await markJobOutcome(
            db,
            job,
            {
              status: "pending",
              lastError: "TikTok đang xử lý video, sẽ tự đối soát lại.",
              nextRetryAt: computeNextRetryAt(job.attempts, now),
              variantStatus: "scheduled",
            },
            nowIso,
          );
          return "retrying";
        }
        await markJobOutcome(
          db,
          job,
          {
            status: "needs_review",
            lastError:
              "TikTok vẫn đang xử lý video sau nhiều lần kiểm tra. Hãy kiểm tra trong ứng dụng TikTok.",
            variantStatus: "error",
          },
          nowIso,
        );
        return "needsReview";
      } catch {
        // Không gọi đăng lại khi đối soát gặp lỗi; hẹn kiểm tra lại nếu còn lượt
        if (job.attempts < MAX_SCHEDULE_ATTEMPTS) {
          await markJobOutcome(
            db,
            job,
            {
              status: "pending",
              lastError: "Tạm thời chưa đối soát được trạng thái TikTok, sẽ tự kiểm tra lại.",
              nextRetryAt: computeNextRetryAt(job.attempts, now),
              variantStatus: "scheduled",
            },
            nowIso,
          );
          return "retrying";
        }
        await markJobOutcome(
          db,
          job,
          {
            status: "needs_review",
            lastError:
              "Không đối soát được trạng thái video trên TikTok. Hãy kiểm tra trong ứng dụng TikTok trước khi đăng lại.",
            variantStatus: "error",
          },
          nowIso,
        );
        return "needsReview";
      }
    }

    // Kênh khác hoặc thiếu publish_id nhưng record đang publishing -> không đăng lặp
    await markJobOutcome(
      db,
      job,
      {
        status: "needs_review",
        lastError: "Bài đang ở trạng thái đăng dở dang. Cần kiểm tra trên kênh trước khi thử lại.",
        variantStatus: "error",
      },
      nowIso,
    );
    return "needsReview";
  }

  // 4. Gọi lại logic đăng bài sẵn có (runChannel) cho đúng kênh
  let result: ChannelResult;
  try {
    result = await deps.runChannel(variant, actorId, {
      tiktokPrivacyLevel: job.tiktok_privacy_level ?? undefined,
      scheduleJobId: job.id,
    });
  } catch (err) {
    if (err instanceof PublishGateError) {
      await markJobOutcome(
        db,
        job,
        {
          status: "failed",
          lastError: err.message,
          variantStatus: "error",
        },
        nowIso,
      );
      return "failed";
    }
    const msg =
      err instanceof Error && err.message
        ? err.message
        : "Không đăng được bài do lỗi tạm thời.";
    if (job.attempts < MAX_SCHEDULE_ATTEMPTS) {
      await markJobOutcome(
        db,
        job,
        {
          status: "pending",
          lastError: msg,
          nextRetryAt: computeNextRetryAt(job.attempts, now),
          variantStatus: "scheduled",
        },
        nowIso,
      );
      return "retrying";
    }
    await markJobOutcome(
      db,
      job,
      {
        status: "failed",
        lastError: msg,
        variantStatus: "error",
      },
      nowIso,
    );
    return "failed";
  }

  // 5. Xử lý kết quả trả về từ runChannel
  if (result.status === "success") {
    await markJobOutcome(
      db,
      job,
      {
        status: "completed",
        lastError: null,
        variantStatus: "published",
      },
      nowIso,
    );
    return "published";
  }

  if (result.status === "busy") {
    if (variant.channel === "tiktok" && result.publishId && job.attempts < MAX_SCHEDULE_ATTEMPTS) {
      await markJobOutcome(
        db,
        job,
        {
          status: "pending",
          lastError: result.message ?? "TikTok đang xử lý video, sẽ tự đối soát lại.",
          nextRetryAt: computeNextRetryAt(job.attempts, now),
          variantStatus: "scheduled",
        },
        nowIso,
      );
      return "retrying";
    }
    await markJobOutcome(
      db,
      job,
      {
        status: "needs_review",
        lastError:
          result.message ??
          "Bài đang được xử lý trên nền tảng. Hãy kiểm tra trước khi thử lại.",
        variantStatus: "error",
      },
      nowIso,
    );
    return "needsReview";
  }

  // Kiểm tra xem publish_records có bị đánh dấu 'unknown' không
  const { data: latestRecord } = await db
    .from("publish_records")
    .select("status,error")
    .eq("workspace_id", job.workspace_id)
    .eq("variant_id", job.variant_id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const latestError =
    latestRecord && typeof (latestRecord as { error?: unknown }).error === "string"
      ? (latestRecord as { error: string }).error
      : null;

  if (latestError === "unknown") {
    await markJobOutcome(
      db,
      job,
      {
        status: "needs_review",
        lastError:
          result.message ??
          "Không rõ nền tảng đã nhận bài chưa. Cần kiểm tra trực tiếp trước khi thử lại.",
        variantStatus: "error",
      },
      nowIso,
    );
    return "needsReview";
  }

  const canRetry =
    job.attempts < MAX_SCHEDULE_ATTEMPTS && isTransientScheduleError(result, latestError);

  if (canRetry) {
    await markJobOutcome(
      db,
      job,
      {
        status: "pending",
        lastError: result.message ?? "Lỗi tạm thời khi đăng bài, sẽ tự thử lại.",
        nextRetryAt: computeNextRetryAt(job.attempts, now),
        variantStatus: "scheduled",
      },
      nowIso,
    );
    return "retrying";
  }

  await markJobOutcome(
    db,
    job,
    {
      status: "failed",
      lastError: result.message ?? "Không đăng được bài lên kênh.",
      variantStatus: "error",
    },
    nowIso,
  );
  return "failed";
}

/**
 * Quét và thực thi tối đa `limit` (mặc định 3) job đến hạn.
 * Dùng RPC `claim_due_schedule_jobs` (FOR UPDATE SKIP LOCKED) để hai runner song song không nhặt trùng.
 */
export async function runDueScheduleJobs(options?: {
  limit?: number;
  deps?: RunnerDeps;
}): Promise<RunScheduleSummary> {
  const limit = Math.max(1, Math.min(options?.limit ?? MAX_JOBS_PER_RUN, MAX_JOBS_PER_RUN));
  const createDb = options?.deps?.createDb ?? createAdminClient;
  const db = createDb();
  const resolvedDeps: Required<Pick<RunnerDeps, "runChannel" | "reconcileTikTok" | "now">> = {
    runChannel: options?.deps?.runChannel ?? runChannel,
    reconcileTikTok: options?.deps?.reconcileTikTok ?? defaultReconcileTikTok,
    now: options?.deps?.now ?? (() => new Date()),
  };

  const { data, error } = await db.rpc("claim_due_schedule_jobs", { p_limit: limit });
  if (error) {
    throw new Error("Không nhặt được danh sách lịch đăng đến hạn.");
  }

  const jobs = (Array.isArray(data) ? data : []) as ScheduleJob[];
  const summary: RunScheduleSummary = {
    processed: jobs.length,
    published: 0,
    retrying: 0,
    failed: 0,
    needsReview: 0,
  };

  for (const job of jobs) {
    const outcome = await processSingleJob(db, job, resolvedDeps);
    if (outcome === "published") summary.published += 1;
    else if (outcome === "retrying") summary.retrying += 1;
    else if (outcome === "needsReview") summary.needsReview += 1;
    else summary.failed += 1;
  }

  return summary;
}
