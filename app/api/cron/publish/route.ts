// Người giữ: Ngân (C14, C15). Supabase Cron (pg_cron + pg_net) gọi endpoint này mỗi 1 phút (D17).
import { createHash, timingSafeEqual } from "node:crypto";
import { runExpiredCancelledCleanup } from "@/lib/approval/cleanup";
import { serverEnv } from "@/lib/env";
import { MAX_JOBS_PER_RUN, runDueScheduleJobs } from "@/lib/scheduler/runner";

/**
 * Ngân sách thời gian serverless (giây): mỗi lần chạy nhặt tối đa 3 job để đảm bảo
 * hoàn tất an toàn trong giới hạn 120 giây (kể cả carousel nhiều ảnh hoặc video/Reels/TikTok).
 */
export const maxDuration = 120;

function isAuthorizedCronRequest(authHeader: string | null, expectedSecret: string): boolean {
  if (!authHeader || !expectedSecret) return false;
  const expected = `Bearer ${expectedSecret}`;
  const a = createHash("sha256").update(authHeader, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  let expectedSecret: string;
  try {
    expectedSecret = serverEnv().CRON_SECRET;
  } catch {
    return Response.json({ ok: false, message: "Chưa cấu hình khóa chạy lịch." }, { status: 500 });
  }

  if (!isAuthorizedCronRequest(request.headers.get("authorization"), expectedSecret)) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const summary = await runDueScheduleJobs({ limit: MAX_JOBS_PER_RUN });
    // Dọn tự động bài Đã hủy quá 20 ngày (tối đa 1 lần/giờ qua try_acquire_cleanup_slot; lỗi dọn không ảnh hưởng lịch đăng).
    let cleanup: { skipped: boolean; deletedItems: number; deletedFiles: number } | undefined;
    try {
      cleanup = await runExpiredCancelledCleanup();
    } catch {
      // Bỏ qua nếu migration 0016 chưa chạy hoặc lỗi tạm thời để không làm hỏng cron đăng bài.
    }
    return Response.json(
      {
        ok: true,
        processed: summary.processed,
        published: summary.published,
        retrying: summary.retrying,
        failed: summary.failed,
        needsReview: summary.needsReview,
        ...(cleanup && !cleanup.skipped
          ? {
              cleanupDeletedItems: cleanup.deletedItems,
              cleanupDeletedFiles: cleanup.deletedFiles,
            }
          : {}),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { ok: false, message: "Chưa chạy được phiên đăng theo lịch." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
