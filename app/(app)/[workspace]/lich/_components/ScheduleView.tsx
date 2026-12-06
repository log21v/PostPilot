"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Notice, PlatformIcon } from "@/components/ui";
import {
  filterPlanItems,
  summarizePlanItems,
} from "@/lib/platform-feed/merge";
import type {
  PlanContentTypeFilter,
  PlanFeedResponse,
  PlanItem,
  PlanPlatformFilter,
} from "@/lib/platform-feed/types";
import {
  compareCalendarDates,
  formatDateKey,
  getCalendarRange,
  stepCalendarAnchor,
  SUNDAY_FIRST_WEEKDAYS,
  type CalendarDate,
  type CalendarViewMode,
} from "@/lib/scheduler/calendar";
import { formatVnDate } from "@/lib/scheduler/time";
import { PLATFORM_LABELS, PlanCard } from "./PlanCard";
import { PlanDetailPanel } from "./PlanDetailPanel";
import {
  buildPlanSummaryChips,
  filterVisiblePlanIssues,
  getPlanIssueKey,
} from "./planLayoutLogic";

export interface ScheduleViewProps {
  initialFeed: PlanFeedResponse;
  initialView: CalendarViewMode;
  initialDate: CalendarDate;
  initialPlatform: PlanPlatformFilter;
  initialContentType: PlanContentTypeFilter;
  todayVn: CalendarDate;
  canManage: boolean;
}

const MAX_MONTH_CELL_CARDS = 3;

export function formatTimezoneLabel(timezone: string): string {
  if (timezone === "Asia/Ho_Chi_Minh") return "Giờ Việt Nam (GMT+7)";
  return timezone;
}

export function formatCustomDateTime(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})$/.exec(value.trim());
  if (!match) return value.replace("T", " ");
  const [, year, month, day, time] = match;
  return `${time}, ${day}/${month}/${year}`;
}

function buildPlanQueryString(params: {
  view: CalendarViewMode;
  date: CalendarDate;
  platform: PlanPlatformFilter;
  contentType: PlanContentTypeFilter;
}): string {
  const sp = new URLSearchParams();
  sp.set("view", params.view);
  sp.set("date", formatDateKey(params.date));
  if (params.platform !== "all") sp.set("platform", params.platform);
  if (params.contentType !== "all") sp.set("type", params.contentType);
  return sp.toString();
}

function getSummaryChipToneClasses(tone?: "waiting" | "ok" | "action"): string {
  switch (tone) {
    case "ok":
      return "border-state-ok/35 bg-state-ok-bg/70 text-state-ok";
    case "waiting":
      return "border-state-waiting-border bg-state-waiting-bg/75 text-state-waiting";
    case "action":
      return "border-state-action-border bg-state-action-bg/75 text-state-action";
    default:
      return "border-border bg-background text-foreground";
  }
}

