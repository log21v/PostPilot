"use client";

import { useState } from "react";
import { Badge, Button, Card, Field, Notice, statusView } from "@/components/ui";
import type { StatusTone } from "@/components/ui";
import type { DemoSchedule, DemoScheduledPost } from "../../_demo/data";

interface ScheduleViewProps {
  data: DemoSchedule;
}

type ScheduleOption = "preferred" | "custom" | "now";

const WEEKDAY_HEADERS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] as const;

const DAY_TONE_CLASSES: Record<StatusTone, string> = {
  draft: "border-border bg-surface text-foreground hover:border-primary",
  waiting:
    "border-state-waiting-border bg-state-waiting-bg text-state-waiting hover:border-primary",
  ok: "border-border bg-state-ok-bg text-state-ok hover:border-primary",
  action:
    "border-state-action-border bg-state-action-bg text-state-action hover:border-primary",
};

function getDayTone(posts: readonly DemoScheduledPost[]): StatusTone | null {
  if (posts.length === 0) return null;
  const tones = posts.map((post) => statusView(post.status).tone);
  if (tones.includes("action")) return "action";
  if (tones.includes("waiting")) return "waiting";
  if (tones.includes("ok")) return "ok";
  return null;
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

export function ScheduleView({ data }: ScheduleViewProps) {
  const [selectedOption, setSelectedOption] =
    useState<ScheduleOption>("preferred");
  const [customDateTime, setCustomDateTime] = useState<string>(
    "2026-12-09T09:00",
  );
  const [syncChannels, setSyncChannels] = useState<boolean>(true);
  const [selectedDay, setSelectedDay] = useState<number>(
    data.posts[0]?.day ?? 8,
  );
  const [scheduledNotice, setScheduledNotice] = useState<string | null>(null);

  const selectedDayPosts = data.posts.filter((post) => post.day === selectedDay);

  const timezoneLabel = formatTimezoneLabel(data.timezone);

  function handleScheduleSubmit() {
    if (selectedOption === "preferred") {
      setScheduledNotice(
        `Đã hẹn giờ đăng lúc ${data.suggestedSlotLabel} (${timezoneLabel}).`,
      );
      return;
    }
    if (selectedOption === "custom") {
      setScheduledNotice(
        `Đã hẹn giờ đăng lúc ${formatCustomDateTime(customDateTime)} (${timezoneLabel}).`,
      );
      return;
    }
    setScheduledNotice("Đã ghi nhận yêu cầu đăng ngay.");
  }

  const leadingBlanks = Array.from(
    { length: data.firstWeekdayOffset },
    (_, index) => index,
  );
  const days = Array.from({ length: data.daysInMonth }, (_, index) => index + 1);

  return (
    <div className="flex flex-col gap-6">
      <Card
        title="Chọn thời điểm đăng"
        description={`Múi giờ hiển thị: ${timezoneLabel} · Khung giờ đã cấu hình: ${data.preferredHoursLabel}`}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setSelectedOption("preferred")}
            aria-pressed={selectedOption === "preferred"}
            className={[
              "flex min-h-touch cursor-pointer flex-col items-start justify-center rounded-control border p-4 text-left transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              selectedOption === "preferred"
                ? "border-primary bg-primary-soft text-brand-dark"
                : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
            ].join(" ")}
          >
            <span className="text-body font-semibold">Giờ đăng quen thuộc</span>
            <span className="mt-1 text-caption text-muted-foreground">
              {data.suggestedSlotLabel}
            </span>
            <span className="mt-1 text-caption text-muted-foreground">
              Gợi ý từ khung giờ đã cấu hình
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedOption("custom")}
            aria-pressed={selectedOption === "custom"}
            className={[
              "flex min-h-touch cursor-pointer flex-col items-start justify-center rounded-control border p-4 text-left transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              selectedOption === "custom"
                ? "border-primary bg-primary-soft text-brand-dark"
                : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
            ].join(" ")}
          >
            <span className="text-body font-semibold">Chọn giờ khác</span>
            <span className="mt-1 text-caption text-muted-foreground">
              Tự chọn ngày và giờ đăng mong muốn
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedOption("now")}
            aria-pressed={selectedOption === "now"}
            className={[
              "flex min-h-touch cursor-pointer flex-col items-start justify-center rounded-control border p-4 text-left transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              selectedOption === "now"
                ? "border-primary bg-primary-soft text-brand-dark"
                : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
            ].join(" ")}
          >
            <span className="text-body font-semibold">Đăng ngay</span>
            <span className="mt-1 text-caption text-muted-foreground">
              Đăng ngay sau khi bài đã được duyệt
            </span>
          </button>
        </div>

        {selectedOption === "custom" && (
          <div className="mt-4 max-w-sm">
            <Field
              id="custom-schedule-datetime"
              label="Ngày và giờ đăng"
              inputProps={{
                type: "datetime-local",
                value: customDateTime,
                onChange: (event) => setCustomDateTime(event.target.value),
              }}
            />
          </div>
        )}

        <div className="mt-4">
          <label
            htmlFor="sync-channels"
            className={[
              "flex min-h-touch cursor-pointer items-center gap-3 rounded-control border px-4 py-3 text-body font-semibold transition-colors",
              syncChannels
                ? "border-primary bg-primary-soft text-brand-dark"
                : "border-input bg-surface text-foreground",
            ].join(" ")}
          >
            <input
              id="sync-channels"
              type="checkbox"
              checked={syncChannels}
              onChange={(event) => setSyncChannels(event.target.checked)}
              className="h-5 w-5 accent-primary"
            />
            <span>Đăng cùng lúc lên Facebook và Instagram</span>
          </label>
        </div>

        {scheduledNotice && (
          <div className="mt-4">
            <Notice
              tone="ok"
              title={scheduledNotice}
              description={
                syncChannels
                  ? "Kênh áp dụng: Facebook và Instagram cùng lúc."
                  : "Kênh áp dụng: từng kênh riêng lẻ."
              }
            />
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <Button variant="primary" onClick={handleScheduleSubmit}>
            {selectedOption === "now" ? "Đăng ngay" : "Hẹn giờ đăng"}
          </Button>
        </div>
      </Card>

      <Card
        title={data.monthLabel}
        description="Bấm vào một ngày trên lịch để xem danh sách bài của ngày đó."
      >
        <div className="mb-4 flex flex-wrap gap-2">
          <Badge tone="waiting" icon="⏳" label="Chờ duyệt" />
          <Badge tone="ok" icon="✓" label="Đã duyệt / Đã lên lịch / Đã đăng" />
          <Badge tone="action" icon="!" label="Cần sửa / Lỗi" />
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
            const postsForDay = data.posts.filter((post) => post.day === day);
            const tone = getDayTone(postsForDay);
            const isSelected = selectedDay === day;

            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                aria-pressed={isSelected}
                className={[
                  "flex min-h-[52px] cursor-pointer flex-col items-center justify-center rounded-control border px-2 py-2 text-body font-semibold transition-colors",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  tone
                    ? DAY_TONE_CLASSES[tone]
                    : "border-border bg-surface text-foreground hover:border-primary",
                  isSelected ? "ring-2 ring-ring ring-offset-1" : "",
                ].join(" ")}
              >
                <span>{day}</span>
                {postsForDay.length > 0 && (
                  <span className="text-caption font-normal">
                    {postsForDay.length} bài
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-6 border-t border-border pt-6">
          <h3 className="text-section font-semibold text-foreground">
            {`Bài viết ngày ${String(selectedDay).padStart(2, "0")}/12/2026`}
          </h3>

          {selectedDayPosts.length === 0 ? (
            <p className="mt-2 text-body text-muted-foreground">
              Chưa có bài viết nào được xếp vào ngày này.
            </p>
          ) : (
            <div className="mt-4 flex flex-col gap-3">
              {selectedDayPosts.map((post) => (
                <div
                  key={post.id}
                  className="flex flex-col gap-3 rounded-control border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-body font-semibold text-foreground">
                      {post.title}
                    </p>
                    <p className="mt-1 text-caption text-muted-foreground">
                      {post.timeLabel} · {post.channels}
                    </p>
                  </div>
                  <Badge
                    status={post.status}
                    context={{
                      actorName: post.actorName,
                      scheduledAtLabel: post.scheduledAtLabel,
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
