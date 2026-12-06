"use client";

import { useState, type ReactNode } from "react";
import { Badge, Button, Card, Notice } from "@/components/ui";
import type { DemoSettings } from "../../_demo/data";

interface SettingsTabsProps {
  data: DemoSettings;
  /** Hồ sơ doanh nghiệp (thay 2 tab Giọng văn và Nhóm khách, Long đồng ý 06/12/2026). */
  profileContent: ReactNode;
}

type SettingsTabKey = "profile" | "channels" | "members";

const TABS: readonly { key: SettingsTabKey; label: string }[] = [
  { key: "profile", label: "Hồ sơ doanh nghiệp" },
  { key: "channels", label: "Facebook & Instagram" },
  { key: "members", label: "Người trong nhóm" },
];

export function SettingsTabs({ data, profileContent }: SettingsTabsProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabKey>("profile");
  const [reconnectedIds, setReconnectedIds] = useState<Record<string, boolean>>(
    {},
  );
  const [saved, setSaved] = useState<boolean>(false);

  function handleReconnect(channelId: string) {
    setReconnectedIds((prev) => ({ ...prev, [channelId]: true }));
    setSaved(false);
  }

  function handleSave() {
    setSaved(true);
  }

  return (
    <div className="flex flex-col gap-6">
      <div
        role="tablist"
        aria-label="Mục cài đặt thương hiệu"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {TABS.map((tab) => {
          const isActive = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setActiveTab(tab.key);
                setSaved(false);
              }}
              className={[
                "flex min-h-touch cursor-pointer items-center justify-center rounded-control border px-4 py-2 text-body font-semibold transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                isActive
                  ? "border-primary bg-primary-soft text-brand-dark"
                  : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
              ].join(" ")}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "profile" && profileContent}

      {activeTab === "channels" && (
        <Card title="Kết nối Facebook & Instagram">
          <div className="flex flex-col gap-4">
            {data.channels.map((channel) => {
              const isConnected =
                channel.connected || Boolean(reconnectedIds[channel.id]);

              if (isConnected) {
                return (
                  <div
                    key={channel.id}
                    className="flex flex-col gap-3 rounded-control border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-body font-semibold text-foreground">
                        {channel.name}
                      </p>
                      <p className="mt-1 text-caption text-muted-foreground">
                        {channel.accountLabel}
                      </p>
                    </div>
                    <Badge tone="ok" icon="✓" label="Đã kết nối" />
                  </div>
                );
              }

              return (
                <Notice
                  key={channel.id}
                  tone="action"
                  title={`Mất kết nối — ${channel.name}`}
                  description={`${channel.accountLabel} cần đăng nhập lại để tiếp tục đăng bài tự động.`}
                  action={
                    <Button
                      variant="secondary"
                      onClick={() => handleReconnect(channel.id)}
                    >
                      Đăng nhập lại
                    </Button>
                  }
                />
              );
            })}
          </div>
        </Card>
      )}

      {activeTab === "members" && (
        <Card title="Người trong nhóm">
          <div className="flex flex-col gap-3">
            {data.members.map((member) => (
              <div
                key={member.id}
                className="flex flex-col gap-3 rounded-control border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-body font-semibold text-foreground">
                    {member.name}
                  </p>
                  <p className="mt-1 text-caption text-muted-foreground">
                    {member.note}
                  </p>
                </div>
                <Badge
                  tone={member.role === "Người duyệt" ? "ok" : "draft"}
                  icon={member.role === "Người duyệt" ? "✓" : "✎"}
                  label={member.role}
                />
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Tab Hồ sơ doanh nghiệp có nút lưu/xác nhận riêng; nút này chỉ cho các tab còn lại. */}
      {activeTab !== "profile" && saved && (
        <Notice
          tone="ok"
          title="Đã lưu thay đổi"
          description="Các thiết lập của thương hiệu đã được ghi nhận."
        />
      )}

      {activeTab !== "profile" && (
        <div className="flex justify-end">
          <Button variant="primary" onClick={handleSave}>
            Lưu thay đổi
          </Button>
        </div>
      )}
    </div>
  );
}
