import { beforeEach, describe, expect, it, vi } from "vitest";
import { contentHash } from "@/lib/approval/hash";
import type { ScheduleJob } from "@/lib/types/db";
import type { PublishVariantRow } from "@/lib/publish/publish";

vi.mock("server-only", () => ({}));

import { runDueScheduleJobs } from "./runner";

type Row = Record<string, unknown>;

interface FakeDbState {
  jobs: ScheduleJob[];
  variants: PublishVariantRow[];
  contentItems: { id: string; workspace_id: string; status: string }[];
  memberships: { workspace_id: string; user_id: string; role: string }[];
  approvalEvents: {
    workspace_id: string;
    variant_id: string;
    actor_id: string;
    action: string;
    created_at: string;
  }[];
  publishRecords: {
    id: string;
    workspace_id: string;
    variant_id: string;
    schedule_job_id?: string | null;
    status: string;
    error: string | null;
    platform_post_id: string | null;
    publish_id?: string | null;
    privacy_level?: string | null;
    created_at: string;
  }[];
}

function createFakeDb(state: FakeDbState, nowFn: () => Date) {
  function applyFilters<T extends Row>(rows: T[], filters: { op: string; col: string; val: unknown }[]): T[] {
    return rows.filter((row) =>
      filters.every((f) => {
        if (f.op === "eq") return row[f.col] === f.val;
        if (f.op === "in") return Array.isArray(f.val) && f.val.includes(row[f.col]);
        return true;
      }),
    );
  }

  function tableRows(table: string): Row[] {
    switch (table) {
      case "schedule_jobs":
        return state.jobs as unknown as Row[];
      case "variants":
        return state.variants as unknown as Row[];
      case "content_items":
        return state.contentItems as unknown as Row[];
      case "memberships":
        return state.memberships as unknown as Row[];
      case "approval_events":
        return state.approvalEvents as unknown as Row[];
      case "publish_records":
        return state.publishRecords as unknown as Row[];
      default:
        return [];
    }
  }

  function queryBuilder(table: string) {
    const filters: { op: string; col: string; val: unknown }[] = [];
    let updatePayload: Row | null = null;
    let orderCol: string | null = null;
    let orderAsc = true;
    let limitCount: number | null = null;

    const execute = () => {
      const rows = tableRows(table);
      let matched = applyFilters(rows, filters);
      if (orderCol) {
        const col = orderCol;
        matched = [...matched].sort((a, b) => {
          const av = String(a[col] ?? "");
          const bv = String(b[col] ?? "");
          return orderAsc ? av.localeCompare(bv) : bv.localeCompare(av);
        });
      }
      if (updatePayload) {
        for (const row of matched) {
          Object.assign(row, updatePayload);
        }
        return { data: matched, error: null };
      }
      if (limitCount !== null) {
        matched = matched.slice(0, limitCount);
      }
      return { data: matched, error: null };
    };

    const builder = {
      select: () => builder,
      update: (payload: Row) => {
        updatePayload = payload;
        return builder;
      },
      eq: (col: string, val: unknown) => {
        filters.push({ op: "eq", col, val });
        return builder;
      },
      in: (col: string, val: unknown[]) => {
        filters.push({ op: "in", col, val });
        return builder;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        orderCol = col;
        orderAsc = opts?.ascending !== false;
        return builder;
      },
      limit: (n: number) => {
        limitCount = n;
        return builder;
      },
      maybeSingle: () => {
        const res = execute();
        return Promise.resolve({ data: res.data[0] ?? null, error: null });
      },
      single: () => {
        const res = execute();
        return Promise.resolve({ data: res.data[0] ?? null, error: res.data[0] ? null : { message: "not found" } });
      },
      then: (
        onFulfilled: (val: { data: Row[]; error: null }) => unknown,
        onRejected?: (reason: unknown) => unknown,
      ) => Promise.resolve(execute()).then(onFulfilled, onRejected),
    };
    return builder;
  }

  return {
    from: (table: string) => queryBuilder(table),
    rpc: (name: string, args: { p_limit?: number }) => {
      if (name !== "claim_due_schedule_jobs") {
        return Promise.resolve({ data: null, error: null });
      }
      // Mô phỏng nguyên tử FOR UPDATE SKIP LOCKED: nhặt ngay lập tức và chuyển sang 'running'
      const nowMs = nowFn().getTime();
      const limit = args.p_limit ?? 3;
      const due = state.jobs
        .filter((j) => {
          if (j.status !== "pending") return false;
          const dueAt = Date.parse(j.next_retry_at ?? j.scheduled_at);
          return dueAt <= nowMs;
        })
        .sort((a, b) => Date.parse(a.next_retry_at ?? a.scheduled_at) - Date.parse(b.next_retry_at ?? b.scheduled_at))
        .slice(0, limit);

      const claimed: ScheduleJob[] = [];
      for (const job of due) {
        job.status = "running";
        job.locked_at = nowFn().toISOString();
        job.attempts += 1;
        job.updated_at = nowFn().toISOString();
        claimed.push({ ...job });
      }
      return Promise.resolve({ data: claimed, error: null });
    },
  };
}

