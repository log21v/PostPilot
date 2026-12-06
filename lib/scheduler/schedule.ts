import "server-only";
import { ForbiddenError, requireMembership } from "@/lib/auth/membership";
import { checkHardCaptionLengthError } from "@/lib/checks/platform";
import { createAdminClient } from "@/lib/supabase/server";
import type { ChannelType, ScheduleJob, ScheduleJobStatus } from "@/lib/types/db";
import {
  formatVnDateTime,
  formatVnTime,
  getVnDateParts,
  getVnMonthRange,
  utcIsoToVnLocalInput,
  validateScheduleTime,
  VN_TIMEZONE,
} from "./time";

export * from "./time";

export class ScheduleError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ScheduleError";
  }
}

export interface ScheduleItemInput {
  scheduledAt: string;
  tiktokPrivacyLevel?: string;
}

export interface ScheduleItemResult {
  scheduledAt: string;
  scheduledAtLabel: string;
  vnInputValue: string;
  count: number;
  jobs: ScheduleJob[];
}

export interface ItemScheduleSummary {
  scheduledAt: string;
  scheduledAtLabel: string;
  vnInputValue: string;
  status: ScheduleJobStatus;
  tiktokPrivacyLevel: string | null;
  lastError: string | null;
  canCancelOrReschedule: boolean;
  channels: ChannelType[];
  jobs?: Array<{
    channel: string | null;
    scheduledAt: string;
    status: ScheduleJobStatus;
  }>;
}

export interface MonthlyScheduleChannelEntry {
  jobId: string;
  variantId: string;
  channel: ChannelType;
  jobStatus: ScheduleJobStatus;
  attempts: number;
  lastError: string | null;
  postId: string | null;
}

export interface MonthlyScheduleEntry {
  id: string;
  contentItemId: string;
  title: string;
  day: number;
  scheduledAt: string;
  timeLabel: string;
  scheduledAtLabel: string;
  vnInputValue: string;
  overallStatus: "scheduled" | "running" | "published" | "failed" | "needs_review";
  actorName: string;
  channels: MonthlyScheduleChannelEntry[];
  lastError: string | null;
  tiktokPrivacyLevel: string | null;
  canModify: boolean;
}

export interface MonthlyScheduleData {
  workspaceSlug: string;
  workspaceName: string;
  timezone: string;
  year: number;
  month: number;
  monthLabel: string;
  daysInMonth: number;
  firstWeekdayOffset: number;
  entries: MonthlyScheduleEntry[];
}

function mapRpcError(error: { code?: string; message?: string } | null, fallback: string): ScheduleError {
  const code = error?.code ?? "";
  const msg = typeof error?.message === "string" ? error.message.trim() : "";
  if (code === "42501" || msg === "forbidden") {
    return new ScheduleError(403, "Chỉ người duyệt hoặc quản trị mới có thể hẹn giờ đăng bài.");
  }
  if (code === "22023") {
    return new ScheduleError(400, msg || "Thời gian hẹn đăng không hợp lệ.");
  }
  if (code === "40001") {
    if (msg.toLowerCase().includes("unresolved checks")) {
      return new ScheduleError(409, "Bài còn điểm cần xem chưa được xác nhận. Hãy duyệt lại bài.");
    }
    return new ScheduleError(409, msg || "Bài chưa được duyệt hoặc đã thay đổi trạng thái. Vui lòng tải lại trang.");
  }
  return new ScheduleError(500, fallback);
}

/**
 * Tạo lịch đăng (hoặc đổi giờ nếu bài đang ở trạng thái 'scheduled').
 * Luôn kiểm quyền admin (Long 07/12: chỉ Admin duyệt, đăng, lên lịch), kiểm thời gian tương lai (>= 2 phút) và gọi RPC nguyên tử.
 */
