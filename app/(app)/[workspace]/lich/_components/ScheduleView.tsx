"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge, Button, Card, Notice, PlatformIcon, statusView } from "@/components/ui";
import type { StatusTone, SystemStatus } from "@/components/ui";
import type { MonthlyScheduleData, MonthlyScheduleEntry } from "@/lib/scheduler/schedule";
import {
  formatVnDate,
  getMinScheduleInput,
  validateScheduleTime,
} from "@/lib/scheduler/time";

interface ScheduleViewProps {
  data: MonthlyScheduleData;
  todayVn: { year: number; month: number; day: number };
  canManage: boolean;
}

const WEEKDAY_HEADERS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] as const;

const CHANNEL_LABELS: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
};

const DAY_TONE_CLASSES: Record<StatusTone, string> = {
  draft: "border-border bg-surface text-foreground hover:border-primary",
  waiting:
    "border-state-waiting-border bg-state-waiting-bg text-state-waiting hover:border-primary",
  ok: "border-border bg-state-ok-bg text-state-ok hover:border-primary",
  action:
    "border-state-action-border bg-state-action-bg text-state-action hover:border-primary",
};

function toSystemStatus(status: MonthlyScheduleEntry["overallStatus"]): SystemStatus {
  switch (status) {
    case "scheduled":
      return "Đã lên lịch";
    case "running":
      return "Đang đăng";
    case "published":
      return "Đã đăng";
    case "failed":
    case "needs_review":
      return "Lỗi – cần xử lý";
  }
}

function getDayTone(entries: readonly MonthlyScheduleEntry[]): StatusTone | null {
  if (entries.length === 0) return null;
  const tones = entries.map((entry) => statusView(toSystemStatus(entry.overallStatus)).tone);
  if (tones.includes("action")) return "action";
  if (tones.includes("waiting")) return "waiting";
  if (tones.includes("ok")) return "ok";
  return null;
}

