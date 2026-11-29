import { Notice } from "@/components/ui";

export default function MetricsPage() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-page font-semibold text-foreground">
          Kết quả
        </h1>
        <p className="mt-2 text-body text-muted-foreground">
          Xem kết quả tiếp cận và tương tác của bài đã đăng.
        </p>
      </header>

      <Notice
        tone="draft"
        title="Mẫu giao diện"
        description="Màn hình này sẽ được hoàn thiện ở bước tiếp theo."
      />
    </div>
  );
}
