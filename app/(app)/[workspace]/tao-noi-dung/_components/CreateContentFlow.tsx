"use client";

import { useState } from "react";
import { Badge, Button, Card, Field, Notice } from "@/components/ui";
import type { CreateMode, DemoCreateFlow } from "../../_demo/data";

interface CreateContentFlowProps {
  data: DemoCreateFlow;
}

export function CreateContentFlow({ data }: CreateContentFlowProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [mode, setMode] = useState<CreateMode>(data.defaultMode);
  const [sourceText, setSourceText] = useState<string>(data.defaultSourceValue);
  const [channels, setChannels] = useState<{
    facebook: boolean;
    instagram: boolean;
  }>({
    facebook: true,
    instagram: true,
  });
  const [showAllPoints, setShowAllPoints] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);

  const visiblePoints = showAllPoints
    ? data.keyPoints
    : data.keyPoints.slice(0, 4);

  function handleToggleChannel(key: "facebook" | "instagram") {
    setChannels((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function handleNextStep() {
    setSubmitted(false);
    setStep(2);
  }

  function handleBack() {
    setSubmitted(false);
    setStep(1);
  }

  function handleConfirmWrite() {
    setSubmitted(true);
  }

  if (step === 1) {
    return (
      <div className="flex flex-col gap-6">
        <Card title="Bạn muốn đăng gì?">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode("news")}
              aria-pressed={mode === "news"}
              className={[
                "flex min-h-[52px] cursor-pointer flex-col items-start justify-center rounded-control border p-4 text-left transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                mode === "news"
                  ? "border-primary bg-primary-soft text-brand-dark"
                  : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
              ].join(" ")}
            >
              <span className="text-body font-semibold">
                Báo tin mới (viết đúng theo bài gốc)
              </span>
              <span className="mt-1 text-caption text-muted-foreground">
                Giữ sát thông tin, ngày công bố và nguồn chính thức.
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMode("promo")}
              aria-pressed={mode === "promo"}
              className={[
                "flex min-h-[52px] cursor-pointer flex-col items-start justify-center rounded-control border p-4 text-left transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                mode === "promo"
                  ? "border-primary bg-primary-soft text-brand-dark"
                  : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
              ].join(" ")}
            >
              <span className="text-body font-semibold">
                Quảng bá, khuyến mãi
              </span>
              <span className="mt-1 text-caption text-muted-foreground">
                Giới thiệu ưu đãi, thời gian áp dụng và cách đăng ký.
              </span>
            </button>
          </div>

          <div className="mt-6">
            <Field
              id="source-input"
              as="textarea"
              label={
                mode === "news"
                  ? "Link bài gốc hoặc nội dung muốn báo tin"
                  : "Nội dung muốn quảng bá, khuyến mãi"
              }
              hint="Mẫu giao diện đang điền sẵn nội dung minh họa theo thương hiệu."
              textareaProps={{
                rows: 4,
                value: sourceText,
                placeholder: data.sourcePlaceholder,
                onChange: (event) => setSourceText(event.target.value),
              }}
            />
          </div>

          <div className="mt-6">
            <p className="text-body font-semibold text-foreground">
              Chọn kênh sẽ đăng
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                htmlFor="channel-facebook"
                className={[
                  "flex min-h-[52px] cursor-pointer items-center gap-3 rounded-control border px-4 py-3 text-body font-semibold transition-colors",
                  channels.facebook
                    ? "border-primary bg-primary-soft text-brand-dark"
                    : "border-input bg-surface text-foreground",
                ].join(" ")}
              >
                <input
                  id="channel-facebook"
                  type="checkbox"
                  checked={channels.facebook}
                  onChange={() => handleToggleChannel("facebook")}
                  className="h-5 w-5 accent-primary"
                />
                <span>Facebook</span>
              </label>

              <label
                htmlFor="channel-instagram"
                className={[
                  "flex min-h-[52px] cursor-pointer items-center gap-3 rounded-control border px-4 py-3 text-body font-semibold transition-colors",
                  channels.instagram
                    ? "border-primary bg-primary-soft text-brand-dark"
                    : "border-input bg-surface text-foreground",
                ].join(" ")}
              >
                <input
                  id="channel-instagram"
                  type="checkbox"
                  checked={channels.instagram}
                  onChange={() => handleToggleChannel("instagram")}
                  className="h-5 w-5 accent-primary"
                />
                <span>Instagram</span>
              </label>
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <Button variant="primary" onClick={handleNextStep}>
              Viết bài giúp tôi
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-section font-semibold text-foreground">
          Kiểm tra nhanh trước khi viết
        </h2>
        <p className="mt-1 text-caption text-muted-foreground">
          Xem lại các ý chính rút ra và nhóm khách phù hợp trước khi tạo bản
          nháp.
        </p>
      </div>

      <Card
        title="Bài gốc nói gì?"
        description={`Đang hiển thị ${visiblePoints.length} trong ${data.keyPoints.length} ý chính.`}
      >
        <ul className="flex flex-col gap-3">
          {visiblePoints.map((point, index) => (
            <li
              key={point}
              className="rounded-control border border-border bg-background px-4 py-3 text-body text-foreground"
            >
              <span className="font-semibold text-brand-dark">
                Ý {index + 1}:{" "}
              </span>
              {point}
            </li>
          ))}
        </ul>

        <div className="mt-4">
          <Button
            variant="secondary"
            onClick={() => setShowAllPoints((prev) => !prev)}
          >
            {showAllPoints ? "Thu gọn còn 4 ý" : "Xem cả 9 ý"}
          </Button>
        </div>
      </Card>

      <Card title="Gửi riêng cho nhóm nào?">
        <div className="flex flex-col gap-3">
          {data.customerGroups.map((group) => (
            <div
              key={group.id}
              className="rounded-control border border-border bg-background p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-body font-semibold text-foreground">
                  {group.name}
                </p>
                <Badge
                  tone={group.tone}
                  icon={group.tone === "ok" ? "✓" : "⏳"}
                  label={group.status}
                />
              </div>
              <p className="mt-2 text-caption text-muted-foreground">
                {group.reason}
              </p>
              {group.expertReply && (
                <div className="mt-3 rounded-control border border-state-waiting-border bg-state-waiting-bg px-4 py-3 text-caption text-state-waiting">
                  <span className="font-semibold">Góp ý của người phụ trách: </span>
                  {group.expertReply}
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {submitted && (
        <Notice
          tone="ok"
          title="Đã ghi nhận yêu cầu viết bài"
          description="Mẫu giao diện đã ghi nhận lựa chọn của bạn trên trình duyệt, chưa nối dữ liệu thật."
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" onClick={handleBack}>
          Quay lại
        </Button>
        <Button variant="primary" onClick={handleConfirmWrite}>
          Đúng rồi, viết bài
        </Button>
      </div>
    </div>
  );
}