function formatMonthParam(year: number, month: number): string {
  const date = new Date(Date.UTC(year, month - 1, 1));
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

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

export function ScheduleView({ data, todayVn, canManage }: ScheduleViewProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isCurrentMonth = data.year === todayVn.year && data.month === todayVn.month;

  const [selectedDay, setSelectedDay] = useState<number>(() => {
    if (isCurrentMonth) return todayVn.day;
    return data.entries[0]?.day ?? 1;
  });
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editDateTime, setEditDateTime] = useState<string>("");
  const [busyEntryId, setBusyEntryId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "action"; text: string } | null>(null);

  const selectedDayEntries = data.entries.filter((entry) => entry.day === selectedDay);
  const timezoneLabel = formatTimezoneLabel(data.timezone);

  const prevMonthParam = formatMonthParam(data.year, data.month - 1);
  const nextMonthParam = formatMonthParam(data.year, data.month + 1);
  const currentMonthParam = formatMonthParam(todayVn.year, todayVn.month);
  const basePath = `/${encodeURIComponent(data.workspaceSlug)}/lich`;

  const leadingBlanks = Array.from({ length: data.firstWeekdayOffset }, (_, index) => index);
  const days = Array.from({ length: data.daysInMonth }, (_, index) => index + 1);

  function startReschedule(entry: MonthlyScheduleEntry) {
    setFeedback(null);
    setEditingEntryId(entry.id);
    setEditDateTime(entry.vnInputValue);
  }

  async function saveReschedule(entry: MonthlyScheduleEntry) {
    const check = validateScheduleTime(editDateTime);
    if (!check.ok) {
      setFeedback({ tone: "action", text: check.message });
      return;
    }
    setBusyEntryId(entry.id);
    setFeedback(null);
    try {
      const response = await fetch(
        `/${encodeURIComponent(data.workspaceSlug)}/duyet/${entry.contentItemId}/schedule`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scheduledAt: editDateTime,
            ...(entry.tiktokPrivacyLevel ? { tiktokPrivacyLevel: entry.tiktokPrivacyLevel } : {}),
          }),
          credentials: "same-origin",
        },
      );
      const result = (await response.json().catch(() => null)) as {
        scheduledAtLabel?: string;
        message?: string;
      } | null;
      if (!response.ok) {
        setFeedback({
          tone: "action",
          text: result?.message ?? "Chưa đổi được giờ đăng. Vui lòng thử lại sau.",
        });
        return;
      }
      setEditingEntryId(null);
      setFeedback({
        tone: "ok",
        text: result?.scheduledAtLabel
          ? `Đã đổi lịch đăng sang ${result.scheduledAtLabel} (giờ Việt Nam).`
          : "Đã cập nhật giờ hẹn đăng.",
      });
      router.refresh();
    } catch {
      setFeedback({ tone: "action", text: "Không kết nối được. Hãy thử lại sau ít phút." });
    } finally {
      setBusyEntryId(null);
    }
  }

  async function cancelSchedule(entry: MonthlyScheduleEntry) {
    setBusyEntryId(entry.id);
    setFeedback(null);
    try {
      const response = await fetch(
        `/${encodeURIComponent(data.workspaceSlug)}/duyet/${entry.contentItemId}/schedule`,
        {
          method: "DELETE",
          credentials: "same-origin",
        },
      );
      const result = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        setFeedback({
          tone: "action",
          text: result?.message ?? "Chưa hủy được lịch đăng. Vui lòng thử lại sau.",
        });
        return;
      }
      setEditingEntryId(null);
      setFeedback({
        tone: "ok",
        text: `Đã hủy lịch hẹn của bài "${entry.title}". Bài đã trở về trạng thái Đã duyệt.`,
      });
      router.refresh();
    } catch {
      setFeedback({ tone: "action", text: "Không kết nối được. Hãy thử lại sau ít phút." });
    } finally {
      setBusyEntryId(null);
    }
  }

  const editValidation = editingEntryId ? validateScheduleTime(editDateTime) : null;

  return (
    <div className="flex flex-col gap-6">
      {feedback && <Notice tone={feedback.tone} title={feedback.text} />}

      <Card
        title={data.monthLabel}
        description={`Múi giờ: ${timezoneLabel} · Bấm vào một ngày để xem các bài hẹn đăng trong ngày đó.`}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Badge tone="ok" icon="✓" label="Đã hẹn / Đã đăng" />
            <Badge tone="waiting" icon="⏳" label="Đang đăng" />
            <Badge tone="action" icon="!" label="Lỗi – cần xử lý" />
          </div>

          <nav aria-label="Chuyển tháng" className="flex flex-wrap items-center gap-2">
            <Link
              href={`${basePath}?month=${prevMonthParam}`}
              className="inline-flex min-h-touch items-center justify-center rounded-control border border-input bg-surface px-3 text-body font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              ← Tháng trước
            </Link>
            {!isCurrentMonth && (
              <Link
                href={`${basePath}?month=${currentMonthParam}`}
                className="inline-flex min-h-touch items-center justify-center rounded-control border border-input bg-surface px-3 text-body font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Tháng này
              </Link>
            )}
            <Link
              href={`${basePath}?month=${nextMonthParam}`}
              className="inline-flex min-h-touch items-center justify-center rounded-control border border-input bg-surface px-3 text-body font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Tháng sau →
            </Link>
          </nav>
        </div>

        <div className="grid grid-cols-7 gap-2 text-center">
          {WEEKDAY_HEADERS.map((weekday) => (
            <div
              key={weekday}
              className="py-2 text-caption font-semibold text-muted-foreground"
            >
              {weekday}
            </div>
          ))}

          {leadingBlanks.map((blank) => (
            <div key={`blank-${blank}`} aria-hidden="true" />
          ))}

          {days.map((day) => {
            const entriesForDay = data.entries.filter((entry) => entry.day === day);
            const tone = getDayTone(entriesForDay);
            const isSelected = selectedDay === day;
            const isToday = isCurrentMonth && day === todayVn.day;

            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                aria-pressed={isSelected}
                className={[
                  "flex min-h-[56px] cursor-pointer flex-col items-center justify-center rounded-control border px-2 py-2 text-body font-semibold transition-colors",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  tone
                    ? DAY_TONE_CLASSES[tone]
                    : "border-border bg-surface text-foreground hover:border-primary",
                  isSelected ? "ring-2 ring-ring ring-offset-1" : "",
                ].join(" ")}
              >
                <span className={isToday ? "underline decoration-2 underline-offset-4" : undefined}>
                  {day}
                </span>
                {entriesForDay.length > 0 && (
                  <span className="text-caption font-normal">
                    {entriesForDay.length} bài
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-6 border-t border-border pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-section font-semibold text-foreground">
              Bài viết ngày {formatVnDate(data.year, data.month, selectedDay)}
            </h3>
            <span className="text-caption text-muted-foreground">
              Tổng tháng này: {data.entries.length} lượt hẹn
            </span>
          </div>

          {data.entries.length === 0 ? (
            <div className="mt-4 rounded-control border border-border bg-background p-5">
              <p className="text-body font-semibold text-foreground">Chưa có bài hẹn giờ</p>
              <p className="mt-1 text-body text-muted-foreground">
                Tháng {data.month}/{data.year} chưa có bài nào được hẹn giờ đăng. Hãy mở bài đã duyệt ở màn Duyệt và bấm &ldquo;Chọn giờ đăng&rdquo;.
              </p>
            </div>
          ) : selectedDayEntries.length === 0 ? (
            <p className="mt-3 text-body text-muted-foreground">
              Chưa có bài hẹn giờ trong ngày {formatVnDate(data.year, data.month, selectedDay)}. Bấm vào các ngày có đánh dấu số bài trên lịch để xem chi tiết.
            </p>
          ) : (
            <div className="mt-4 flex flex-col gap-3">
              {selectedDayEntries.map((entry) => {
                const isEditing = editingEntryId === entry.id;
                const isBusy = pending && busyEntryId === entry.id;
                const channelSummary = entry.channels
                  .map((ch) => CHANNEL_LABELS[ch.channel] ?? ch.channel)
                  .join(", ");

                return (
                  <div
                    key={entry.id}
                    className="flex flex-col gap-3 rounded-control border border-border bg-background p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/${encodeURIComponent(data.workspaceSlug)}/duyet?item=${encodeURIComponent(entry.contentItemId)}`}
                            className="text-body font-semibold text-foreground underline-offset-2 hover:text-brand-dark hover:underline"
                          >
                            {entry.title}
                          </Link>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                          <span className="font-semibold text-foreground">{entry.timeLabel}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1.5">
                            {entry.channels.map((ch) => (
                              <span
                                key={ch.jobId}
                                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-0.5 text-caption text-foreground"
                              >
                                <PlatformIcon platform={ch.channel} tone="brand" size={14} />
                                <span>{CHANNEL_LABELS[ch.channel] ?? ch.channel}</span>
                              </span>
                            ))}
                          </span>
                          <span className="sr-only">{channelSummary}</span>
                          <span>· Người hẹn: {entry.actorName}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          status={toSystemStatus(entry.overallStatus)}
                          context={{
                            scheduledAtLabel:
                              entry.overallStatus === "scheduled"
                                ? entry.scheduledAtLabel
                                : undefined,
                          }}
                        />
                        {canManage && entry.canModify && !isEditing && (
                          <>
                            <button
                              type="button"
                              disabled={pending || busyEntryId !== null}
                              onClick={() => startReschedule(entry)}
                              className="inline-flex min-h-touch cursor-pointer items-center rounded-control border border-input bg-surface px-3 text-body font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                            >
                              Đổi giờ
                            </button>
                            <button
                              type="button"
                              disabled={pending || busyEntryId !== null}
                              onClick={() => startTransition(() => cancelSchedule(entry))}
                              className="inline-flex min-h-touch cursor-pointer items-center rounded-control border border-state-action-border bg-surface px-3 text-body font-semibold text-state-action transition-colors hover:bg-state-action-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                            >
                              {isBusy ? "Đang hủy…" : "Hủy hẹn"}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {entry.lastError &&
                      (entry.overallStatus === "failed" ||
                        entry.overallStatus === "needs_review") && (
                        <div className="rounded-control border border-state-action-border bg-state-action-bg px-3 py-2 text-caption text-state-action">
                          <span className="font-semibold">Lý do: </span>
                          <span className="text-foreground">{entry.lastError}</span>
                        </div>
                      )}

                    {isEditing && (
                      <div className="flex flex-wrap items-end justify-between gap-3 rounded-control border border-primary/40 bg-surface p-3">
                        <div className="flex flex-1 flex-col gap-1.5">
                          <label
                            htmlFor={`reschedule-${entry.id}`}
                            className="text-caption font-semibold text-foreground"
                          >
                            Chọn giờ đăng mới (giờ Việt Nam)
                          </label>
                          <input
                            id={`reschedule-${entry.id}`}
                            type="datetime-local"
                            value={editDateTime}
                            min={getMinScheduleInput()}
                            onChange={(event) => setEditDateTime(event.target.value)}
                            className="min-h-touch w-full max-w-xs rounded-control border border-input bg-background px-3 py-2 text-body text-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          />
                          {editValidation?.ok ? (
                            <p className="text-caption font-medium text-state-ok">
                              Sẽ đăng lúc {editValidation.vnLabel} (giờ Việt Nam)
                            </p>
                          ) : (
                            <p className="text-caption text-state-waiting">
                              {editValidation?.message}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="secondary"
                            type="button"
                            disabled={pending || busyEntryId !== null}
                            onClick={() => setEditingEntryId(null)}
                          >
                            Đóng
                          </Button>
                          <Button
                            variant="primary"
                            type="button"
                            disabled={pending || busyEntryId !== null || !editValidation?.ok}
                            onClick={() => startTransition(() => saveReschedule(entry))}
                          >
                            {isBusy ? "Đang lưu…" : "Lưu giờ mới"}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
