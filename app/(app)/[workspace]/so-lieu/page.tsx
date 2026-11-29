import Link from "next/link";
import { Suspense } from "react";
import { Card, Notice } from "@/components/ui";
import {
  DEMO_DEFAULT_WORKSPACE,
  getMetrics,
  isDemoWorkspace,
} from "../_demo/data";

async function MetricsBody({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  const activeWorkspace = isDemoWorkspace(workspace)
    ? workspace
    : DEMO_DEFAULT_WORKSPACE;
  const data = getMetrics(activeWorkspace);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-page font-semibold text-foreground">
          Bài đã đăng được bao nhiêu người xem?
        </h1>
        <p className="mt-2 text-body text-muted-foreground">
          Tổng hợp kết quả tiếp cận và tương tác cho {data.workspaceName}.
        </p>
        <p className="mt-1 text-caption text-muted-foreground">
          Mẫu giao diện, chưa nối dữ liệu thật
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {data.cards.map((card) => (
          <Card key={card.id}>
            <p className="text-body font-semibold text-muted-foreground">
              {card.label}
            </p>
            <p className="mt-3 text-page font-semibold text-foreground">
              {card.value}
            </p>
          </Card>
        ))}
      </div>

      <Notice
        tone="draft"
        title="Chưa có dữ liệu bài đã đăng"
        description="Khi có bài được đăng lên Facebook hoặc Instagram, số liệu thật sẽ hiển thị tại đây. Mẫu giao diện không hiển thị số liệu giả."
      />

      <div className="flex justify-start">
        <Link
          href={`/${activeWorkspace}/tao-noi-dung`}
          className="inline-flex min-h-[60px] items-center justify-center gap-2 rounded-control bg-primary px-6 py-3 text-body font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          ＋ Tạo bài mới
        </Link>
      </div>
    </div>
  );
}

export default function MetricsPage({
  params,
}: PageProps<"/[workspace]/so-lieu">) {
  return (
    <Suspense
      fallback={<div className="min-h-[200px] rounded-card bg-surface" />}
    >
      <MetricsBody params={params} />
    </Suspense>
  );
}
