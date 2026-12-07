"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { FacebookPostPreview } from "@/components/preview/FacebookPostPreview";
import { InstagramPostPreview } from "@/components/preview/InstagramPostPreview";
import { TikTokPostPreview } from "@/components/preview/TikTokPostPreview";
import { Badge, Button, Notice, PlatformIcon } from "@/components/ui";
import {
  collectPlatformLinksForDetail,
  TIKTOK_PRIVATE_NOTICE_TEXT,
} from "@/lib/platform-feed/permalink";
import type { PlanItem } from "@/lib/platform-feed/types";
import { getMinScheduleInput, validateScheduleTime } from "@/lib/scheduler/time";
import {
  ContentKindIcon,
  ExternalLinkIcon,
  KIND_LABELS,
  PLATFORM_LABELS,
  PlanCard,
} from "./PlanCard";

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface PlanDetailPanelProps {
  workspaceSlug: string;
  selectedItem: PlanItem | null;
  allItems?: readonly PlanItem[];
  selectedDayLabel: string | null;
  selectedDayItems: PlanItem[];
  canManage: boolean;
  onSelectItem: (item: PlanItem, trigger?: HTMLElement | null) => void;
  onOpenDayWeek?: () => void;
  onClearSelection: () => void;
  onScheduleChanged: (feedbackText: string) => void;
}

function statusBadgeProps(item: PlanItem): {
  tone: "ok" | "waiting" | "action";
  icon: string;
  label: string;
} {
  if (item.status === "published") {
    return {
      tone: "ok",
      icon: "✓",
      label: `Đã đăng lúc ${item.dateTimeLabel}`,
    };
  }
  if (item.status === "failed") {
    return {
      tone: "action",
      icon: "!",
      label: "Đăng thất bại",
    };
  }
  if (item.status === "running") {
    return {
      tone: "waiting",
      icon: "⏳",
      label: `Đang đăng lên ${PLATFORM_LABELS[item.platform]}…`,
    };
  }
  return {
    tone: "waiting",
    icon: "⏱",
    label: `Đã lên lịch lúc ${item.dateTimeLabel}`,
  };
}

function CloseIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4"
    >
      <path d="M5 5l10 10" />
      <path d="M15 5 5 15" />
    </svg>
  );
}

