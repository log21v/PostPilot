"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button, PlatformIcon } from "@/components/ui";
import {
  classifyDraftTab,
  computeDaysUntilAutoDelete,
  contentKindLabel,
  countDraftsByTab,
  DEFAULT_DRAFTS_PAGE_SIZE,
  filterAndSortDrafts,
  paginateDrafts,
  singleDraftStatusBadge,
  type DraftDateRange,
  type DraftListItem,
  type DraftSortDir,
  type DraftTabKey,
} from "@/lib/approval/draftsListLogic";
import type { Review } from "@/lib/approval/read";
import { editRequiresReapprovalWarning } from "@/lib/approval/status";
import { DraftPreviewDrawer } from "./DraftPreviewDrawer";
import { ScheduleStatusChip } from "./ScheduleStatusChip";

const TAB_DEFS: readonly { key: DraftTabKey; label: string }[] = [
  { key: "pending", label: "Chờ duyệt" },
  { key: "approved", label: "Đã duyệt" },
  { key: "published", label: "Đã đăng" },
  { key: "cancelled", label: "Đã hủy" },
];

const CHANNEL_LABELS: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  email: "Email",
  message: "Tin nhắn",
};

const CHANNEL_SHORT: Record<string, string> = {
  facebook: "FB",
  instagram: "IG",
  tiktok: "TT",
};

const CHANNEL_OPTIONS: readonly { value: string; label: string }[] = [
  { value: "all", label: "Tất cả kênh" },
  { value: "facebook", label: "Facebook" },
  { value: "instagram", label: "Instagram" },
  { value: "tiktok", label: "TikTok" },
  { value: "email", label: "Email" },
  { value: "message", label: "Tin nhắn" },
];

const DATE_RANGE_OPTIONS: readonly { value: DraftDateRange; label: string }[] = [
  { value: "all", label: "Tất cả thời gian" },
  { value: "7", label: "7 ngày qua" },
  { value: "28", label: "28 ngày qua" },
  { value: "90", label: "90 ngày qua" },
];

const STATUS_OPTIONS_BY_TAB: Record<DraftTabKey, readonly { value: string; label: string }[]> = {
  pending: [
    { value: "all", label: "Tất cả trạng thái" },
    { value: "pending_review", label: "Chờ duyệt" },
    { value: "changes_requested", label: "Cần sửa" },
  ],
  approved: [
    { value: "all", label: "Tất cả trạng thái" },
    { value: "approved", label: "Đã duyệt" },
    { value: "scheduled", label: "Đã hẹn giờ" },
    { value: "publishing", label: "Đang đăng" },
    { value: "error", label: "Lỗi đăng" },
  ],
  published: [
    { value: "all", label: "Tất cả trạng thái" },
    { value: "published_all", label: "Đăng đủ kênh" },
    { value: "published_partial", label: "Có kênh lỗi" },
    { value: "manual_delete_pending", label: "Cần xóa thủ công" },
  ],
  cancelled: [{ value: "all", label: "Đã hủy" }],
};

function toPlatformName(
  channel: string,
): "facebook" | "instagram" | "tiktok" | "email" | "message" {
  if (
    channel === "facebook" ||
    channel === "instagram" ||
    channel === "tiktok" ||
    channel === "email" ||
    channel === "message"
  ) {
    return channel;
  }
  return "message";
}

function formatTableDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export interface DraftsBoardProps {
  workspace: string;
  workspaceName: string;
  items: DraftListItem[];
  initialReview: Review | null;
  canApprove: boolean;
}