export async function scheduleItem(
  workspaceId: string,
  itemId: string,
  actorId: string,
  input: ScheduleItemInput,
  now: Date = new Date(),
): Promise<ScheduleItemResult> {
  try {
    await requireMembership(actorId, workspaceId, ["admin"]);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      throw new ScheduleError(403, "Chỉ người duyệt hoặc quản trị mới có thể hẹn giờ đăng bài.");
    }
    throw err;
  }

  const validation = validateScheduleTime(input.scheduledAt, now);
  if (!validation.ok) {
    throw new ScheduleError(400, validation.message);
  }

  const db = createAdminClient();
  const { data: item, error: itemError } = await db
    .from("content_items")
    .select("id,status")
    .eq("id", itemId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (itemError || !item) {
    throw new ScheduleError(404, "Không tìm thấy bài viết cần hẹn giờ.");
  }
  if (item.status !== "approved" && item.status !== "scheduled") {
    throw new ScheduleError(
      409,
      item.status === "published"
        ? "Bài này đã được đăng rồi."
        : "Chỉ có thể hẹn giờ đăng cho bài đã được duyệt.",
    );
  }

  const { data: variantRows, error: variantsError } = await db
    .from("variants")
    .select("id,channel,body,hashtags")
    .eq("workspace_id", workspaceId)
    .eq("content_item_id", itemId);
  if (variantsError) {
    throw new ScheduleError(500, "Không kiểm tra được nội dung phiên bản trước khi hẹn giờ.");
  }
  const variantIds = ((variantRows ?? []) as { id: string }[]).map((v) => v.id);
  if (variantIds.length > 0) {
    const { data: publishedRows } = await db
      .from("publish_records")
      .select("id")
      .eq("workspace_id", workspaceId)
      .in("variant_id", variantIds)
      .eq("status", "success")
      .limit(1);
    if (Array.isArray(publishedRows) && publishedRows.length > 0) {
      throw new ScheduleError(409, "Bài đã được đăng, không thể hẹn giờ.");
    }
  }
  for (const variant of (variantRows ?? []) as {
    id: string;
    channel: string;
    body: string | null;
    hashtags: string[] | null;
  }[]) {
    const captionLengthErr = checkHardCaptionLengthError(
      variant.channel,
      variant.body ?? "",
      variant.hashtags ?? [],
    );
    if (captionLengthErr) {
      throw new ScheduleError(400, captionLengthErr);
    }
  }

  const rpcName = item.status === "scheduled" ? "reschedule_content_item" : "schedule_content_item";
  const { data, error } = await db.rpc(rpcName, {
    p_workspace_id: workspaceId,
    p_item_id: itemId,
    p_actor_id: actorId,
    p_scheduled_at: validation.utcIso,
    p_tiktok_privacy_level: input.tiktokPrivacyLevel?.trim() || null,
  });

  if (error) {
    throw mapRpcError(error, "Không lưu được lịch đăng. Vui lòng thử lại sau.");
  }

  const jobs = (Array.isArray(data) ? data : []) as ScheduleJob[];
  if (jobs.length === 0) {
    throw new ScheduleError(409, "Không có kênh nào đang chờ hẹn giờ để cập nhật.");
  }

  return {
    scheduledAt: validation.utcIso,
    scheduledAtLabel: validation.vnLabel,
    vnInputValue: validation.vnInputValue,
    count: jobs.length,
    jobs,
  };
}

/** Hủy lịch đăng của một bài (chỉ hủy job pending, trả bài về 'approved'). */
export async function cancelItemSchedule(
  workspaceId: string,
  itemId: string,
  actorId: string,
): Promise<{ cancelledCount: number }> {
  try {
    await requireMembership(actorId, workspaceId, ["admin"]);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      throw new ScheduleError(403, "Chỉ người duyệt hoặc quản trị mới có thể hủy lịch đăng.");
    }
    throw err;
  }

  const db = createAdminClient();
  const { data, error } = await db.rpc("cancel_schedule_item", {
    p_workspace_id: workspaceId,
    p_item_id: itemId,
    p_actor_id: actorId,
  });

  if (error) {
    throw mapRpcError(error, "Không hủy được lịch đăng. Vui lòng thử lại sau.");
  }

  return { cancelledCount: typeof data === "number" ? data : 0 };
}

