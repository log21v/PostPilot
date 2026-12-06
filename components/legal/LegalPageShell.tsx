import type { ReactNode } from "react";
import Link from "next/link";
import { Card } from "@/components/ui";

interface LegalPageShellProps {
  title: string;
  subtitle: string;
  updatedAt: string;
  currentPath: "/dieu-khoan" | "/chinh-sach-bao-mat";
  children: ReactNode;
}

export function LegalPageShell({
  title,
  subtitle,
  updatedAt,
  currentPath,
  children,
}: LegalPageShellProps) {
  const isTerms = currentPath === "/dieu-khoan";

  return (
    <div className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              href="/dang-nhap"
              className="font-display text-page font-bold text-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              PostPilot
            </Link>
            <p className="mt-0.5 text-caption text-muted-foreground">
              Bản demo cho cuộc thi Greenwich Industry Challenge · Đội Busi Buggers
            </p>
          </div>

          <nav aria-label="Trang pháp lý" className="flex flex-wrap items-center gap-2">
            <Link
              href="/dieu-khoan"
              aria-current={isTerms ? "page" : undefined}
              className={
                isTerms
                  ? "inline-flex min-h-touch items-center rounded-control border border-primary bg-primary-soft px-3.5 py-1.5 text-caption font-semibold text-primary"
                  : "inline-flex min-h-touch items-center rounded-control border border-border bg-surface px-3.5 py-1.5 text-caption font-medium text-foreground transition-colors hover:border-primary hover:bg-primary-soft"
              }
            >
              Điều khoản sử dụng
            </Link>
            <Link
              href="/chinh-sach-bao-mat"
              aria-current={!isTerms ? "page" : undefined}
              className={
                !isTerms
                  ? "inline-flex min-h-touch items-center rounded-control border border-primary bg-primary-soft px-3.5 py-1.5 text-caption font-semibold text-primary"
                  : "inline-flex min-h-touch items-center rounded-control border border-border bg-surface px-3.5 py-1.5 text-caption font-medium text-foreground transition-colors hover:border-primary hover:bg-primary-soft"
              }
            >
              Chính sách bảo mật
            </Link>
          </nav>
        </header>

        <main>
          <Card className="p-6 sm:p-8">
            <div className="border-b border-border pb-4">
              <h1 className="text-page font-bold text-foreground">{title}</h1>
              <p className="mt-1.5 text-body text-muted-foreground">{subtitle}</p>
              <p className="mt-2 text-caption text-muted-foreground">
                Cập nhật lần cuối: {updatedAt}
              </p>
            </div>

            <div className="mt-6 flex flex-col gap-6 text-body text-foreground">
              {children}
            </div>
          </Card>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-caption text-muted-foreground">
          <p>PostPilot — Bản demo cuộc thi Greenwich Industry Challenge (Đội Busi Buggers).</p>
          <div className="flex items-center gap-4">
            <Link
              href={isTerms ? "/chinh-sach-bao-mat" : "/dieu-khoan"}
              className="font-medium text-primary underline-offset-4 hover:text-primary-hover hover:underline"
            >
              {isTerms ? "Xem Chính sách bảo mật" : "Xem Điều khoản sử dụng"}
            </Link>
            <Link
              href="/dang-nhap"
              className="font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Đăng nhập
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