export function DraftsBoard({
  workspace,
  workspaceName,
  items,
  initialReview,
  canApprove,
}: DraftsBoardProps) {
  const router = useRouter();
  const initialTab: DraftTabKey = initialReview
    ? (classifyDraftTab(initialReview.status, initialReview.isPublished) ?? "pending")
    : "pending";

  const [activeTab, setActiveTab] = useState<DraftTabKey>(initialTab);
  const [searchQuery, setSearchQuery] = useState("");
  const [channelFilter, setChannelFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DraftDateRange>("all");
  const [sortDir, setSortDir] = useState<DraftSortDir>("desc");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Slide-over drawer state
  const [drawerItemId, setDrawerItemId] = useState<string | null>(initialReview?.id ?? null);
  const [drawerReview, setDrawerReview] = useState<Review | null>(initialReview);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  // Confirmation modals
  const [cancelTarget, setCancelTarget] = useState<{ id: string; title: string } | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    title: string;
    isPublished?: boolean;
    publishedChannels?: string[];
  } | null>(null);
  const [bulkConfirm, setBulkConfirm] = useState<{
    action: "cancel" | "delete" | "delete_published";
    ids: string[];
  } | null>(null);
  const [bulkCancelReason, setBulkCancelReason] = useState("");
  const [bulkFailures, setBulkFailures] = useState<
    Array<{ id: string; title: string; reason: string }>
  >([]);
  const [editWarnTarget, setEditWarnTarget] = useState<{
    id: string;
    title: string;
    status: string;
    scheduledAtLabel?: string | null;
  } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const counts = useMemo(() => countDraftsByTab(items), [items]);

  const filteredItems = useMemo(
    () =>
      filterAndSortDrafts(items, {
        tab: activeTab,
        query: searchQuery,
        channel: channelFilter,
        statusFilter,
        dateRange,
        sortDir,
      }),
    [items, activeTab, searchQuery, channelFilter, statusFilter, dateRange, sortDir],
  );

  const paginated = useMemo(
    () => paginateDrafts(filteredItems, page, DEFAULT_DRAFTS_PAGE_SIZE),
    [filteredItems, page],
  );

  // Close row dropdown menu on outside click
  useEffect(() => {
    if (!openMenuId) return;
    function handleClick() {
      setOpenMenuId(null);
    }
    window.addEventListener("click", handleClick);
    return () => window.removeEventListener("click", handleClick);
  }, [openMenuId]);

  const fetchDetail = useCallback(
    async (itemId: string) => {
      setDrawerLoading(true);
      setDrawerError(null);
      try {
        const res = await fetch(
          `/${encodeURIComponent(workspace)}/duyet/${encodeURIComponent(itemId)}/detail`,
          { credentials: "same-origin", cache: "no-store" },
        );
        const data = (await res.json().catch(() => null)) as
          | (Review & { message?: string })
          | null;
        if (!res.ok || !data || !data.id) {
          const fallbackReason =
            res.status === 401 || res.status === 403
              ? "Bạn không có quyền xem bài viết này."
              : res.status === 404
                ? "Không tìm thấy bài viết."
                : "Hệ thống gặp lỗi khi tải dữ liệu bài viết.";
          setDrawerError(data?.message ?? fallbackReason);
          setDrawerReview(null);
          return;
        }
        setDrawerReview(data);
      } catch {
        setDrawerError("Không kết nối được để tải chi tiết bài viết.");
      } finally {
        setDrawerLoading(false);
      }
    },
    [workspace],
  );

  const openDrawer = useCallback(
    (itemId: string) => {
      setDrawerItemId(itemId);
      setOpenMenuId(null);
      if (typeof window !== "undefined") {
        const url = `/${encodeURIComponent(workspace)}/duyet?item=${encodeURIComponent(itemId)}`;
        window.history.replaceState(null, "", url);
      }
      if (drawerReview?.id !== itemId) {
        setDrawerReview(null);
      }
      void fetchDetail(itemId);
    },
    [workspace, drawerReview?.id, fetchDetail],
  );

  const closeDrawer = useCallback(() => {
    setDrawerItemId(null);
    setDrawerError(null);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/${encodeURIComponent(workspace)}/duyet`);
    }
  }, [workspace]);

  function switchTab(next: DraftTabKey) {
    setActiveTab(next);
    setStatusFilter("all");
    setPage(1);
    setSelectedIds(new Set());
    setBulkFailures([]);
  }

  function toggleRowSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAllPage() {
    const pageIds = paginated.items.map((item) => item.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const id of pageIds) next.delete(id);
      } else {
        for (const id of pageIds) next.add(id);
      }
      return next;
    });
  }

  function handleRequestEdit(target: {
    id: string;
    title: string;
    status: string;
    scheduledAtLabel?: string | null;
  }) {
    setOpenMenuId(null);
    if (editRequiresReapprovalWarning(target.status)) {
      setEditWarnTarget(target);
      return;
    }
    router.push(`/${encodeURIComponent(workspace)}/tao-noi-dung?edit=${encodeURIComponent(target.id)}`);
  }

  async function confirmCancelItem() {
    if (!cancelTarget || actionBusy) return;
    setActionBusy(true);
    setToastMessage(null);
    try {
      const res = await fetch(
        `/${encodeURIComponent(workspace)}/duyet/${encodeURIComponent(cancelTarget.id)}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: cancelReason.trim() || undefined }),
          credentials: "same-origin",
        },
      );
      const data = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        setToastMessage(data?.message ?? "Chưa hủy được bài viết.");
        return;
      }
      const cancelledId = cancelTarget.id;
      setCancelTarget(null);
      setCancelReason("");
      setToastMessage("Đã chuyển bài sang mục Đã hủy.");
      if (drawerItemId === cancelledId) {
        closeDrawer();
      }
      router.refresh();
    } catch {
      setToastMessage("Không kết nối được để hủy bài.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleRestoreItem(target: { id: string; title: string }) {
    if (actionBusy) return;
    setOpenMenuId(null);
    setActionBusy(true);
    setToastMessage(null);
    try {
      const res = await fetch(
        `/${encodeURIComponent(workspace)}/duyet/${encodeURIComponent(target.id)}/restore`,
        {
          method: "POST",
          credentials: "same-origin",
        },
      );
      const data = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        setToastMessage(data?.message ?? "Chưa khôi phục được bài viết.");
        return;
      }
      setToastMessage("Đã khôi phục bài về mục Chờ duyệt.");
      if (drawerItemId === target.id) {
        void fetchDetail(target.id);
      }
      router.refresh();
    } catch {
      setToastMessage("Không kết nối được để khôi phục bài.");
    } finally {
      setActionBusy(false);
    }
  }

  async function confirmPermanentDelete() {
    if (!deleteTarget || actionBusy) return;
    setActionBusy(true);
    setToastMessage(null);
    try {
      const res = await fetch(
        `/${encodeURIComponent(workspace)}/duyet/${encodeURIComponent(deleteTarget.id)}/delete`,
        {
          method: "DELETE",
          credentials: "same-origin",
        },
      );
      const data = (await res.json().catch(() => null)) as {
        message?: string;
        warning?: string;
        fullyDeleted?: boolean;
        channels?: Array<{ channel: string; status: string; message?: string }>;
      } | null;
      if (!res.ok) {
        setToastMessage(data?.message ?? "Chưa xóa được bài viết.");
        return;
      }
      const deletedId = deleteTarget.id;
      const wasPublished = Boolean(deleteTarget.isPublished);
      setDeleteTarget(null);

      if (data?.fullyDeleted === false) {
        const channels = Array.isArray(data.channels) ? data.channels : [];
        const hasManual = channels.some((c) => c.status === "manual_required");
        const failedCh = channels.find((c) => c.status === "failed");
        setToastMessage(
          failedCh?.message
            ? `Chưa xóa hết các kênh: ${failedCh.message}`
            : hasManual
              ? "Đã xử lý các kênh hỗ trợ tự động. Hãy xóa thủ công các kênh còn lại rồi bấm \"Tôi đã xóa tay\"."
              : "Còn kênh chưa xóa xong. Mở chi tiết bài để xem trạng thái.",
        );
        openDrawer(deletedId);
        router.refresh();
        return;
      }

      setToastMessage(
        data?.warning ??
          (wasPublished
            ? "Đã xóa bài viết khỏi nền tảng và hệ thống."
            : "Đã xóa vĩnh viễn bài viết."),
      );
      if (drawerItemId === deletedId) {
        closeDrawer();
      }
      router.refresh();
    } catch {
      setToastMessage("Không kết nối được để xóa bài.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleConfirmManualDelete(
    itemId: string,
    channel: "instagram" | "tiktok",
  ): Promise<void> {
    setToastMessage(null);
    try {
      const res = await fetch(
        `/${encodeURIComponent(workspace)}/duyet/${encodeURIComponent(itemId)}/delete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ action: "confirm_manual", channel }),
        },
      );
      const data = (await res.json().catch(() => null)) as {
        message?: string;
        warning?: string;
        fullyDeleted?: boolean;
      } | null;
      if (!res.ok) {
        setToastMessage(data?.message ?? "Chưa cập nhật được trạng thái xóa.");
        return;
      }
      if (data?.fullyDeleted) {
        setToastMessage(data.warning ?? "Đã xóa xong toàn bộ các kênh và gỡ bài khỏi hệ thống.");
        if (drawerItemId === itemId) {
          closeDrawer();
        }
      } else {
        setToastMessage(
          `Đã xác nhận xóa thủ công trên ${CHANNEL_LABELS[channel] ?? channel}.`,
        );
        if (drawerItemId === itemId) {
          void fetchDetail(itemId);
        }
      }
      router.refresh();
    } catch {
      setToastMessage("Không kết nối được để cập nhật trạng thái xóa.");
    }
  }

  async function confirmBulkAction() {
    if (!bulkConfirm || actionBusy) return;
    setActionBusy(true);
    setToastMessage(null);
    setBulkFailures([]);
    const { action, ids } = bulkConfirm;
    try {
      const res = await fetch(`/${encodeURIComponent(workspace)}/duyet/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          action,
          itemIds: ids,
          ...(action === "cancel" && bulkCancelReason.trim()
            ? { reason: bulkCancelReason.trim() }
            : {}),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        message?: string;
        total?: number;
        succeeded?: number;
        failed?: number;
        results?: Array<{ id: string; ok: boolean; message?: string; warning?: string }>;
      } | null;

      if (!res.ok || !data || !Array.isArray(data.results)) {
        setToastMessage(
          data?.message ??
            (action === "delete" || action === "delete_published"
              ? "Chưa xóa được các bài đã chọn."
              : "Chưa hủy được các bài đã chọn."),
        );
        return;
      }

      const titleById = new Map(items.map((item) => [item.id, item.title]));
      const succeededIds = new Set(data.results.filter((r) => r.ok).map((r) => r.id));
      const failedItems = data.results
        .filter((r) => !r.ok)
        .map((r) => ({
          id: r.id,
          title: titleById.get(r.id) ?? "Bài viết",
          reason: r.message ?? "Không thể thực hiện thao tác.",
        }));

      const total = data.total ?? ids.length;
      const succeeded = data.succeeded ?? succeededIds.size;
      const verb = action === "cancel" ? "Đã hủy" : "Đã xóa";

      setBulkConfirm(null);
      setBulkCancelReason("");
      setBulkFailures(failedItems);
      setSelectedIds(new Set(failedItems.map((f) => f.id)));
      setToastMessage(`${verb} ${succeeded}/${total} bài.`);

      if (drawerItemId && succeededIds.has(drawerItemId)) {
        closeDrawer();
      } else if (drawerItemId && action === "delete_published") {
        void fetchDetail(drawerItemId);
      }
      router.refresh();
    } catch {
      setToastMessage("Không kết nối được để thực hiện thao tác hàng loạt.");
    } finally {
      setActionBusy(false);
    }
  }

  const tabItemIds = useMemo(
    () => new Set(items.filter((item) => item.tab === activeTab).map((item) => item.id)),
    [items, activeTab],
  );
  const selectedItems = useMemo(
    () => items.filter((item) => item.tab === activeTab && selectedIds.has(item.id)),
    [items, activeTab, selectedIds],
  );
  const selectedCount = selectedItems.length;
  const bulkMaxLimit = activeTab === "published" ? 20 : 50;
  const bulkExceedsLimit = selectedCount > bulkMaxLimit;
  const canBulkCancel =
    activeTab !== "cancelled" &&
    activeTab !== "published" &&
    selectedItems.some((item) => item.canCancel);
  const canBulkDelete = activeTab === "cancelled" && selectedItems.some((item) => item.canDelete);
  const canBulkDeletePublished =
    activeTab === "published" && selectedItems.some((item) => item.canDelete);

  const allOnPageSelected =
    paginated.items.length > 0 && paginated.items.every((item) => selectedIds.has(item.id));
  const statusOptions = STATUS_OPTIONS_BY_TAB[activeTab];

  return (
    <section className="flex flex-col gap-3 px-4 py-2 sm:px-6 lg:px-8">
      {/* Tiêu đề màn hình + nút Tạo bài mới */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-page font-semibold text-foreground">Quản lý nội dung</h1>
          <span className="text-caption text-muted-foreground">{workspaceName}</span>
        </div>
        <Link
          href={`/${encodeURIComponent(workspace)}/tao-noi-dung`}
          className="inline-flex min-h-touch items-center justify-center rounded-control bg-primary px-4 text-body font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Tạo bài mới
        </Link>
      </header>

      {/* Thanh tab con: Chờ duyệt | Đã duyệt | Đã đăng | Đã hủy */}
      <div
        role="tablist"
        aria-label="Phân mục Quản lý nội dung"
        className="flex flex-wrap items-center gap-1 border-b border-border"
      >
        {TAB_DEFS.map((tab) => {
          const isActive = activeTab === tab.key;
          const count = counts[tab.key];
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => switchTab(tab.key)}
              className={[
                "inline-flex min-h-touch cursor-pointer items-center gap-2 border-b-2 px-3.5 text-body transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                isActive
                  ? "border-primary font-semibold text-brand-dark"
                  : "border-transparent font-medium text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              <span>{tab.label}</span>
              <span
                className={[
                  "rounded-full px-2 py-0.5 text-caption font-semibold leading-none tabular-nums",
                  isActive
                    ? "bg-primary-soft text-brand-dark"
                    : "bg-surface text-muted-foreground",
                ].join(" ")}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Thanh bộ lọc + tìm kiếm */}
      <div className="flex flex-wrap items-center gap-2 rounded-card border border-border bg-surface p-2.5">
        <input
          type="search"
          value={searchQuery}
          onChange={(event) => {
            setSearchQuery(event.target.value);
            setPage(1);
          }}
          placeholder="Tìm theo tiêu đề…"
          aria-label="Tìm theo tiêu đề"
          className="min-h-touch min-w-[13rem] flex-1 rounded-control border border-input bg-background px-3 py-1.5 text-body text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
        />

        <select
          aria-label="Lọc theo kênh"
          value={channelFilter}
          onChange={(event) => {
            setChannelFilter(event.target.value);
            setPage(1);
          }}
          className="min-h-touch rounded-control border border-input bg-background px-2.5 py-1.5 text-caption font-medium text-foreground focus:border-primary focus:outline-none"
        >
          {CHANNEL_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {statusOptions.length > 1 && (
          <select
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            className="min-h-touch rounded-control border border-input bg-background px-2.5 py-1.5 text-caption font-medium text-foreground focus:border-primary focus:outline-none"
          >
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label="Chọn khoảng ngày"
          value={dateRange}
          onChange={(event) => {
            setDateRange(event.target.value as DraftDateRange);
            setPage(1);
          }}
          className="min-h-touch rounded-control border border-input bg-background px-2.5 py-1.5 text-caption font-medium text-foreground focus:border-primary focus:outline-none"
        >
          {DATE_RANGE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {activeTab === "cancelled" && (
        <p className="text-caption text-muted-foreground">
          Bài trong mục Đã hủy sẽ được hệ thống tự động xóa vĩnh viễn sau 20 ngày kể từ lúc hủy.
        </p>
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-2 rounded-control border border-border bg-surface px-3 py-2 text-caption font-medium text-foreground"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="cursor-pointer text-muted-foreground hover:text-foreground"
          >
            ✕
          </button>
        </div>
      )}

      {bulkFailures.length > 0 && (
        <div
          role="alert"
          className="flex flex-col gap-1.5 rounded-card border border-state-action-border bg-state-action-bg p-3 text-caption text-foreground"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-state-action">
              Có {bulkFailures.length} bài chưa thực hiện được (được giữ lại trong danh sách chọn):
            </span>
            <button
              type="button"
              onClick={() => setBulkFailures([])}
              aria-label="Đóng thông báo lỗi"
              className="cursor-pointer text-muted-foreground hover:text-foreground"
            >
              ✕
            </button>
          </div>
          <ul className="list-disc space-y-1 pl-5">
            {bulkFailures.map((fail) => (
              <li key={fail.id}>
                <span className="font-semibold">{fail.title}:</span> {fail.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Thanh thao tác hàng loạt khi có bài được chọn */}
      {selectedCount > 0 && (
        <div
          role="region"
          aria-label="Thao tác hàng loạt"
          className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-primary/40 bg-primary-soft px-3.5 py-2.5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-body font-semibold text-brand-dark">
              Đã chọn {selectedCount} bài
            </span>
            {bulkExceedsLimit && (
              <span className="text-caption font-medium text-state-action">
                (Chỉ thao tác tối đa {bulkMaxLimit} bài mỗi lần)
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {activeTab !== "cancelled" && activeTab !== "published" && (
              <button
                type="button"
                disabled={!canBulkCancel || bulkExceedsLimit || actionBusy}
                onClick={() => {
                  const ids = selectedItems.filter((i) => tabItemIds.has(i.id)).map((i) => i.id);
                  setBulkCancelReason("");
                  setBulkConfirm({ action: "cancel", ids });
                }}
                className="inline-flex min-h-touch cursor-pointer items-center justify-center rounded-control border border-state-action-border bg-state-action-bg px-3.5 text-caption font-semibold text-state-action transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Hủy bài
              </button>
            )}
            {activeTab === "published" && (
              <button
                type="button"
                disabled={!canBulkDeletePublished || bulkExceedsLimit || actionBusy}
                onClick={() => {
                  const ids = selectedItems.filter((i) => tabItemIds.has(i.id)).map((i) => i.id);
                  setBulkConfirm({ action: "delete_published", ids });
                }}
                className="inline-flex min-h-touch cursor-pointer items-center justify-center rounded-control bg-state-action px-3.5 text-caption font-semibold text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Xóa bài
              </button>
            )}
            {activeTab === "cancelled" && (
              <button
                type="button"
                disabled={!canBulkDelete || bulkExceedsLimit || actionBusy}
                onClick={() => {
                  const ids = selectedItems.filter((i) => tabItemIds.has(i.id)).map((i) => i.id);
                  setBulkConfirm({ action: "delete", ids });
                }}
                className="inline-flex min-h-touch cursor-pointer items-center justify-center rounded-control bg-state-action px-3.5 text-caption font-semibold text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Xóa vĩnh viễn
              </button>
            )}
            <Button
              variant="secondary"
              type="button"
              disabled={actionBusy}
              onClick={() => {
                setSelectedIds(new Set());
                setBulkFailures([]);
              }}
            >
              Bỏ chọn
            </Button>
          </div>
        </div>
      )}

      {/* Bảng danh sách gọn kiểu Meta Business Suite */}
      <div className="overflow-x-auto rounded-card border border-border bg-surface">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border bg-background/70 text-caption font-semibold text-muted-foreground">
              <th className="w-11 px-3 py-2.5">
                <input
                  type="checkbox"
                  aria-label="Chọn tất cả bài trên trang"
                  checked={allOnPageSelected}
                  onChange={toggleSelectAllPage}
                  className="h-4 w-4 cursor-pointer accent-primary"
                />
              </th>
              <th className="px-3 py-2.5">Tiêu đề</th>
              <th className="w-28 px-3 py-2.5">Kênh</th>
              <th className="w-44 px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => setSortDir((prev) => (prev === "desc" ? "asc" : "desc"))}
                  className="inline-flex cursor-pointer items-center gap-1 font-semibold text-muted-foreground hover:text-foreground"
                >
                  <span>
                    {activeTab === "cancelled"
                      ? "Ngày hủy"
                      : activeTab === "published"
                        ? "Ngày đăng"
                        : "Ngày gửi duyệt"}
                  </span>
                  <span aria-hidden="true">{sortDir === "desc" ? "↓" : "↑"}</span>
                </button>
              </th>
              <th className="w-52 px-3 py-2.5">
                {activeTab === "published" ? "Trạng thái theo kênh" : "Trạng thái"}
              </th>
              <th className="w-16 px-3 py-2.5 text-right">Thao tác</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {paginated.items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-body text-muted-foreground">
                  {items.length === 0
                    ? "Thương hiệu này chưa có bài nào trong Quản lý nội dung."
                    : "Không có bài viết nào phù hợp với bộ lọc hiện tại."}
                </td>
              </tr>
            ) : (
              paginated.items.map((item) => {
                const badge = singleDraftStatusBadge(item);
                const isSelected = selectedIds.has(item.id);
                const isActiveRow = drawerItemId === item.id;
                const daysLeft =
                  item.tab === "cancelled" ? computeDaysUntilAutoDelete(item.canceledAt) : null;
                const dateIso =
                  item.tab === "cancelled" && item.canceledAt
                    ? item.canceledAt
                    : item.tab === "published" && item.publishedAt
                      ? item.publishedAt
                      : item.submittedAt;

                return (
                  <tr
                    key={item.id}
                    className={[
                      "transition-colors hover:bg-background/60",
                      isActiveRow ? "bg-primary-soft/50" : "",
                    ].join(" ")}
                  >
                    <td className="px-3 py-2.5 align-middle">
                      <input
                        type="checkbox"
                        aria-label={`Chọn bài ${item.title}`}
                        checked={isSelected}
                        onChange={() => toggleRowSelect(item.id)}
                        className="h-4 w-4 cursor-pointer accent-primary"
                      />
                    </td>

                    {/* Tiêu đề: thumbnail 56px + tiêu đề 1 dòng cắt + dòng phụ */}
                    <td className="max-w-[26rem] px-3 py-2.5 align-middle">
                      <button
                        type="button"
                        onClick={() => openDrawer(item.id)}
                        className="flex w-full cursor-pointer items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-control border border-border bg-background">
                          {item.thumbnailUrl ? (
                            <Image
                              src={item.thumbnailUrl}
                              alt=""
                              unoptimized
                              fill
                              sizes="56px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-caption font-semibold text-muted-foreground">
                              {item.contentKind === "video"
                                ? "▶"
                                : item.contentKind === "image"
                                  ? "IMG"
                                  : "Aa"}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className="truncate text-body font-semibold text-foreground"
                            title={item.title}
                          >
                            {item.title}
                          </p>
                          {item.tab === "approved" && item.scheduleStatus && (
                            <div className="mt-1">
                              <ScheduleStatusChip status={item.scheduleStatus} />
                            </div>
                          )}
                          <p className="mt-0.5 truncate text-caption text-muted-foreground">
                            {contentKindLabel(item.contentKind, item.mediaCount)} · {item.authorName}
                            {item.tab === "cancelled" && item.cancelReason
                              ? ` · Lý do: ${item.cancelReason}`
                              : ""}
                          </p>
                        </div>
                      </button>
                    </td>

                    {/* Kênh */}
                    <td className="px-3 py-2.5 align-middle">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.channels.map((ch) => (
                          <PlatformIcon
                            key={ch}
                            platform={toPlatformName(ch)}
                            tone="brand"
                            size={18}
                          />
                        ))}
                      </div>
                    </td>

                    {/* Ngày gửi duyệt / Ngày hủy */}
                    <td className="px-3 py-2.5 align-middle">
                      <span className="block whitespace-nowrap text-caption tabular-nums text-foreground">
                        {formatTableDate(dateIso)}
                      </span>
                      {daysLeft !== null && (
                        <span className="mt-0.5 block text-[13px] text-muted-foreground">
                          {daysLeft > 0 ? `Tự xóa sau ${daysLeft} ngày` : "Sắp tự động xóa"}
                        </span>
                      )}
                    </td>

                    {/* Trạng thái: theo kênh ở mục Đã đăng, hoặc MỘT nhãn duy nhất ở các mục khác */}
                    <td className="px-3 py-2.5 align-middle">
                      {item.tab === "published" && item.channelStatuses.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1">
                          {item.channelStatuses.map((ch) => {
                            const short = CHANNEL_SHORT[ch.channel] ?? ch.channel;
                            if (ch.deleteStatus === "deleted") {
                              return (
                                <Badge
                                  key={ch.channel}
                                  tone="draft"
                                  icon="✓"
                                  label={`${short}: Đã xóa`}
                                />
                              );
                            }
                            if (ch.deleteStatus === "manual_required") {
                              return (
                                <Badge
                                  key={ch.channel}
                                  tone="waiting"
                                  icon="!"
                                  label={`${short}: Xóa tay`}
                                />
                              );
                            }
                            if (ch.deleteStatus === "failed") {
                              return (
                                <Badge
                                  key={ch.channel}
                                  tone="action"
                                  icon="!"
                                  label={`${short}: Lỗi xóa`}
                                />
                              );
                            }
                            if (ch.status === "success") {
                              return (
                                <Badge
                                  key={ch.channel}
                                  tone="ok"
                                  icon="✓"
                                  label={`${short}: Đã đăng`}
                                />
                              );
                            }
                            if (ch.status === "publishing") {
                              return (
                                <Badge
                                  key={ch.channel}
                                  tone="waiting"
                                  icon="⏳"
                                  label={`${short}: Đang đăng`}
                                />
                              );
                            }
                            return (
                              <Badge
                                key={ch.channel}
                                tone="action"
                                icon="!"
                                label={`${short}: Lỗi`}
                              />
                            );
                          })}
                        </div>
                      ) : (
                        <Badge tone={badge.tone} icon={badge.icon} label={badge.label} />
                      )}
                    </td>

                    {/* Cột thao tác: nút ... */}
                    <td className="relative px-3 py-2.5 text-right align-middle">
                      <button
                        type="button"
                        aria-label={`Thao tác cho bài ${item.title}`}
                        aria-expanded={openMenuId === item.id}
                        onClick={(event) => {
                          event.stopPropagation();
                          setOpenMenuId((prev) => (prev === item.id ? null : item.id));
                        }}
                        className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-control border border-transparent text-body font-bold text-foreground transition-colors hover:border-border hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        ⋯
                      </button>

                      {openMenuId === item.id && (
                        <div
                          role="menu"
                          onClick={(event) => event.stopPropagation()}
                          className="absolute right-3 top-12 z-20 flex w-48 flex-col rounded-card border border-border bg-surface p-1 shadow-lg"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => openDrawer(item.id)}
                            className="flex min-h-[2.5rem] w-full cursor-pointer items-center rounded-control px-3 text-left text-caption font-medium text-foreground hover:bg-primary-soft"
                          >
                            {item.tab === "published" ? "Xem chi tiết" : "Xem trước & duyệt"}
                          </button>

                          {item.canEdit && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() =>
                                handleRequestEdit({
                                  id: item.id,
                                  title: item.title,
                                  status: item.status,
                                  scheduledAtLabel: item.scheduledAtLabel,
                                })
                              }
                              className="flex min-h-[2.5rem] w-full cursor-pointer items-center rounded-control px-3 text-left text-caption font-medium text-foreground hover:bg-primary-soft"
                            >
                              Sửa bài
                            </button>
                          )}

                          {item.canCancel && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                setCancelReason("");
                                setCancelTarget({ id: item.id, title: item.title });
                              }}
                              className="flex min-h-[2.5rem] w-full cursor-pointer items-center rounded-control px-3 text-left text-caption font-medium text-state-action hover:bg-state-action-bg"
                            >
                              Hủy bài
                            </button>
                          )}

                          {item.canRestore && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() =>
                                void handleRestoreItem({ id: item.id, title: item.title })
                              }
                              className="flex min-h-[2.5rem] w-full cursor-pointer items-center rounded-control px-3 text-left text-caption font-medium text-brand-dark hover:bg-primary-soft"
                            >
                              Khôi phục về Chờ duyệt
                            </button>
                          )}

                          {item.tab === "published" && item.canDelete && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                setDeleteTarget({
                                  id: item.id,
                                  title: item.title,
                                  isPublished: true,
                                  publishedChannels: item.channelStatuses
                                    .filter((c) => c.status === "success" && c.deleteStatus !== "deleted")
                                    .map((c) => c.channel),
                                });
                              }}
                              className="flex min-h-[2.5rem] w-full cursor-pointer items-center rounded-control px-3 text-left text-caption font-semibold text-state-action hover:bg-state-action-bg"
                            >
                              Xóa bài
                            </button>
                          )}

                          {item.tab === "cancelled" && item.canDelete && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                setDeleteTarget({ id: item.id, title: item.title });
                              }}
                              className="flex min-h-[2.5rem] w-full cursor-pointer items-center rounded-control px-3 text-left text-caption font-semibold text-state-action hover:bg-state-action-bg"
                            >
                              Xóa vĩnh viễn
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Phân trang */}
      {paginated.totalItems > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-muted-foreground">
          <span>
            Hiển thị {(paginated.page - 1) * paginated.pageSize + 1}–
            {Math.min(paginated.page * paginated.pageSize, paginated.totalItems)} trên{" "}
            {paginated.totalItems} bài
          </span>
          {paginated.totalPages > 1 && (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                type="button"
                disabled={paginated.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trang trước
              </Button>
              <span className="tabular-nums font-medium text-foreground">
                Trang {paginated.page} / {paginated.totalPages}
              </span>
              <Button
                variant="secondary"
                type="button"
                disabled={paginated.page >= paginated.totalPages}
                onClick={() => setPage((p) => Math.min(paginated.totalPages, p + 1))}
              >
                Trang sau
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Khung trượt xem trước bên phải (chỉ hiện khi bấm chọn bài hoặc có ?item=) */}
      <DraftPreviewDrawer
        key={drawerReview?.id ?? drawerItemId ?? "closed"}
        open={Boolean(drawerItemId)}
        loading={drawerLoading}
        loadError={drawerError}
        workspace={workspace}
        workspaceName={workspaceName}
        review={drawerReview}
        canApprove={canApprove}
        onClose={closeDrawer}
        onRetry={drawerItemId ? () => void fetchDetail(drawerItemId) : undefined}
        onChanged={(itemId) => {
          void fetchDetail(itemId);
          router.refresh();
        }}
        onRequestEdit={handleRequestEdit}
        onRequestCancel={(target) => {
          setCancelReason("");
          setCancelTarget(target);
        }}
        onRequestRestore={(target) => void handleRestoreItem(target)}
        onRequestDelete={(target) => setDeleteTarget(target)}
        onConfirmManualDelete={handleConfirmManualDelete}
      />

      {/* Hộp thoại Hủy bài (nhập lý do ngắn tùy chọn) */}
      {cancelTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận hủy bài"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded-card border border-border bg-surface p-5 shadow-xl">
            <h2 className="text-section font-semibold text-foreground">Hủy bài viết?</h2>
            <p className="mt-1.5 text-body text-muted-foreground">
              Bài &ldquo;{cancelTarget.title}&rdquo; sẽ chuyển sang mục Đã hủy và tự động xóa vĩnh
              viễn sau 20 ngày.
            </p>
            <label
              htmlFor="cancel-reason-input"
              className="mt-3 block text-caption font-semibold text-foreground"
            >
              Lý do hủy (tùy chọn)
            </label>
            <textarea
              id="cancel-reason-input"
              rows={2}
              maxLength={300}
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              placeholder="Ví dụ: Chưa đúng thông tin sản phẩm, ảnh bị mờ…"
              className="mt-1 w-full rounded-control border border-input bg-background p-2.5 text-body text-foreground focus:border-primary focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="secondary"
                type="button"
                disabled={actionBusy}
                onClick={() => setCancelTarget(null)}
              >
                Đóng
              </Button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void confirmCancelItem()}
                className="inline-flex min-h-touch cursor-pointer items-center justify-center rounded-control border border-state-action-border bg-state-action-bg px-4 text-body font-semibold text-state-action transition-colors hover:opacity-90 disabled:opacity-50"
              >
                {actionBusy ? "Đang hủy…" : "Xác nhận hủy"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hộp thoại Xóa vĩnh viễn / Xóa bài đã đăng */}
      {deleteTarget && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label={deleteTarget.isPublished ? "Xác nhận xóa bài đã đăng" : "Xác nhận xóa vĩnh viễn"}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded-card border border-state-action-border bg-surface p-5 shadow-xl">
            <h2 className="text-section font-semibold text-state-action">
              {deleteTarget.isPublished ? "Xóa bài đã đăng?" : "Xóa vĩnh viễn bài viết?"}
            </h2>
            {deleteTarget.isPublished ? (
              <>
                <p className="mt-2 text-body text-foreground">
                  Bạn sắp xóa bài &ldquo;{deleteTarget.title}&rdquo;:
                </p>
                {(() => {
                  const chans = deleteTarget.publishedChannels ?? [];
                  const autoChans = chans.filter((c) => c === "facebook");
                  const manualChans = chans.filter((c) => c === "instagram" || c === "tiktok");
                  return (
                    <ul className="mt-2 space-y-1.5 rounded-control border border-border bg-background p-3 text-caption text-foreground">
                      {autoChans.length > 0 && (
                        <li>
                          <span className="font-semibold text-state-action">Xóa tự động:</span>{" "}
                          {autoChans.map((c) => CHANNEL_LABELS[c] ?? c).join(", ")} (gỡ bài trực tiếp trên nền tảng).
                        </li>
                      )}
                      {manualChans.length > 0 && (
                        <li>
                          <span className="font-semibold text-state-waiting">Cần xóa thủ công:</span>{" "}
                          {manualChans.map((c) => CHANNEL_LABELS[c] ?? c).join(", ")} (nền tảng không hỗ trợ xóa qua API; bạn sẽ tự xóa trong ứng dụng rồi xác nhận).
                        </li>
                      )}
                      {autoChans.length === 0 && manualChans.length === 0 && (
                        <li>Gỡ bài viết khỏi hệ thống và dọn tệp media liên quan.</li>
                      )}
                    </ul>
                  );
                })()}
                <p className="mt-2 text-caption font-semibold text-state-action">
                  Thao tác này không thể hoàn tác.
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 text-body text-foreground">
                  Bạn sắp xóa vĩnh viễn bài &ldquo;{deleteTarget.title}&rdquo; cùng lịch sử duyệt và tệp
                  media chỉ dùng riêng cho bài này.
                </p>
                <p className="mt-1.5 text-caption font-semibold text-state-action">
                  Thao tác này không thể hoàn tác.
                </p>
              </>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="secondary"
                type="button"
                disabled={actionBusy}
                onClick={() => setDeleteTarget(null)}
              >
                Giữ lại
              </Button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void confirmPermanentDelete()}
                className="inline-flex min-h-touch cursor-pointer items-center justify-center rounded-control bg-state-action px-4 text-body font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-50"
              >
                {actionBusy
                  ? "Đang xóa…"
                  : deleteTarget.isPublished
                    ? "Xác nhận xóa bài"
                    : "Xóa vĩnh viễn"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hộp thoại xác nhận thao tác hàng loạt */}
      {bulkConfirm && (
        <div
          role={bulkConfirm.action !== "cancel" ? "alertdialog" : "dialog"}
          aria-modal="true"
          aria-label={
            bulkConfirm.action === "delete_published"
              ? "Xác nhận xóa hàng loạt bài đã đăng"
              : bulkConfirm.action === "delete"
                ? "Xác nhận xóa vĩnh viễn hàng loạt"
                : "Xác nhận hủy bài hàng loạt"
          }
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div
            className={[
              "w-full max-w-md rounded-card border bg-surface p-5 shadow-xl",
              bulkConfirm.action !== "cancel" ? "border-state-action-border" : "border-border",
            ].join(" ")}
          >
            <h2
              className={[
                "text-section font-semibold",
                bulkConfirm.action !== "cancel" ? "text-state-action" : "text-foreground",
              ].join(" ")}
            >
              {bulkConfirm.action === "delete_published"
                ? `Xóa ${bulkConfirm.ids.length} bài đã đăng?`
                : bulkConfirm.action === "delete"
                  ? `Xóa vĩnh viễn ${bulkConfirm.ids.length} bài viết?`
                  : `Hủy ${bulkConfirm.ids.length} bài viết?`}
            </h2>

            {bulkConfirm.action === "delete_published" ? (
              <>
                <p className="mt-2 text-body text-foreground">
                  Hệ thống sẽ xóa thật {bulkConfirm.ids.length} bài đã chọn trên các kênh hỗ trợ:
                </p>
                {(() => {
                  const chosen = items.filter((it) => bulkConfirm.ids.includes(it.id));
                  const allChans = new Set<string>();
                  for (const it of chosen) {
                    for (const cs of it.channelStatuses) {
                      if (cs.status === "success" && cs.deleteStatus !== "deleted") {
                        allChans.add(cs.channel);
                      }
                    }
                  }
                  const hasFb = allChans.has("facebook");
                  const manual = ["instagram", "tiktok"].filter((c) => allChans.has(c));
                  return (
                    <ul className="mt-2 space-y-1.5 rounded-control border border-border bg-background p-3 text-caption text-foreground">
                      {hasFb && (
                        <li>
                          <span className="font-semibold text-state-action">Xóa tự động:</span>{" "}
                          Facebook (gỡ bài trực tiếp trên Page).
                        </li>
                      )}
                      {manual.length > 0 && (
                        <li>
                          <span className="font-semibold text-state-waiting">Cần xóa thủ công:</span>{" "}
                          {manual.map((c) => CHANNEL_LABELS[c] ?? c).join(", ")} (các bài có kênh này sẽ được giữ lại để bạn tự xóa trong ứng dụng và xác nhận).
                        </li>
                      )}
                    </ul>
                  );
                })()}
                <p className="mt-2 text-caption font-semibold text-state-action">
                  Thao tác này không thể hoàn tác.
                </p>
              </>
            ) : bulkConfirm.action === "delete" ? (
              <>
                <p className="mt-2 text-body text-foreground">
                  Bạn sắp xóa vĩnh viễn {bulkConfirm.ids.length} bài viết đã chọn cùng lịch sử duyệt
                  và tệp media chỉ dùng riêng cho các bài này.
                </p>
                <p className="mt-1.5 text-caption font-semibold text-state-action">
                  Thao tác này không thể hoàn tác.
                </p>
              </>
            ) : (
              <>
                <p className="mt-1.5 text-body text-muted-foreground">
                  {bulkConfirm.ids.length} bài viết đã chọn sẽ chuyển sang mục Đã hủy và tự động xóa
                  vĩnh viễn sau 20 ngày.
                </p>
                <label
                  htmlFor="bulk-cancel-reason-input"
                  className="mt-3 block text-caption font-semibold text-foreground"
                >
                  Lý do hủy (tùy chọn)
                </label>
                <textarea
                  id="bulk-cancel-reason-input"
                  rows={2}
                  maxLength={300}
                  value={bulkCancelReason}
                  onChange={(event) => setBulkCancelReason(event.target.value)}
                  placeholder="Ví dụ: Đổi kế hoạch chiến dịch, nội dung không còn phù hợp…"
                  className="mt-1 w-full rounded-control border border-input bg-background p-2.5 text-body text-foreground focus:border-primary focus:outline-none"
                />
              </>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="secondary"
                type="button"
                disabled={actionBusy}
                onClick={() => setBulkConfirm(null)}
              >
                {bulkConfirm.action !== "cancel" ? "Giữ lại" : "Đóng"}
              </Button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void confirmBulkAction()}
                className={
                  bulkConfirm.action !== "cancel"
                    ? "inline-flex min-h-touch cursor-pointer items-center justify-center rounded-control bg-state-action px-4 text-body font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-50"
                    : "inline-flex min-h-touch cursor-pointer items-center justify-center rounded-control border border-state-action-border bg-state-action-bg px-4 text-body font-semibold text-state-action transition-colors hover:opacity-90 disabled:opacity-50"
                }
              >
                {actionBusy
                  ? bulkConfirm.action !== "cancel"
                    ? "Đang xóa…"
                    : "Đang hủy…"
                  : bulkConfirm.action === "delete_published"
                    ? `Xác nhận xóa ${bulkConfirm.ids.length} bài`
                    : bulkConfirm.action === "delete"
                      ? `Xóa vĩnh viễn ${bulkConfirm.ids.length} bài`
                      : `Xác nhận hủy ${bulkConfirm.ids.length} bài`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cảnh báo xác nhận khi sửa bài đang Đã duyệt / Đã hẹn giờ */}
      {editWarnTarget && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Xác nhận sửa bài đã duyệt"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded-card border border-state-waiting-border bg-surface p-5 shadow-xl">
            <h2 className="text-section font-semibold text-foreground">
              {editWarnTarget.status === "scheduled"
                ? "Sửa bài đang hẹn giờ?"
                : "Sửa bài đã duyệt?"}
            </h2>
            <p className="mt-2 text-body text-muted-foreground">
              {editWarnTarget.status === "scheduled"
                ? `Bài "${editWarnTarget.title}" đang hẹn đăng${editWarnTarget.scheduledAtLabel ? ` lúc ${editWarnTarget.scheduledAtLabel}` : ""}. Khi bạn lưu bản sửa, lịch hẹn hiện tại sẽ bị hủy và bài quay về Chờ duyệt.`
                : `Bài "${editWarnTarget.title}" đã được duyệt. Khi bạn lưu bản sửa, bài sẽ xóa lượt duyệt cũ và quay về Chờ duyệt.`}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="secondary"
                type="button"
                onClick={() => setEditWarnTarget(null)}
              >
                Để sau
              </Button>
              <Button
                variant="primary"
                type="button"
                onClick={() => {
                  const id = editWarnTarget.id;
                  setEditWarnTarget(null);
                  router.push(
                    `/${encodeURIComponent(workspace)}/tao-noi-dung?edit=${encodeURIComponent(id)}`,
                  );
                }}
              >
                Tiếp tục sửa
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
