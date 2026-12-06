import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";

export const metadata: Metadata = {
  title: "Điều khoản sử dụng — PostPilot",
  description:
    "Điều khoản sử dụng của PostPilot, bản demo cho cuộc thi Greenwich Industry Challenge do đội Busi Buggers phát triển.",
};

export default function TermsOfServicePage() {
  return (
    <LegalPageShell
      title="Điều khoản sử dụng"
      subtitle="Áp dụng cho người dùng truy cập và sử dụng sản phẩm PostPilot."
      updatedAt="06/12/2026"
      currentPath="/dieu-khoan"
    >
      <section className="flex flex-col gap-2">
        <h2 className="text-section font-semibold text-foreground">
          1. Mục đích dịch vụ
        </h2>
        <p className="text-body text-foreground">
          PostPilot là sản phẩm bản demo phục vụ cuộc thi Greenwich Industry
          Challenge do đội Busi Buggers phát triển. Dịch vụ hỗ trợ người dùng
          soạn thảo, kiểm tra, duyệt và đăng nội dung lên các nền tảng mạng xã
          hội được liên kết gồm Facebook Page, Instagram và TikTok.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-section font-semibold text-foreground">
          2. Trách nhiệm về nội dung và bản quyền
        </h2>
        <p className="text-body text-foreground">
          Người dùng chịu hoàn toàn trách nhiệm đối với mọi bài viết, chú thích,
          hình ảnh và video được tải lên hoặc đăng thông qua PostPilot. Khi tải
          lên tệp phương tiện, người dùng xác nhận mình sở hữu hoặc có đầy đủ
          quyền sử dụng hợp pháp đối với hình ảnh, video và nội dung đó.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-section font-semibold text-foreground">
          3. Tuân thủ chính sách nền tảng
        </h2>
        <p className="text-body text-foreground">
          Người dùng không được sử dụng PostPilot để soạn, lưu trữ hoặc đăng nội
          dung vi phạm pháp luật hay vi phạm điều khoản sử dụng, tiêu chuẩn cộng
          đồng của Facebook, Instagram, TikTok hoặc các nền tảng liên kết khác.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-section font-semibold text-foreground">
          4. Tính chất bản demo và miễn trừ cam kết
        </h2>
        <p className="text-body text-foreground">
          PostPilot là phiên bản demo phục vụ cuộc thi và được cung cấp theo
          hiện trạng. Đội Busi Buggers không đưa ra cam kết về tính sẵn sàng
          liên tục, không có lỗi kỹ thuật hoặc mức độ phù hợp cho nhu cầu vận
          hành thương mại thực tế.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-section font-semibold text-foreground">
          5. Quyền thay đổi và ngừng dịch vụ
        </h2>
        <p className="text-body text-foreground">
          Đội Busi Buggers có quyền cập nhật, tạm ngưng hoặc ngừng cung cấp dịch
          vụ PostPilot bất kỳ lúc nào để bảo trì, điều chỉnh kỹ thuật hoặc khi
          kết thúc giai đoạn trình diễn cuộc thi.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-section font-semibold text-foreground">
          6. Bảo vệ dữ liệu cá nhân
        </h2>
        <p className="text-body text-foreground">
          Thông tin về dữ liệu thu thập, nơi lưu trữ và cách yêu cầu xóa dữ liệu
          được trình bày chi tiết tại{" "}
          <Link
            href="/chinh-sach-bao-mat"
            className="font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            Chính sách bảo mật
          </Link>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