const NOW = new Date("2026-12-06T10:05:00.000Z");
const WS = "ws-nst";
const ITEM = "item-1";

function makeVariant(overrides: Partial<PublishVariantRow> = {}): PublishVariantRow {
  const body = overrides.body ?? "Ưu đãi chụp ảnh kỷ yếu mùa đông";
  const asset_ids = overrides.asset_ids ?? ["asset-1"];
  const hashtags = overrides.hashtags ?? ["#nangsantruong"];
  return {
    id: overrides.id ?? "var-fb",
    workspace_id: WS,
    content_item_id: ITEM,
    channel: overrides.channel ?? "facebook",
    status: overrides.status ?? "scheduled",
    body,
    asset_ids,
    hashtags,
    content_hash: overrides.content_hash ?? contentHash(body, asset_ids, hashtags),
  };
}

function makeJob(overrides: Partial<ScheduleJob> = {}): ScheduleJob {
  return {
    id: overrides.id ?? "job-1",
    workspace_id: WS,
    content_item_id: ITEM,
    variant_id: overrides.variant_id ?? "var-fb",
    scheduled_at: overrides.scheduled_at ?? "2026-12-06T10:00:00.000Z",
    status: overrides.status ?? "pending",
    attempts: overrides.attempts ?? 0,
    last_error: overrides.last_error ?? null,
    created_by: overrides.created_by ?? "user-reviewer",
    scheduled_by: overrides.scheduled_by ?? "user-reviewer",
    tiktok_privacy_level: overrides.tiktok_privacy_level ?? null,
    locked_at: overrides.locked_at ?? null,
    next_retry_at: overrides.next_retry_at ?? null,
    created_at: "2026-12-06T09:00:00.000Z",
    updated_at: "2026-12-06T09:00:00.000Z",
  };
}

function baseState(): FakeDbState {
  return {
    jobs: [makeJob()],
    variants: [makeVariant()],
    contentItems: [{ id: ITEM, workspace_id: WS, status: "scheduled" }],
    memberships: [{ workspace_id: WS, user_id: "user-reviewer", role: "reviewer" }],
    approvalEvents: [
      {
        workspace_id: WS,
        variant_id: "var-fb",
        actor_id: "user-reviewer",
        action: "approve",
        created_at: "2026-12-06T08:50:00.000Z",
      },
    ],
    publishRecords: [],
  };
}

