"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  DEMO_PENDING_APPROVAL_COUNT,

} from "../_demo/data";

import { signOut } from "@/app/dang-nhap/actions";

interface WorkspaceNavProps {
  workspace: string;
  workspaces: { slug: string; name: string }[];
}

interface NavItem {
  label: string;
  href: string;
  badgeCount?: number;
}

export function WorkspaceNav({ workspace, workspaces }: WorkspaceNavProps) {
  const pathname = usePathname();
  const router = useRouter();

  const navItems: NavItem[] = [
    { label: "＋ Tạo bài mới", href: `/${workspace}/tao-noi-dung` },
    {
      label: "Chờ duyệt",
      href: `/${workspace}/duyet`,
      badgeCount: DEMO_PENDING_APPROVAL_COUNT,
    },
    { label: "Lịch đăng", href: `/${workspace}/lich` },
    { label: "Kết quả", href: `/${workspace}/so-lieu` },
    { label: "Cài đặt", href: `/${workspace}/cai-dat` },
  ];

  function handleWorkspaceChange(nextSlug: string) {
    const prefix = `/${workspace}`;
    if (pathname.startsWith(`${prefix}/`)) {
      const subPath = pathname.slice(prefix.length);
      router.push(`/${nextSlug}${subPath}`);
      return;
    }
    router.push(`/${nextSlug}/tao-noi-dung`);
  }

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-surface">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="font-display text-section font-bold text-brand-dark">
              PostPilot
            </span>
            <span className="text-caption text-muted-foreground">
              Quản lý nội dung
            </span>
          </div>

          <div className="flex items-center gap-3">
            <label
              htmlFor="workspace-select"
              className="text-caption font-semibold text-foreground"
            >
              Thương hiệu
            </label>
            <select
              id="workspace-select"
              value={workspace}
              onChange={(event) => handleWorkspaceChange(event.target.value)}
              className="min-h-[52px] rounded-control border border-input bg-surface px-3 text-body text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {workspaces.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
            <form action={signOut}><button type="submit" className="min-h-[52px] px-3">Đăng xuất</button></form>
          </div>
        </div>

        <nav aria-label="Điều hướng chính" className="flex flex-wrap items-center gap-1">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={[
                  "flex min-h-[52px] items-center gap-2 rounded-control px-3 text-body transition-colors",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  isActive
                    ? "bg-primary-soft font-semibold text-brand-dark"
                    : "text-foreground hover:bg-primary-soft",
                ].join(" ")}
              >
                <span>{item.label}</span>
                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span className="rounded-full bg-state-waiting-bg px-2.5 py-0.5 text-caption font-semibold text-state-waiting">
                    {item.badgeCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
