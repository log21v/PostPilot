"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "@/app/dang-nhap/actions";
import type { MembershipRole } from "@/lib/types/db";

interface WorkspaceNavProps {
  workspace: string;
  workspaces: { slug: string; name: string }[];
  pendingApprovalCount?: number;
  /** Long 07/12: Biên tập viên chỉ viết bài và xem kế hoạch; Cài đặt, Kết quả chỉ Admin thấy. */
  isAdmin?: boolean;
  userName?: string;
  userRole?: MembershipRole;
}

const HEADER_ROLE_LABELS: Record<MembershipRole, string> = {
  admin: "Admin",
  editor: "BTV (Biên tập viên)",
  reviewer: "Người duyệt",
  specialist: "Chuyên gia",
};

interface NavItem {
  label: string;
  href: string;
  badgeCount?: number;
}

export function WorkspaceNav({
  workspace,
  workspaces,
  pendingApprovalCount = 0,
  isAdmin = false,
  userName,
  userRole,
}: WorkspaceNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const roleLabel = userRole ? HEADER_ROLE_LABELS[userRole] : null;

  const navItems: NavItem[] = [
    { label: "Tạo bài mới", href: `/${workspace}/tao-noi-dung` },
    {
      label: "Quản lý nội dung",
      href: `/${workspace}/duyet`,
      badgeCount: pendingApprovalCount,
    },
    { label: "Kế hoạch", href: `/${workspace}/lich` },
    ...(isAdmin
      ? [
          { label: "Kết quả", href: `/${workspace}/so-lieu` },
          { label: "Cài đặt", href: `/${workspace}/cai-dat` },
        ]
      : []),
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
      <div className="mx-auto flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-1 sm:px-4 lg:h-14 lg:flex-nowrap lg:py-0">
        {/* Bên trái: logo gọn */}
        <Link
          href={`/${workspace}/tao-noi-dung`}
          className="shrink-0 font-display text-page font-bold leading-none text-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
                  "inline-flex min-h-touch shrink-0 items-center gap-1.5 whitespace-nowrap rounded-control px-2.5 text-body transition-colors",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  isActive
                    ? "bg-primary-soft font-semibold text-brand-dark"
                    : "font-medium text-foreground hover:bg-primary-soft",
                ].join(" ")}
              >
                <span>{item.label}</span>
                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span className="rounded-full bg-state-waiting-bg px-2 py-0.5 text-caption font-semibold leading-none text-state-waiting">
                    {item.badgeCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bên phải: chọn thương hiệu, người đăng nhập và đăng xuất */}
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <label htmlFor="workspace-select" className="sr-only">
            Thương hiệu
          </label>
          <select
            id="workspace-select"
            aria-label="Thương hiệu"
            value={workspace}
            onChange={(event) => handleWorkspaceChange(event.target.value)}
            className="min-h-touch max-w-[10rem] rounded-control border border-input bg-surface px-2 text-caption font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:max-w-[12rem]"
          >
            {workspaces.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
          {userName && (
            <div
              className="flex min-w-0 max-w-[9rem] items-center gap-1.5 sm:max-w-[15rem]"
              title={roleLabel ? `${userName} (${roleLabel})` : userName}
            >
              <span className="truncate text-caption font-medium text-foreground">
                {userName}
              </span>
              {roleLabel && (
                <span
                  className={[
                    "hidden shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-caption font-medium leading-none sm:inline-flex",
                    isAdmin
                      ? "bg-primary-soft text-brand-dark"
                      : "bg-state-draft-bg text-state-draft",
                  ].join(" ")}
                >
                  {roleLabel}
                </span>
              )}
            </div>
          )}
          <form action={signOut}>
            <button
              type="submit"
              className="inline-flex min-h-touch cursor-pointer items-center whitespace-nowrap rounded-control px-2 text-caption font-medium text-muted-foreground transition-colors hover:bg-primary-soft hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Đăng xuất
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