describe("lib/scheduler/runner — chạy lịch đăng tự động", () => {
  const mockRunChannel = vi.fn();
  const mockReconcileTikTok = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("đăng thành công: cập nhật schedule_jobs=completed, variants=published, content_items=published", async () => {
    const state = baseState();
    mockRunChannel.mockResolvedValue({ channel: "facebook", status: "success", postId: "fb_123" });

    const summary = await runDueScheduleJobs({
      deps: {
        createDb: () => createFakeDb(state, () => NOW) as never,
        runChannel: mockRunChannel,
        reconcileTikTok: mockReconcileTikTok,
        now: () => NOW,
      },
    });

    expect(summary).toEqual({ processed: 1, published: 1, retrying: 0, failed: 0, needsReview: 0 });
    expect(mockRunChannel).toHaveBeenCalledWith(
      expect.objectContaining({ id: "var-fb" }),
      "user-reviewer",
      expect.objectContaining({ scheduleJobId: "job-1" }),
    );
    expect(state.jobs[0].status).toBe("completed");
    expect(state.variants[0].status).toBe("published");
    expect(state.contentItems[0].status).toBe("published");
  });

  it("lỗi tạm thời: retry có backoff 2 phút ở lần 1, 5 phút ở lần 2, quá 3 lần chuyển failed", async () => {
    const state = baseState();
    mockRunChannel.mockResolvedValue({
      channel: "facebook",
      status: "failed",
      message: "Không đăng được lên kênh. Kiểm tra kết nối và thử lại.",
    });

    // Lần 1 (attempts -> 1) -> pending + 2 phút
    const run1 = await runDueScheduleJobs({
      deps: {
        createDb: () => createFakeDb(state, () => NOW) as never,
        runChannel: mockRunChannel,
        reconcileTikTok: mockReconcileTikTok,
        now: () => NOW,
      },
    });
    expect(run1.retrying).toBe(1);
    expect(state.jobs[0].status).toBe("pending");
    expect(state.jobs[0].attempts).toBe(1);
    expect(state.jobs[0].next_retry_at).toBe("2026-12-06T10:07:00.000Z");
    expect(state.variants[0].status).toBe("scheduled");

    // Lần 2 sau 2 phút (attempts -> 2) -> pending + 5 phút
    const t2 = new Date("2026-12-06T10:07:01.000Z");
    const run2 = await runDueScheduleJobs({
      deps: {
        createDb: () => createFakeDb(state, () => t2) as never,
        runChannel: mockRunChannel,
        reconcileTikTok: mockReconcileTikTok,
        now: () => t2,
      },
    });
    expect(run2.retrying).toBe(1);
    expect(state.jobs[0].status).toBe("pending");
    expect(state.jobs[0].attempts).toBe(2);
    expect(state.jobs[0].next_retry_at).toBe("2026-12-06T10:12:01.000Z");

    // Lần 3 sau 5 phút (attempts -> 3) -> failed hẳn
    const t3 = new Date("2026-12-06T10:12:02.000Z");
    const run3 = await runDueScheduleJobs({
      deps: {
        createDb: () => createFakeDb(state, () => t3) as never,
        runChannel: mockRunChannel,
        reconcileTikTok: mockReconcileTikTok,
        now: () => t3,
      },
    });
    expect(run3.failed).toBe(1);
    expect(state.jobs[0].status).toBe("failed");
    expect(state.variants[0].status).toBe("error");
    expect(state.contentItems[0].status).toBe("error");
  });

  it("lỗi token/quyền: KHÔNG retry, chuyển thẳng failed và đồng bộ trạng thái error", async () => {
    const state = baseState();
    mockRunChannel.mockResolvedValue({
      channel: "facebook",
      status: "failed",
      overridable: false,
      message: "Lỗi – cần xử lý: Token đã hết hạn hoặc ngày hết hạn không hợp lệ. Cần kết nối lại kênh.",
    });

    const summary = await runDueScheduleJobs({
      deps: {
        createDb: () => createFakeDb(state, () => NOW) as never,
        runChannel: mockRunChannel,
        reconcileTikTok: mockReconcileTikTok,
        now: () => NOW,
      },
    });

    expect(summary).toEqual({ processed: 1, published: 0, retrying: 0, failed: 1, needsReview: 0 });
    expect(state.jobs[0].status).toBe("failed");
    expect(state.jobs[0].next_retry_at).toBeNull();
    expect(state.variants[0].status).toBe("error");
    expect(state.contentItems[0].status).toBe("error");
  });

  it("publish_records có error='unknown': KHÔNG retry và KHÔNG gọi runChannel, đánh dấu needs_review", async () => {
    const state = baseState();
    state.publishRecords.push({
      id: "rec-unk",
      workspace_id: WS,
      variant_id: "var-fb",
      status: "failed",
      error: "unknown",
      platform_post_id: null,
      created_at: "2026-12-06T10:01:00.000Z",
    });

    const summary = await runDueScheduleJobs({
      deps: {
        createDb: () => createFakeDb(state, () => NOW) as never,
        runChannel: mockRunChannel,
        reconcileTikTok: mockReconcileTikTok,
        now: () => NOW,
      },
    });

    expect(summary.needsReview).toBe(1);
    expect(mockRunChannel).not.toHaveBeenCalled();
    expect(state.jobs[0].status).toBe("needs_review");
    expect(state.variants[0].status).toBe("error");
  });

  it("TikTok đang publishing: đối soát trạng thái thay vì đăng lại", async () => {
    const state = baseState();
    state.variants = [makeVariant({ id: "var-tt", channel: "tiktok" })];
    state.jobs = [makeJob({ variant_id: "var-tt", tiktok_privacy_level: "SELF_ONLY" })];
    state.publishRecords.push({
      id: "rec-tt",
      workspace_id: WS,
      variant_id: "var-tt",
      status: "publishing",
      error: null,
      platform_post_id: null,
      publish_id: "pub_tiktok_001",
      created_at: "2026-12-06T10:01:00.000Z",
    });
    mockReconcileTikTok.mockResolvedValue({
      status: "PUBLISH_COMPLETE",
      publiclyAvailablePostId: "tt_post_999",
    });

    const summary = await runDueScheduleJobs({
      deps: {
        createDb: () => createFakeDb(state, () => NOW) as never,
        runChannel: mockRunChannel,
        reconcileTikTok: mockReconcileTikTok,
        now: () => NOW,
      },
    });

    expect(summary.published).toBe(1);
    expect(mockRunChannel).not.toHaveBeenCalled();
    expect(mockReconcileTikTok).toHaveBeenCalledWith(expect.anything(), WS, "pub_tiktok_001");
    expect(state.publishRecords[0].status).toBe("success");
    expect(state.publishRecords[0].platform_post_id).toBe("tt_post_999");
    expect(state.jobs[0].status).toBe("completed");
    expect(state.variants[0].status).toBe("published");
    expect(state.contentItems[0].status).toBe("published");
  });

  it("hai runner chạy song song không nhặt trùng job", async () => {
    const state = baseState();
    state.variants = [
      makeVariant({ id: "var-fb", channel: "facebook" }),
      makeVariant({ id: "var-ig", channel: "instagram" }),
    ];
    state.jobs = [
      makeJob({ id: "job-1", variant_id: "var-fb" }),
      makeJob({ id: "job-2", variant_id: "var-ig" }),
    ];

    const executedJobIds: string[] = [];
    mockRunChannel.mockImplementation(async (variant: PublishVariantRow, _actor: string, opts?: { scheduleJobId?: string }) => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      if (opts?.scheduleJobId) executedJobIds.push(opts.scheduleJobId);
      return { channel: variant.channel, status: "success", postId: `post_${variant.channel}` };
    });

    const db = createFakeDb(state, () => NOW);
    const [r1, r2] = await Promise.all([
      runDueScheduleJobs({
        deps: {
          createDb: () => db as never,
          runChannel: mockRunChannel,
          reconcileTikTok: mockReconcileTikTok,
          now: () => NOW,
        },
      }),
      runDueScheduleJobs({
        deps: {
          createDb: () => db as never,
          runChannel: mockRunChannel,
          reconcileTikTok: mockReconcileTikTok,
          now: () => NOW,
        },
      }),
    ]);

    expect(r1.processed + r2.processed).toBe(2);
    expect(r1.published + r2.published).toBe(2);
    expect(executedJobIds.sort()).toEqual(["job-1", "job-2"]);
  });

  it("quyền người hẹn: người hẹn mất quyền -> fallback người duyệt hợp lệ gần nhất; không còn ai -> failed không đăng", async () => {
    // Trường hợp 1: scheduled_by xuống editor -> fallback sang user-admin đã approve
    const state1 = baseState();
    state1.jobs[0].scheduled_by = "user-demoted";
    state1.memberships = [
      { workspace_id: WS, user_id: "user-demoted", role: "editor" },
      { workspace_id: WS, user_id: "user-admin", role: "admin" },
    ];
    state1.approvalEvents = [
      {
        workspace_id: WS,
        variant_id: "var-fb",
        actor_id: "user-admin",
        action: "approve",
        created_at: "2026-12-06T08:50:00.000Z",
      },
    ];
    mockRunChannel.mockResolvedValue({ channel: "facebook", status: "success", postId: "fb_ok" });

    const res1 = await runDueScheduleJobs({
      deps: {
        createDb: () => createFakeDb(state1, () => NOW) as never,
        runChannel: mockRunChannel,
        reconcileTikTok: mockReconcileTikTok,
        now: () => NOW,
      },
    });
    expect(res1.published).toBe(1);
    expect(mockRunChannel).toHaveBeenCalledWith(
      expect.anything(),
      "user-admin",
      expect.objectContaining({ scheduleJobId: "job-1" }),
    );

    // Trường hợp 2: cả người hẹn lẫn người duyệt đều không còn quyền reviewer/admin -> failed, không đăng
    mockRunChannel.mockReset();
    const state2 = baseState();
    state2.memberships = [{ workspace_id: WS, user_id: "user-reviewer", role: "editor" }];

    const res2 = await runDueScheduleJobs({
      deps: {
        createDb: () => createFakeDb(state2, () => NOW) as never,
        runChannel: mockRunChannel,
        reconcileTikTok: mockReconcileTikTok,
        now: () => NOW,
      },
    });
    expect(res2.failed).toBe(1);
    expect(mockRunChannel).not.toHaveBeenCalled();
    expect(state2.jobs[0].status).toBe("failed");
    expect(state2.jobs[0].last_error).toContain("không còn quyền");
    expect(state2.variants[0].status).toBe("error");
    expect(state2.contentItems[0].status).toBe("error");
  });
});