export function ScheduleView({
  initialFeed,
  initialView,
  initialDate,
  initialPlatform,
  initialContentType,
  todayVn,
  canManage,
}: ScheduleViewProps) {
  const [view, setView] = useState<CalendarViewMode>(initialView);
  const [anchorDate, setAnchorDate] = useState<CalendarDate>(initialDate);
  const [platformFilter, setPlatformFilter] = useState<PlanPlatformFilter>(initialPlatform);
  const [contentTypeFilter, setContentTypeFilter] =
    useState<PlanContentTypeFilter>(initialContentType);
  const [feed, setFeed] = useState<PlanFeedResponse>(initialFeed);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [platformMenuOpen, setPlatformMenuOpen] = useState(false);
  const [dismissedIssueKeys, setDismissedIssueKeys] = useState<Set<string>>(() => new Set());

  const abortRef = useRef<AbortController | null>(null);
  const platformMenuRef = useRef<HTMLDivElement | null>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const wasDrawerOpenRef = useRef(false);

  const todayKey = useMemo(() => formatDateKey(todayVn), [todayVn]);
  const range = useMemo(() => getCalendarRange(view, anchorDate), [view, anchorDate]);
  const basePath = `/${encodeURIComponent(feed.workspaceSlug)}/lich`;

  const syncUrl = useCallback(
    (next: {
      view: CalendarViewMode;
      date: CalendarDate;
      platform: PlanPlatformFilter;
      contentType: PlanContentTypeFilter;
    }) => {
      if (typeof window === "undefined") return;
      const qs = buildPlanQueryString(next);
      window.history.replaceState(null, "", `${basePath}?${qs}`);
    },
    [basePath],
  );

  // Đóng menu chọn nền tảng khi bấm ra ngoài
  useEffect(() => {
    if (!platformMenuOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        platformMenuRef.current &&
        !platformMenuRef.current.contains(event.target as Node)
      ) {
        setPlatformMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [platformMenuOpen]);

  const fetchFeedForRange = useCallback(
    async (
      nextView: CalendarViewMode,
      nextDate: CalendarDate,
      options?: { bypassCache?: boolean },
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setLoadError(null);

      try {
        const sp = new URLSearchParams({
          view: nextView,
          date: formatDateKey(nextDate),
        });
        if (options?.bypassCache) {
          sp.set("refresh", "1");
        }
        const response = await fetch(`${basePath}/data?${sp.toString()}`, {
          credentials: "same-origin",
          signal: controller.signal,
        });
        if (!response.ok) {
          const errBody = (await response.json().catch(() => null)) as { message?: string } | null;
          setLoadError(errBody?.message ?? "Chưa tải được dữ liệu kế hoạch. Vui lòng thử lại.");
          return;
        }
        const data = (await response.json()) as PlanFeedResponse;
        setFeed(data);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setLoadError("Không kết nối được tới máy chủ. Hãy bấm Làm mới để thử lại.");
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [basePath],
  );

  function handleChangeView(nextView: CalendarViewMode) {
    if (nextView === view) return;
    setView(nextView);
    setSelectedItemId(null);
    setSelectedDayKey(null);
    syncUrl({
      view: nextView,
      date: anchorDate,
      platform: platformFilter,
      contentType: contentTypeFilter,
    });
    void fetchFeedForRange(nextView, anchorDate);
  }

  function handleStep(direction: -1 | 1) {
    const nextDate = stepCalendarAnchor(view, anchorDate, direction);
    setAnchorDate(nextDate);
    setSelectedItemId(null);
    setSelectedDayKey(null);
    syncUrl({
      view,
      date: nextDate,
      platform: platformFilter,
      contentType: contentTypeFilter,
    });
    void fetchFeedForRange(view, nextDate);
  }

  function handleGoToday() {
    setAnchorDate(todayVn);
    setSelectedItemId(null);
    setSelectedDayKey(null);
    syncUrl({
      view,
      date: todayVn,
      platform: platformFilter,
      contentType: contentTypeFilter,
    });
    void fetchFeedForRange(view, todayVn);
  }

  function handleChangePlatform(nextPlatform: PlanPlatformFilter) {
    setPlatformFilter(nextPlatform);
    setPlatformMenuOpen(false);
    syncUrl({
      view,
      date: anchorDate,
      platform: nextPlatform,
      contentType: contentTypeFilter,
    });
  }

  function handleChangeContentType(nextType: PlanContentTypeFilter) {
    setContentTypeFilter(nextType);
    syncUrl({
      view,
      date: anchorDate,
      platform: platformFilter,
      contentType: nextType,
    });
  }

  function handleRefresh() {
    setFeedback(null);
    setDismissedIssueKeys(new Set());
    void fetchFeedForRange(view, anchorDate, { bypassCache: true });
  }

  function handleScheduleChanged(feedbackText: string) {
    setFeedback(feedbackText);
    setSelectedItemId(null);
    setSelectedDayKey(null);
    void fetchFeedForRange(view, anchorDate, { bypassCache: true });
  }

  const handleOpenItem = useCallback((picked: PlanItem, trigger?: HTMLElement | null) => {
    if (trigger) {
      lastTriggerRef.current = trigger;
    } else if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      lastTriggerRef.current = document.activeElement;
    }
    setSelectedItemId(picked.id);
    setSelectedDayKey(null);
  }, []);

  const handleOpenDay = useCallback((dateKey: string, trigger?: HTMLElement | null) => {
    if (trigger) {
      lastTriggerRef.current = trigger;
    } else if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      lastTriggerRef.current = document.activeElement;
    }
    setSelectedItemId(null);
    setSelectedDayKey(dateKey);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedItemId(null);
    setSelectedDayKey(null);
  }, []);

  const filteredItems = useMemo(
    () =>
      filterPlanItems(feed.items, {
        platform: platformFilter,
        contentType: contentTypeFilter,
      }),
    [feed.items, platformFilter, contentTypeFilter],
  );

  const itemsByDateKey = useMemo(() => {
    const map = new Map<string, PlanItem[]>();
    for (const item of filteredItems) {
      const list = map.get(item.dateKey) ?? [];
      list.push(item);
      map.set(item.dateKey, list);
    }
    return map;
  }, [filteredItems]);

  const summary = useMemo(() => summarizePlanItems(filteredItems), [filteredItems]);
  const summaryChips = useMemo(() => buildPlanSummaryChips(summary), [summary]);

  const visibleIssues = useMemo(
    () => filterVisiblePlanIssues(feed.issues, dismissedIssueKeys),
    [feed.issues, dismissedIssueKeys],
  );

  const selectedItem = useMemo(
    () => filteredItems.find((item) => item.id === selectedItemId) ?? null,
    [filteredItems, selectedItemId],
  );

  const selectedDayCell = useMemo(
    () => (selectedDayKey ? range.cells.find((c) => c.dateKey === selectedDayKey) ?? null : null),
    [range.cells, selectedDayKey],
  );

  const selectedDayItems = useMemo(
    () => (selectedDayKey ? (itemsByDateKey.get(selectedDayKey) ?? []) : []),
    [itemsByDateKey, selectedDayKey],
  );

  const isDrawerOpen = selectedItem !== null || selectedDayCell !== null;

  // Trả focus về thẻ/nút đã bấm khi đóng drawer
  useEffect(() => {
    if (wasDrawerOpenRef.current && !isDrawerOpen) {
      const trigger = lastTriggerRef.current;
      if (trigger && trigger.isConnected) {
        window.requestAnimationFrame(() => {
          trigger.focus();
        });
      }
      lastTriggerRef.current = null;
    }
    wasDrawerOpenRef.current = isDrawerOpen;
  }, [isDrawerOpen]);

  function handleOpenSelectedDayWeek() {
    if (!selectedDayCell) return;
    const nextDate: CalendarDate = {
      year: selectedDayCell.year,
      month: selectedDayCell.month,
      day: selectedDayCell.day,
    };
    setView("week");
    setAnchorDate(nextDate);
    setSelectedItemId(null);
    setSelectedDayKey(null);
    syncUrl({
      view: "week",
      date: nextDate,
      platform: platformFilter,
      contentType: contentTypeFilter,
    });
    void fetchFeedForRange("week", nextDate);
  }

  const currentReturnTo = `${basePath}?${buildPlanQueryString({
    view,
    date: anchorDate,
    platform: platformFilter,
    contentType: contentTypeFilter,
  })}`;

  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      {feedback && <Notice tone="ok" title={feedback} />}
      {loadError && <Notice tone="action" title={loadError} />}

      {/* Thanh công cụ gọn 1 hàng trên màn rộng + hàng tóm tắt / chú thích mỏng */}
      <div className="flex flex-col gap-2 rounded-card border border-border bg-surface px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 xl:flex-nowrap">
          {/* Trái: Tuần | Tháng + Điều hướng trước / Hôm nay / sau */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Chế độ xem lịch"
              className="inline-flex rounded-control border border-input bg-background p-0.5"
            >
              <button
                type="button"
                aria-pressed={view === "week"}
                onClick={() => handleChangeView("week")}
                className={[
                  "min-h-touch cursor-pointer rounded-control px-3 text-body font-semibold transition-colors",
                  view === "week"
                    ? "bg-surface text-brand-dark shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                Tuần
              </button>
              <button
                type="button"
                aria-pressed={view === "month"}
                onClick={() => handleChangeView("month")}
                className={[
                  "min-h-touch cursor-pointer rounded-control px-3 text-body font-semibold transition-colors",
                  view === "month"
                    ? "bg-surface text-brand-dark shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                Tháng
              </button>
            </div>

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                aria-label={view === "week" ? "Tuần trước" : "Tháng trước"}
                onClick={() => handleStep(-1)}
                className="inline-flex min-h-touch min-w-touch cursor-pointer items-center justify-center rounded-control border border-input bg-surface px-2 text-body font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                ←
              </button>
              <button
                type="button"
                onClick={handleGoToday}
                className="inline-flex min-h-touch cursor-pointer items-center justify-center rounded-control border border-input bg-surface px-3 text-body font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Hôm nay
              </button>
              <button
                type="button"
                aria-label={view === "week" ? "Tuần sau" : "Tháng sau"}
                onClick={() => handleStep(1)}
                className="inline-flex min-h-touch min-w-touch cursor-pointer items-center justify-center rounded-control border border-input bg-surface px-2 text-body font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                →
              </button>
            </div>
          </div>

          {/* Giữa: Tiêu đề tháng / năm */}
          <h2 className="whitespace-nowrap text-section font-semibold text-foreground">
            {range.titleLabel}
          </h2>

          {/* Phải: Bộ lọc Loại nội dung, Chia sẻ lên (có icon), Làm mới */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center text-caption text-muted-foreground">
              <span className="sr-only">Loại nội dung</span>
              <select
                aria-label="Loại nội dung"
                value={contentTypeFilter}
                onChange={(event) =>
                  handleChangeContentType(event.target.value as PlanContentTypeFilter)
                }
                className="min-h-touch rounded-control border border-input bg-surface px-2.5 text-body font-medium text-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <option value="all">Loại nội dung: Tất cả</option>
                <option value="image">Loại nội dung: Ảnh</option>
                <option value="video">Loại nội dung: Video</option>
              </select>
            </label>

            <div ref={platformMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={platformMenuOpen}
                onClick={() => setPlatformMenuOpen((open) => !open)}
                className="inline-flex min-h-touch cursor-pointer items-center gap-1.5 rounded-control border border-input bg-surface px-3 text-body font-medium text-foreground transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {platformFilter !== "all" && (
                  <PlatformIcon platform={platformFilter} tone="brand" size={16} />
                )}
                <span className="whitespace-nowrap">
                  Chia sẻ lên:{" "}
                  {platformFilter === "all" ? "Tất cả" : PLATFORM_LABELS[platformFilter]}
                </span>
                <span aria-hidden="true" className="text-caption text-muted-foreground">
                  ▾
                </span>
              </button>

              {platformMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Chia sẻ lên"
                  className="absolute right-0 z-20 mt-1 w-52 rounded-card border border-border bg-surface p-1 shadow-md"
                >
                  {(
                    [
                      { value: "all", label: "Tất cả nền tảng" },
                      { value: "facebook", label: "Facebook" },
                      { value: "instagram", label: "Instagram" },
                      { value: "tiktok", label: "TikTok" },
                    ] as const
                  ).map((option) => {
                    const active = platformFilter === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => handleChangePlatform(option.value)}
                        className={[
                          "flex min-h-touch w-full cursor-pointer items-center gap-2 rounded-control px-2.5 text-left text-body transition-colors",
                          active
                            ? "bg-primary-soft font-semibold text-brand-dark"
                            : "text-foreground hover:bg-background",
                        ].join(" ")}
                      >
                        {option.value !== "all" ? (
                          <PlatformIcon platform={option.value} tone="brand" size={16} />
                        ) : (
                          <span className="inline-block h-4 w-4 text-center text-caption text-muted-foreground">
                            ◎
                          </span>
                        )}
                        <span>{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleRefresh}
              className="inline-flex min-h-touch shrink-0 cursor-pointer items-center gap-1.5 rounded-control border border-input bg-surface px-3 text-body font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
            >
              <span>{loading ? "Đang tải…" : "Làm mới"}</span>
            </button>
          </div>
        </div>

        {/* Hàng số liệu tóm tắt gọn + chú thích màu + múi giờ */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-border pt-2 text-caption">
          {/* Chip tóm tắt số liệu */}
          <div
            aria-label="Tóm tắt số bài"
            className="flex flex-wrap items-center gap-1.5"
          >
            {summaryChips.map((chip) => (
              <span
                key={chip.key}
                className={[
                  "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[12px] font-medium",
                  getSummaryChipToneClasses(chip.tone),
                ].join(" ")}
              >
                {chip.platform && (
                  <PlatformIcon platform={chip.platform} tone="brand" size={13} />
                )}
                <span>{chip.label}</span>
                <strong className="font-semibold tabular-nums">{chip.count}</strong>
              </span>
            ))}
          </div>

          {/* Chú thích màu + múi giờ cùng một hàng mỏng */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-sm border border-state-ok/40 bg-state-ok-bg"
              />
              <span>Đã đăng</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-sm border border-state-waiting-border bg-state-waiting-bg"
              />
              <span>Đã lên lịch</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-sm border border-state-action-border bg-state-action-bg"
              />
              <span>Lỗi</span>
            </span>
            <span aria-hidden="true" className="text-border">
              |
            </span>
            <span className="whitespace-nowrap">
              Múi giờ: {formatTimezoneLabel(feed.timezone)}
            </span>
          </div>
        </div>
      </div>

      {/* Banner thiếu quyền đọc bài: 1 dòng mỏng dưới thanh công cụ, có thể đóng */}
      {visibleIssues.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {visibleIssues.map((issue) => {
            const issueKey = getPlanIssueKey(issue);
            return (
              <div
                key={issueKey}
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-state-waiting-border bg-state-waiting-bg/70 px-3 py-1.5 text-caption text-foreground"
              >
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
                  <PlatformIcon platform={issue.platform} tone="brand" size={15} />
                  <span className="font-medium">{issue.message}</span>
                  {!issue.canReconnectViaOAuth && (
                    <span className="text-muted-foreground">
                      (Cài đặt → Kết nối kênh để cấp quyền{" "}
                      {issue.platform === "facebook"
                        ? "pages_read_engagement"
                        : "instagram_basic"}
                      )
                    </span>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {issue.canReconnectViaOAuth && canManage && (
                    <a
                      href={`/api/tiktok/connect?workspace=${encodeURIComponent(
                        feed.workspaceSlug,
                      )}&returnTo=${encodeURIComponent(currentReturnTo)}`}
                      className="inline-flex items-center justify-center rounded-control border border-primary bg-surface px-2.5 py-1 text-caption font-semibold text-brand-dark transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      Kết nối lại TikTok
                    </a>
                  )}
                  <button
                    type="button"
                    aria-label="Đóng thông báo"
                    title="Đóng thông báo"
                    onClick={() =>
                      setDismissedIssueKeys((prev) => {
                        const next = new Set(prev);
                        next.add(issueKey);
                        return next;
                      })
                    }
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-surface/80 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                  >
                    ✕
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lịch chính chiếm toàn bộ bề ngang */}
      <div className="w-full min-w-0 rounded-card border border-border bg-surface p-2 sm:p-2.5">
        {view === "week" ? (
          /* LỊCH TUẦN: đủ 7 cột CN..T7 chia đều, không cuộn ngang trên >= 1024px */
          <div className="overflow-x-auto lg:overflow-x-visible">
            <div className="grid min-w-[980px] grid-cols-7 gap-2 lg:min-w-0">
              {range.cells.map((cell) => {
                const isToday = cell.dateKey === todayKey;
                const isFuture = compareCalendarDates(cell, todayVn) > 0;
                const dayItems = itemsByDateKey.get(cell.dateKey) ?? [];

                return (
                  <div
                    key={cell.dateKey}
                    className={[
                      "flex min-h-[440px] max-h-[560px] min-w-0 flex-col overflow-hidden rounded-control border",
                      isToday
                        ? "border-primary bg-primary-soft/35"
                        : "border-border bg-background/50",
                    ].join(" ")}
                  >
                    <div
                      className={[
                        "flex shrink-0 items-center justify-between gap-1 border-b px-2 py-1.5",
                        isToday
                          ? "border-primary/40 bg-primary-soft text-brand-dark"
                          : "border-border bg-surface text-foreground",
                      ].join(" ")}
                    >
                      <span className="truncate text-body font-semibold">
                        {cell.headerLabel}
                      </span>
                      {isToday && (
                        <span className="shrink-0 whitespace-nowrap rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold leading-tight text-primary-foreground">
                          Hôm nay
                        </span>
                      )}
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col gap-2 overflow-y-auto p-1.5">
                      {dayItems.length > 0 ? (
                        dayItems.map((item) => (
                          <PlanCard
                            key={item.id}
                            item={item}
                            selected={selectedItemId === item.id}
                            variant="week"
                            onSelect={handleOpenItem}
                          />
                        ))
                      ) : isFuture ? (
                        <p className="py-2 text-center text-[11px] text-muted-foreground/55">
                          Trống
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* LỊCH THÁNG: ô ngày cao đều 124px, tối đa 3 thẻ 1 dòng + "+N bài khác" */
          <div className="overflow-x-auto lg:overflow-x-visible">
            <div className="min-w-[840px] lg:min-w-0">
              <div className="grid grid-cols-7 gap-1.5 pb-1.5 text-center">
                {SUNDAY_FIRST_WEEKDAYS.map((weekday) => (
                  <div
                    key={weekday}
                    className="py-1 text-caption font-semibold text-muted-foreground"
                  >
                    {weekday}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {range.cells.map((cell) => {
                  const isToday = cell.dateKey === todayKey;
                  const isFuture = compareCalendarDates(cell, todayVn) > 0;
                  const isSelectedDay = selectedDayKey === cell.dateKey;
                  const dayItems = itemsByDateKey.get(cell.dateKey) ?? [];
                  const visibleItems = dayItems.slice(0, MAX_MONTH_CELL_CARDS);
                  const overflowCount = Math.max(0, dayItems.length - MAX_MONTH_CELL_CARDS);

                  return (
                    <div
                      key={cell.dateKey}
                      onClick={(event) => handleOpenDay(cell.dateKey, event.currentTarget)}
                      className={[
                        "flex h-[124px] min-w-0 cursor-pointer flex-col gap-1 overflow-hidden rounded-control border p-1.5 transition-colors",
                        isToday
                          ? "border-primary bg-primary-soft/40"
                          : cell.inCurrentMonth
                            ? "border-border bg-surface hover:border-primary/60"
                            : "border-border/60 bg-background/60 text-muted-foreground opacity-65 hover:border-primary/40",
                        isSelectedDay ? "ring-2 ring-ring ring-offset-1" : "",
                      ].join(" ")}
                    >
                      <div className="flex shrink-0 items-center justify-between px-0.5">
                        <span
                          className={[
                            "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[12px] font-semibold tabular-nums",
                            isToday
                              ? "bg-primary text-primary-foreground"
                              : cell.inCurrentMonth
                                ? "text-foreground"
                                : "text-muted-foreground",
                          ].join(" ")}
                        >
                          {cell.day}
                        </span>
                        {dayItems.length === 0 && isFuture && cell.inCurrentMonth && (
                          <span className="text-[11px] text-muted-foreground/50">Trống</span>
                        )}
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col gap-1 overflow-hidden">
                        {visibleItems.map((item) => (
                          <PlanCard
                            key={item.id}
                            item={item}
                            selected={selectedItemId === item.id}
                            variant="month"
                            onSelect={handleOpenItem}
                          />
                        ))}
                        {overflowCount > 0 && (
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleOpenDay(cell.dateKey, event.currentTarget);
                            }}
                            className="cursor-pointer truncate rounded px-1 py-0.5 text-left text-[11px] font-semibold text-brand-dark hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                          >
                            +{overflowCount} bài khác
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Khung trượt chi tiết bài / danh sách ngày (overlay từ bên phải) */}
      <PlanDetailPanel
        workspaceSlug={feed.workspaceSlug}
        selectedItem={selectedItem}
        allItems={feed.items}
        selectedDayLabel={
          selectedDayCell
            ? `Ngày ${formatVnDate(
                selectedDayCell.year,
                selectedDayCell.month,
                selectedDayCell.day,
              )}`
            : null
        }
        selectedDayItems={selectedDayItems}
        canManage={canManage}
        onSelectItem={handleOpenItem}
        onOpenDayWeek={view === "month" && selectedDayCell ? handleOpenSelectedDayWeek : undefined}
        onClearSelection={handleClearSelection}
        onScheduleChanged={handleScheduleChanged}
      />
    </div>
  );
}