/** Đọc trạng thái hẹn giờ hiện tại (nếu có) của một bài cho màn Duyệt. */
export async function getItemScheduleSummary(
  workspaceId: string,
  itemId: string,
): Promise<ItemScheduleSummary | null> {
  const db = createAdminClient();
  const { data: jobsData, error } = await db
    .from("schedule_jobs")
    .select("id,variant_id,scheduled_at,status,last_error,tiktok_privacy_level,created_at,updated_at")
    .eq("workspace_id", workspaceId)
    .eq("content_item_id", itemId)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(10);

  if (error || !jobsData || jobsData.length === 0) return null;

  type JobLite = {
    id: string;
    variant_id: string;
    scheduled_at: string;
    status: ScheduleJobStatus;
    last_error: string | null;
    tiktok_privacy_level: string | null;
  };
  const jobs = jobsData as JobLite[];
  // Ưu tiên các job còn đang chờ hoặc đang chạy; nếu không có thì lấy đợt mới nhất.
  const active = jobs.filter((j) => j.status === "pending" || j.status === "running");
  const targetJobs = active.length > 0 ? active : jobs;
  const primary = targetJobs[0];

  const variantIds = [...new Set(targetJobs.map((j) => j.variant_id))];
  const { data: variantRows } = await db
    .from("variants")
    .select("id,channel")
    .eq("workspace_id", workspaceId)
    .in("id", variantIds);

  const variantChannelRows = (variantRows ?? []) as { id: string; channel: ChannelType }[];
  const channelByVariantId = new Map<string, string>(
    variantChannelRows.map((v) => [v.id, v.channel]),
  );
  const channels = variantChannelRows
    .map((v) => v.channel)
    .filter((ch): ch is ChannelType => ch === "facebook" || ch === "instagram" || ch === "tiktok");

  const hasRunning = targetJobs.some((j) => j.status === "running");
  const hasPending = targetJobs.some((j) => j.status === "pending");
  const hasNeedsReview = targetJobs.some((j) => j.status === "needs_review");
  const hasFailed = targetJobs.some((j) => j.status === "failed");
  const allCompleted = targetJobs.every((j) => j.status === "completed");

  const status: ScheduleJobStatus = hasRunning
    ? "running"
    : hasPending
      ? "pending"
      : allCompleted
        ? "completed"
        : hasNeedsReview
          ? "needs_review"
          : hasFailed
            ? "failed"
            : primary.status;

  const tiktokPrivacyLevel =
    targetJobs.find((j) => j.tiktok_privacy_level)?.tiktok_privacy_level ?? null;
  const lastError = targetJobs.find((j) => j.last_error)?.last_error ?? null;

  return {
    scheduledAt: primary.scheduled_at,
    scheduledAtLabel: formatVnDateTime(primary.scheduled_at),
    vnInputValue: utcIsoToVnLocalInput(primary.scheduled_at),
    status,
    tiktokPrivacyLevel,
    lastError,
    canCancelOrReschedule: hasPending && !hasRunning,
    channels: [...new Set(channels)],
    jobs: targetJobs.map((j) => ({
      channel: channelByVariantId.get(j.variant_id) ?? null,
      scheduledAt: j.scheduled_at,
      status: j.status,
    })),
  };
}

