"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { DEMO_PENDING_APPROVAL_COUNT } from "../_demo/data";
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
    { label: "Tạo bài mới", href: `/${workspace}/tao-noi-dung` },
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
    <header className="sticky top-0 z-30 border-b border-border bg-surface">
      <div className="mx-auto flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-1.5 sm:px-5 lg:h-16 lg:flex-nowrap lg:py-0">
        {/* Bên trái: logo gọn */}
        <Link
          href={`/${workspace}/tao-noi-dung`}
          className="shrink-0 font-display text-section font-bold leading-none text-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          PostPilot
        </Link>

        {/* Ở giữa: menu 1 hàng mỏng (màn hẹp cuộn ngang gọn bên dưới) */}
        <nav
          aria-label="Điều hướng chính"
          className="order-3 flex w-full items-center gap-1 overflow-x-auto pb-0.5 lg:order-none lg:w-auto lg:flex-1 lg:justify-center lg:pb-0"
        >
          {navItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={[
                  "inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-control px-3 text-caption transition-colors",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  isActive
                    ? "bg-primary-soft font-semibold text-brand-dark"
                    : "font-medium text-foreground hover:bg-primary-soft",
                ].join(" ")}
              >
                <span>{item.label}</span>
                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span className="rounded-full bg-state-waiting-bg px-2 py-0.5 text-xs font-semibold leading-none text-state-waiting">
                    {item.badgeCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bên phải: chọn thương hiệu và đăng xuất */}
        <div className="flex shrink-0 items-center gap-2">
          <label htmlFor="workspace-select" className="sr-only">
            Thương hiệu
          </label>
          <select
            id="workspace-select"
            aria-label="Thương hiệu"
            value={workspace}
            onChange={(event) => handleWorkspaceChange(event.target.value)}
            className="h-10 max-w-[13rem] rounded-control border border-input bg-surface px-2.5 text-caption font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {workspaces.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
          <form action={signOut}>
            <button
              type="submit"
              className="inline-flex h-10 cursor-pointer items-center whitespace-nowrap rounded-control px-2.5 text-caption font-medium text-muted-foreground transition-colors hover:bg-primary-soft hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Đăng xuất
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
