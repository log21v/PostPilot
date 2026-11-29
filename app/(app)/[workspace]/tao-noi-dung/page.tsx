import { Notice } from "@/components/ui";

export default function CreateContentPage() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-page font-semibold text-foreground">
          Tạo bài mới
        </h1>
        <p className="mt-2 text-body text-muted-foreground">
          Soạn nội dung từ nguồn thông tin có sẵn và chuẩn bị gửi duyệt.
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
