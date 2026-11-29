import { Notice } from "@/components/ui";

export default function SchedulePage() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-page font-semibold text-foreground">
          Lịch đăng
        </h1>
        <p className="mt-2 text-body text-muted-foreground">
          Xem các bài đã lên lịch theo ngày.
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
