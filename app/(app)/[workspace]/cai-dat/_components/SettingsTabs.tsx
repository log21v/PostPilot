"use client";

import { useState } from "react";
import { Badge, Button, Card, Notice } from "@/components/ui";
import type { DemoSettings } from "../../_demo/data";

interface SettingsTabsProps {
  data: DemoSettings;
}

type SettingsTabKey = "tone" | "groups" | "channels" | "members";

const TABS: readonly { key: SettingsTabKey; label: string }[] = [
  { key: "tone", label: "Giọng văn" },
  { key: "groups", label: "Nhóm khách" },
  { key: "channels", label: "Facebook & Instagram" },
  { key: "members", label: "Người trong nhóm" },
];

export function SettingsTabs({ data }: SettingsTabsProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabKey>("tone");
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
                "flex min-h-[52px] cursor-pointer items-center justify-center rounded-control border px-4 py-3 text-body font-semibold transition-colors",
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

      {activeTab === "tone" && (
        <Card title="Giọng văn thương hiệu">
          <div className="flex flex-col gap-5">
            <div>
              <p className="text-body font-semibold text-foreground">Xưng hô</p>
              <p className="mt-1 text-body text-muted-foreground">
                {data.addressing}
              </p>
            </div>

            <div>
              <p className="text-body font-semibold text-foreground">
                Quy tắc viết
              </p>
              <ul className="mt-2 flex flex-col gap-2">
                {data.writingRules.map((rule) => (
                  <li
                    key={rule}
                    className="rounded-control border border-border bg-background px-4 py-3 text-body text-foreground"
                  >
                    {rule}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-body font-semibold text-foreground">
                Từ không bao giờ được dùng
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {data.forbiddenWords.map((word) => (
                  <Badge key={word} tone="action" icon="!" label={word} />
                ))}
              </div>
            </div>

            <div>
              <p className="text-body font-semibold text-foreground">
                Lời kêu gọi mặc định cuối bài
              </p>
              <p className="mt-1 text-body text-muted-foreground">
                {data.defaultCta}
              </p>
            </div>
          </div>
        </Card>
      )}

      {activeTab === "groups" && (
        <Card title="Danh sách nhóm khách">
          <div className="flex flex-col gap-3">
            {data.customerGroups.map((group) => (
              <div
                key={group.id}
                className="rounded-control border border-border bg-background p-4"
              >
                <p className="text-body font-semibold text-foreground">
                  {group.name}
                </p>
                <p className="mt-1 text-caption text-muted-foreground">
                  {group.criteria}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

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

      {saved && (
        <Notice
          tone="ok"
          title="Đã lưu (bản mẫu)"
          description="Thay đổi chỉ được giữ tạm trong phiên xem này, chưa nối dữ liệu thật."
        />
      )}

      <div className="flex justify-end">
        <Button variant="primary" onClick={handleSave}>
          Lưu thay đổi
        </Button>
      </div>
    </div>
  );
}