/** Đọc lịch đăng thật theo tháng (múi giờ Việt Nam GMT+7) cho màn Lịch. */
export async function listWorkspaceScheduleByMonth(
  workspaceId: string,
  workspaceSlug: string,
  workspaceName: string,
  year: number,
  month: number,
): Promise<MonthlyScheduleData> {
  const range = getVnMonthRange(year, month);
  const db = createAdminClient();

  const { data: rawJobs, error: jobsError } = await db
    .from("schedule_jobs")
    .select(
      "id,workspace_id,content_item_id,variant_id,scheduled_at,status,attempts,last_error,created_by,scheduled_by,tiktok_privacy_level",
    )
    .eq("workspace_id", workspaceId)
    .neq("status", "cancelled")
    .gte("scheduled_at", range.startUtcIso)
    .lt("scheduled_at", range.endUtcIso)
    .order("scheduled_at", { ascending: true });

  if (jobsError) {
    throw new ScheduleError(500, "Không tải được danh sách lịch đăng của thương hiệu.");
  }

  type JobRow = {
    id: string;
    workspace_id: string;
    content_item_id: string;
    variant_id: string;
    scheduled_at: string;
    status: ScheduleJobStatus;
    attempts: number;
    last_error: string | null;
    created_by: string | null;
    scheduled_by: string | null;
    tiktok_privacy_level: string | null;
  };
  const jobs = (rawJobs ?? []) as JobRow[];

  if (jobs.length === 0) {
    return {
      workspaceSlug,
      workspaceName,
      timezone: VN_TIMEZONE,
      year: range.year,
      month: range.month,
      monthLabel: range.monthLabel,
      daysInMonth: range.daysInMonth,
      firstWeekdayOffset: range.firstWeekdayOffset,
      entries: [],
    };
  }

  const itemIds = [...new Set(jobs.map((j) => j.content_item_id))];
  const variantIds = [...new Set(jobs.map((j) => j.variant_id))];
  const actorIds = [
    ...new Set(
      jobs
        .map((j) => j.scheduled_by ?? j.created_by)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const [itemsRes, variantsRes, publishRes] = await Promise.all([
    db
      .from("content_items")
      .select("id,title,status")
      .eq("workspace_id", workspaceId)
      .in("id", itemIds),
    db
      .from("variants")
      .select("id,channel,status")
      .eq("workspace_id", workspaceId)
      .in("id", variantIds),
    db
      .from("publish_records")
      .select("variant_id,schedule_job_id,status,platform_post_id,error")
      .eq("workspace_id", workspaceId)
      .in("variant_id", variantIds),
  ]);

  const itemById = new Map(
    ((itemsRes.data ?? []) as { id: string; title: string; status: string }[]).map((row) => [
      row.id,
      row,
    ]),
  );
  const variantById = new Map(
    ((variantsRes.data ?? []) as { id: string; channel: ChannelType; status: string }[]).map(
      (row) => [row.id, row],
    ),
  );
  const publishByJobOrVariant = new Map<
    string,
    { status: string; platform_post_id: string | null; error: string | null }
  >();
  for (const row of (publishRes.data ?? []) as {
    variant_id: string;
    schedule_job_id: string | null;
    status: string;
    platform_post_id: string | null;
    error: string | null;
  }[]) {
    if (row.schedule_job_id) {
      publishByJobOrVariant.set(`job:${row.schedule_job_id}`, row);
    }
    const existing = publishByJobOrVariant.get(`variant:${row.variant_id}`);
    if (!existing || existing.status !== "success") {
      publishByJobOrVariant.set(`variant:${row.variant_id}`, row);
    }
  }

  const actorNames = new Map<string, string>();
  await Promise.all(
    actorIds.map(async (id) => {
      try {
        const { data } = await db.auth.admin.getUserById(id);
        actorNames.set(id, String(data.user?.user_metadata?.name ?? "Thành viên"));
      } catch {
        actorNames.set(id, "Thành viên");
      }
    }),
  );

  // Gom các job cùng bài và cùng thời điểm hẹn thành một mục hiển thị trên lịch
  const grouped = new Map<string, JobRow[]>();
  for (const job of jobs) {
    const key = `${job.content_item_id}:${job.scheduled_at}`;
    const list = grouped.get(key) ?? [];
    list.push(job);
    grouped.set(key, list);
  }

  const entries: MonthlyScheduleEntry[] = [];
  for (const [key, groupJobs] of grouped.entries()) {
    const first = groupJobs[0];
    const item = itemById.get(first.content_item_id);
    const parts = getVnDateParts(first.scheduled_at);
    const actorId = first.scheduled_by ?? first.created_by;

    const channels: MonthlyScheduleChannelEntry[] = groupJobs.map((job) => {
      const variant = variantById.get(job.variant_id);
      const pub =
        publishByJobOrVariant.get(`job:${job.id}`) ??
        publishByJobOrVariant.get(`variant:${job.variant_id}`);
      return {
        jobId: job.id,
        variantId: job.variant_id,
        channel: variant?.channel ?? "facebook",
        jobStatus: job.status,
        attempts: job.attempts,
        lastError: job.last_error ?? (pub?.status === "failed" ? pub.error : null),
        postId: pub?.status === "success" ? pub.platform_post_id : null,
      };
    });

    const hasRunning = channels.some((c) => c.jobStatus === "running");
    const hasPending = channels.some((c) => c.jobStatus === "pending");
    const hasNeedsReview = channels.some((c) => c.jobStatus === "needs_review");
    const hasFailed = channels.some((c) => c.jobStatus === "failed");
    const allCompleted = channels.every((c) => c.jobStatus === "completed");

    const overallStatus: MonthlyScheduleEntry["overallStatus"] = hasRunning
      ? "running"
      : allCompleted
        ? "published"
        : hasPending
          ? "scheduled"
          : hasNeedsReview
            ? "needs_review"
            : hasFailed
              ? "failed"
              : "scheduled";

    const lastError = channels.find((c) => c.lastError)?.lastError ?? null;
    const tiktokPrivacyLevel =
      groupJobs.find((j) => j.tiktok_privacy_level)?.tiktok_privacy_level ?? null;

    entries.push({
      id: key,
      contentItemId: first.content_item_id,
      title: item?.title || "Bài viết chưa đặt tiêu đề",
      day: parts.day,
      scheduledAt: first.scheduled_at,
      timeLabel: formatVnTime(first.scheduled_at),
      scheduledAtLabel: formatVnDateTime(first.scheduled_at),
      vnInputValue: utcIsoToVnLocalInput(first.scheduled_at),
      overallStatus,
      actorName: actorId ? (actorNames.get(actorId) ?? "Thành viên") : "Thành viên",
      channels,
      lastError,
      tiktokPrivacyLevel,
      canModify: hasPending && !hasRunning,
    });
  }

  return {
    workspaceSlug,
    workspaceName,
    timezone: VN_TIMEZONE,
    year: range.year,
    month: range.month,
    monthLabel: range.monthLabel,
    daysInMonth: range.daysInMonth,
    firstWeekdayOffset: range.firstWeekdayOffset,
    entries,
  };
}
