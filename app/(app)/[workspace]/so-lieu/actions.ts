"use server";
// Người giữ: Thùy (C16, tab Kết quả). Nút "Cập nhật số liệu": lấy số mới từ Meta/TikTok rồi lưu.
// Kiểm đăng nhập + Membership theo slug; không nhận workspace_id từ trình duyệt. Mọi vai trò đều được cập nhật số.
import { revalidatePath } from "next/cache";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { refreshWorkspaceMetrics, type SyncChannel } from "@/lib/metrics/refreshMetrics";
import { CHANNEL_LABELS } from "@/lib/metrics/summary";
import { createAdminClient } from "@/lib/supabase/server";

export type RefreshMetricsResult = { ok: true; message: string; warnings: string[] } | { ok: false; error: string };

function names(channels: readonly SyncChannel[]): string {
  return channels.map((c) => CHANNEL_LABELS[c]).join(", ");
}

export async function refreshMetricsAction(workspace: string): Promise<RefreshMetricsResult> {
  if (typeof workspace !== "string" || !/^[a-z0-9-]{1,100}$/.test(workspace)) {
    return { ok: false, error: "Bạn không có quyền xem số liệu của thương hiệu này." };
  }
  let workspaceId: string;
  try {
    workspaceId = (await requireWorkspace(workspace)).workspace_id;
  } catch (err) {
    if (err instanceof ForbiddenError) return { ok: false, error: "Bạn không có quyền xem số liệu của thương hiệu này." };
    throw err;
  }

  try {
    const summary = await refreshWorkspaceMetrics(createAdminClient(), workspaceId);
    console.info("[so-lieu] refresh", {
      status: summary.status,
      updated: summary.updated,
      failed: summary.failed,
      accountPointsSaved: summary.accountPointsSaved,
      tokenProblem: summary.tokenProblem,
      insightsDenied: summary.insightsDenied,
    });
    if (summary.status === "too_soon") {
      return { ok: true, message: "Số liệu vừa được cập nhật. Chờ khoảng 1 phút rồi thử lại.", warnings: [] };
    }
    if (summary.status === "nothing") {
      return { ok: true, message: "Chưa có kênh kết nối hoặc bài đã đăng nào để lấy số liệu.", warnings: [] };
    }

    const warnings: string[] = [];
    if (summary.tokenProblem.length > 0) {
      warnings.push(`Kết nối ${names(summary.tokenProblem)} đã hết hạn hoặc không dùng được. Nhờ quản trị kết nối lại kênh.`);
    }
    if (summary.notConnected.length > 0) {
      warnings.push(`${names(summary.notConnected)} chưa được kết nối nên chưa lấy được số liệu.`);
    }
    if (summary.insightsDenied.length > 0) {
      warnings.push(`Cần cấp quyền read_insights / instagram_manage_insights cho ${names(summary.insightsDenied)}.`);
    }
    if (summary.failed > 0 && summary.tokenProblem.length === 0) {
      warnings.push(`${summary.failed} bài chưa lấy được số liệu (bài có thể đã bị xóa trên nền tảng). Thử lại sau.`);
    }
    if (summary.otherError && (summary.tokenProblem.length === 0 || summary.otherError.startsWith("TikTok:"))) {
      warnings.push(summary.otherError);
    }
    revalidatePath(`/${workspace}/so-lieu`);
    const parts: string[] = [];
    if (summary.updated > 0) parts.push(`${summary.updated} bài`);
    if (summary.accountPointsSaved > 0) parts.push("số liệu trang/tài khoản");
    return {
      ok: true,
      message: parts.length > 0 ? `Đã cập nhật ${parts.join(" và ")}.` : "Đã kiểm tra số liệu.",
      warnings,
    };
  } catch (err) {
    console.error("[so-lieu] refresh_failed", { message: err instanceof Error ? err.message : "unknown" });
    return { ok: false, error: "Chưa cập nhật được số liệu. Hãy thử lại sau ít phút." };
  }
}
