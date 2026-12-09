"use client";

import { useState, type ReactNode } from "react";

interface SettingsTabsProps {
  /** Hồ sơ doanh nghiệp (thay 2 tab Giọng văn và Nhóm khách, Long đồng ý 06/12/2026). */
  profileContent: ReactNode;
  /** Long 07/12 (#8): tab Người trong nhóm làm thật (thay dữ liệu mẫu). */
  membersContent: ReactNode;
  /** Tab "Kết nối nền tảng" (Facebook, Instagram, TikTok) đọc trạng thái thật. */
  channelsContent: ReactNode;
}

type SettingsTabKey = "profile" | "channels" | "members";

const TABS: readonly { key: SettingsTabKey; label: string }[] = [
  { key: "profile", label: "Hồ sơ doanh nghiệp" },
  { key: "channels", label: "Kết nối nền tảng" },
  { key: "members", label: "Người trong nhóm" },
];

export function SettingsTabs({ profileContent, membersContent, channelsContent }: SettingsTabsProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabKey>("profile");

  return (
    <div className="flex flex-col gap-5">
      <div
        role="tablist"
        aria-label="Mục cài đặt thương hiệu"
        className="flex flex-wrap items-center gap-1 border-b border-border"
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
              }}
              className={[
                "inline-flex min-h-touch cursor-pointer items-center gap-2 border-b-2 px-3.5 text-body transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                isActive
                  ? "border-primary font-semibold text-brand-dark"
                  : "border-transparent font-medium text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "profile" && profileContent}

      {activeTab === "channels" && channelsContent}

      {activeTab === "members" && membersContent}
    </div>
  );
}
