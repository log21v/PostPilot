import { Notice } from "@/components/ui";

export default function ApprovalPage() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-page font-semibold text-foreground">
          Chờ duyệt
        </h1>
        <p className="mt-2 text-body text-muted-foreground">
          Xem lại bài đang chờ duyệt trước khi đăng.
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