export function PlanDetailPanel({
  workspaceSlug,
  selectedItem,
  allItems = [],
  selectedDayLabel,
  selectedDayItems,
  canManage,
  onSelectItem,
  onOpenDayWeek,
  onClearSelection,
  onScheduleChanged,
}: PlanDetailPanelProps) {
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editDateTime, setEditDateTime] = useState<string>("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const drawerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const isOpen = selectedItem !== null || selectedDayLabel !== null;
  const isEditing = selectedItem !== null && editingItemId === selectedItem.id;
  const editValidation = isEditing ? validateScheduleTime(editDateTime) : null;

  const handleClose = useCallback(() => {
    setEditingItemId(null);
    setLocalError(null);
    onClearSelection();
  }, [onClearSelection]);

  // Chuyển focus vào nút đóng khi mở drawer, xử lý Esc và focus trap cơ bản
  useEffect(() => {
    if (!isOpen) return;

    const frame = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        handleClose();
        return;
      }

      if (event.key === "Tab" && drawerRef.current) {
        const focusables = Array.from(
          drawerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (event.shiftKey) {
          if (!active || active === first || !drawerRef.current.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !drawerRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleClose]);

  if (!isOpen) {
    return null;
  }

  function openReschedule(item: PlanItem) {
    setLocalError(null);
    setEditingItemId(item.id);
    setEditDateTime(item.vnInputValue);
  }

  async function submitReschedule(item: PlanItem) {
    if (!item.contentItemId) return;
    const check = validateScheduleTime(editDateTime);
    if (!check.ok) {
      setLocalError(check.message);
      return;
    }
    setLocalError(null);
    try {
      const response = await fetch(
        `/${encodeURIComponent(workspaceSlug)}/duyet/${encodeURIComponent(item.contentItemId)}/schedule`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scheduledAt: editDateTime,
            ...(item.tiktokPrivacyLevel ? { tiktokPrivacyLevel: item.tiktokPrivacyLevel } : {}),
          }),
          credentials: "same-origin",
        },
      );
      const result = (await response.json().catch(() => null)) as {
        scheduledAtLabel?: string;
        message?: string;
      } | null;
      if (!response.ok) {
        setLocalError(result?.message ?? "Chưa đổi được giờ đăng. Vui lòng thử lại sau.");
        return;
      }
      setEditingItemId(null);
      onScheduleChanged(
        result?.scheduledAtLabel
          ? `Đã đổi giờ hẹn sang ${result.scheduledAtLabel} (giờ Việt Nam).`
          : "Đã cập nhật giờ hẹn đăng.",
      );
    } catch {
      setLocalError("Không kết nối được. Hãy thử lại sau ít phút.");
    }
  }

  async function submitCancelSchedule(item: PlanItem) {
    if (!item.contentItemId) return;
    setLocalError(null);
    try {
      const response = await fetch(
        `/${encodeURIComponent(workspaceSlug)}/duyet/${encodeURIComponent(item.contentItemId)}/schedule`,
        {
          method: "DELETE",
          credentials: "same-origin",
        },
      );
      const result = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        setLocalError(result?.message ?? "Chưa hủy được lịch hẹn. Vui lòng thử lại sau.");
        return;
      }
      setEditingItemId(null);
      onScheduleChanged(
        `Đã hủy lịch hẹn của bài "${item.title}". Bài đã trở về trạng thái Đã duyệt.`,
      );
    } catch {
      setLocalError("Không kết nối được. Hãy thử lại sau ít phút.");
    }
  }

  const drawerAriaLabel = selectedItem
    ? "Chi tiết bài đăng"
    : `Danh sách bài ${selectedDayLabel ?? ""}`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Lớp phủ mờ nhẹ; bấm ra ngoài để đóng */}
      <div
        aria-hidden="true"
        onClick={handleClose}
        className="fixed inset-0 bg-foreground/25 backdrop-blur-[1px] transition-opacity"
      />

      {/* Khung trượt bên phải: toàn màn hình trên điện thoại, 400px trên màn lớn */}
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={drawerAriaLabel}
        className="relative z-10 flex h-full w-full flex-col border-l border-border bg-surface shadow-xl sm:w-[400px] sm:max-w-[92vw]"
      >
        {selectedItem ? (
          (() => {
            const statusInfo = statusBadgeProps(selectedItem);
            const platformLabel = PLATFORM_LABELS[selectedItem.platform];
            const platformLinks = collectPlatformLinksForDetail(selectedItem, allItems);
            const openableLinks = platformLinks.filter((entry) => entry.permalink !== null);
            const hasTikTokPrivateNotice = platformLinks.some((entry) => entry.isTikTokPrivate);

            return (
              <>
                <div className="flex items-start justify-between gap-2 border-b border-border px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-caption font-semibold text-foreground">
                      <PlatformIcon platform={selectedItem.platform} tone="brand" size={15} />
                      <span>{platformLabel}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-caption text-muted-foreground">
                      <ContentKindIcon kind={selectedItem.kind} className="h-3.5 w-3.5" />
                      <span>{KIND_LABELS[selectedItem.kind]}</span>
                    </span>
                    <span className="whitespace-nowrap rounded-full bg-state-draft-bg px-2.5 py-1 text-caption font-medium text-state-draft">
                      {selectedItem.source === "postpilot" ? "PostPilot" : "Nền tảng"}
                    </span>
                  </div>
                  <button
                    ref={closeButtonRef}
                    type="button"
                    onClick={handleClose}
                    aria-label="Đóng chi tiết"
                    title="Đóng (Esc)"
                    className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-control border border-input bg-surface text-muted-foreground transition-colors hover:border-primary hover:bg-primary-soft hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <CloseIcon />
                  </button>
                </div>

                <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
                  {/* Trạng thái + thời gian */}
                  <div className="flex flex-col gap-2">
                    <div>
                      <Badge
                        tone={statusInfo.tone}
                        icon={statusInfo.icon}
                        label={statusInfo.label}
                      />
                    </div>
                    {selectedItem.actorName && (
                      <p className="text-caption text-muted-foreground">
                        Người hẹn:{" "}
                        <span className="font-medium text-foreground">
                          {selectedItem.actorName}
                        </span>
                      </p>
                    )}
                  </div>

                  {selectedItem.status === "failed" && selectedItem.lastError && (
                    <div className="rounded-control border border-state-action-border bg-state-action-bg px-3 py-2 text-caption text-state-action">
                      <span className="font-semibold">Lỗi: </span>
                      <span className="text-foreground">{selectedItem.lastError}</span>
                    </div>
                  )}

                  {localError && <Notice tone="action" title={localError} />}

                  {/* Bản xem trước đúng nền tảng */}
                  {selectedItem.source === "postpilot" && selectedItem.preview ? (
                    <div className="overflow-hidden rounded-control border border-border bg-background p-2">
                      {selectedItem.platform === "facebook" && (
                        <FacebookPostPreview
                          pageName={selectedItem.preview.accountName}
                          caption={selectedItem.preview.caption}
                          imageUrls={selectedItem.preview.imageUrls}
                          videoUrl={selectedItem.preview.videoUrl}
                          videoPosterUrl={selectedItem.preview.videoPosterUrl}
                          imageMaxHeightClass="max-h-72"
                        />
                      )}
                      {selectedItem.platform === "instagram" && (
                        <InstagramPostPreview
                          username={selectedItem.preview.accountName}
                          caption={selectedItem.preview.caption}
                          imageUrls={selectedItem.preview.imageUrls}
                          videoUrl={selectedItem.preview.videoUrl}
                          videoPosterUrl={selectedItem.preview.videoPosterUrl}
                          imageMaxHeightClass="max-h-72"
                        />
                      )}
                      {selectedItem.platform === "tiktok" && (
                        <TikTokPostPreview
                          accountName={selectedItem.preview.accountName}
                          caption={selectedItem.preview.caption}
                          imageUrls={selectedItem.preview.imageUrls}
                          videoUrl={selectedItem.preview.videoUrl}
                          videoPosterUrl={selectedItem.preview.videoPosterUrl}
                          videoWidth={selectedItem.preview.videoWidth}
                          videoHeight={selectedItem.preview.videoHeight}
                          privacyLevel={selectedItem.preview.tiktokPrivacyLevel}
                        />
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3 rounded-control border border-border bg-background p-3">
                      {selectedItem.thumbnailUrl ? (
                        <div className="overflow-hidden rounded border border-border bg-surface">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={selectedItem.thumbnailUrl}
                            alt={selectedItem.title}
                            className="max-h-72 w-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="flex h-32 items-center justify-center rounded border border-dashed border-border bg-surface text-caption text-muted-foreground">
                          Không có ảnh thu nhỏ từ nền tảng
                        </div>
                      )}
                      <div className="text-caption text-muted-foreground">
                        Thời gian:{" "}
                        <span className="font-semibold text-foreground">
                          {selectedItem.dateTimeLabel}
                        </span>
                      </div>
                      {selectedItem.fullCaption ? (
                        <p className="whitespace-pre-line text-body text-foreground">
                          {selectedItem.fullCaption}
                        </p>
                      ) : (
                        <p className="text-caption text-muted-foreground">
                          Bài đăng không có nội dung chữ.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Khung đổi giờ nhẹ (chỉ khi người dùng bấm Đổi giờ) */}
                  {isEditing && selectedItem.contentItemId && (
                    <div className="flex flex-col gap-3 rounded-control border border-primary/40 bg-background p-3">
                      <label
                        htmlFor="plan-reschedule-input"
                        className="text-caption font-semibold text-foreground"
                      >
                        Chọn giờ đăng mới (giờ Việt Nam)
                      </label>
                      <input
                        id="plan-reschedule-input"
                        type="datetime-local"
                        value={editDateTime}
                        min={getMinScheduleInput()}
                        onChange={(event) => setEditDateTime(event.target.value)}
                        className="min-h-touch w-full rounded-control border border-input bg-surface px-3 py-2 text-body text-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      />
                      {selectedItem.siblingChannelCount > 1 && (
                        <p className="text-caption text-muted-foreground">
                          Lưu ý: Đổi giờ sẽ áp dụng cho cả {selectedItem.siblingChannelCount} kênh
                          cùng lịch của bài này.
                        </p>
                      )}
                      {editValidation?.ok ? (
                        <p className="text-caption font-medium text-state-ok">
                          Sẽ đăng lúc {editValidation.vnLabel} (giờ Việt Nam)
                        </p>
                      ) : (
                        <p className="text-caption text-state-waiting">
                          {editValidation?.message}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="secondary"
                          type="button"
                          disabled={pending}
                          onClick={() => {
                            setEditingItemId(null);
                            setLocalError(null);
                          }}
                        >
                          Đóng
                        </Button>
                        <Button
                          variant="primary"
                          type="button"
                          disabled={pending || !editValidation?.ok}
                          onClick={() => startTransition(() => submitReschedule(selectedItem))}
                        >
                          {pending ? "Đang lưu…" : "Lưu giờ mới"}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Thao tác phụ */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    {canManage && selectedItem.canModifySchedule && !isEditing && (
                      <>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => openReschedule(selectedItem)}
                          className="inline-flex min-h-touch cursor-pointer items-center rounded-control border border-input bg-surface px-3 text-body font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                        >
                          Đổi giờ
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => startTransition(() => submitCancelSchedule(selectedItem))}
                          className="inline-flex min-h-touch cursor-pointer items-center rounded-control border border-state-action-border bg-surface px-3 text-body font-semibold text-state-action transition-colors hover:bg-state-action-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                        >
                          {pending ? "Đang hủy…" : "Hủy hẹn"}
                        </button>
                      </>
                    )}

                    {selectedItem.contentItemId && (
                      <Link
                        href={`/${encodeURIComponent(workspaceSlug)}/duyet?item=${encodeURIComponent(selectedItem.contentItemId)}`}
                        className="inline-flex min-h-touch items-center rounded-control border border-input bg-surface px-3 text-body font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        Mở trong Quản lý nội dung
                      </Link>
                    )}

                    {openableLinks.map((entry) => (
                      <a
                        key={entry.platform}
                        href={entry.permalink as string}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-input bg-surface px-3 text-body font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <PlatformIcon platform={entry.platform} tone="brand" size={16} />
                        <span>Mở trên {PLATFORM_LABELS[entry.platform]}</span>
                        <ExternalLinkIcon className="h-4 w-4 text-muted-foreground" />
                      </a>
                    ))}
                  </div>

                  {hasTikTokPrivateNotice && (
                    <div className="flex items-center gap-2 rounded-control border border-border bg-background px-3 py-2 text-caption text-muted-foreground">
                      <PlatformIcon platform="tiktok" tone="brand" size={16} />
                      <span>{TIKTOK_PRIVATE_NOTICE_TEXT}</span>
                    </div>
                  )}
                </div>
              </>
            );
          })()
        ) : (
          <>
            <div className="flex items-start justify-between gap-2 border-b border-border px-4 py-3">
              <div>
                <h2 className="text-section font-semibold text-foreground">{selectedDayLabel}</h2>
                <p className="text-caption text-muted-foreground">
                  {selectedDayItems.length} bài trong ngày này · Bấm vào bài để xem trước.
                </p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={handleClose}
                aria-label="Đóng danh sách ngày"
                title="Đóng (Esc)"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-control border border-input bg-surface text-muted-foreground transition-colors hover:border-primary hover:bg-primary-soft hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <CloseIcon />
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
              {onOpenDayWeek && (
                <button
                  type="button"
                  onClick={onOpenDayWeek}
                  className="inline-flex min-h-touch w-fit cursor-pointer items-center rounded-control border border-input bg-surface px-3 text-caption font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Mở lịch tuần của ngày này
                </button>
              )}

              {selectedDayItems.length === 0 ? (
                <p className="rounded-control border border-dashed border-border bg-background p-4 text-body text-muted-foreground">
                  Chưa có bài nào trong ngày này.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {selectedDayItems.map((item) => (
                    <PlanCard
                      key={item.id}
                      item={item}
                      selected={false}
                      variant="week"
                      onSelect={onSelectItem}
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
