import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";

export const metadata: Metadata = {
  title: "Chính sách bảo mật — PostPilot",
  description:
    "Chính sách bảo mật của PostPilot, bản demo cho cuộc thi Greenwich Industry Challenge do đội Busi Buggers phát triển.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      title="Chính sách bảo mật"
      subtitle="Cách PostPilot thu thập, sử dụng, lưu trữ và xóa dữ liệu của người dùng."
      updatedAt="06/12/2026"
      currentPath="/chinh-sach-bao-mat"
    >
      <section className="flex flex-col gap-2">
        <h2 className="text-section font-semibold text-foreground">
          1. Phạm vi áp dụng
        </h2>
        <p className="text-body text-foreground">
          Chính sách bảo mật này áp dụng cho sản phẩm PostPilot — bản demo phục
          vụ cuộc thi Greenwich Industry Challenge do đội Busi Buggers phát
          triển.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-section font-semibold text-foreground">
          2. Dữ liệu chúng tôi thu thập
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-body text-foreground">
          <li>
            <strong>Email tài khoản:</strong> dùng để đăng nhập và xác định
            quyền truy cập trong ứng dụng.
          </li>
          <li>
            <strong>Nội dung và tệp phương tiện:</strong> văn bản bài viết, hình
            ảnh và video do người dùng tải lên để soạn thảo, duyệt và đăng bài.
          </li>
          <li>
            <strong>Mã truy cập nền tảng liên kết:</strong> mã truy cập (token)
            của Facebook Page, Instagram và TikTok khi người dùng chủ động kết
            nối; các mã này được lưu trữ ở dạng đã mã hóa.
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-section font-semibold text-foreground">
          3. Mục đích sử dụng dữ liệu
        </h2>
        <p className="text-body text-foreground">
          Dữ liệu chỉ được sử dụng cho mục đích soạn, kiểm tra, duyệt và đăng
          bài lên các nền tảng mạng xã hội theo đúng yêu cầu của người dùng. Đội
          Busi Buggers không bán dữ liệu người dùng và không chia sẻ dữ liệu cho
          bên thứ ba vì mục đích quảng cáo hay thương mại.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-section font-semibold text-foreground">
          4. Nơi lưu trữ dữ liệu
        </h2>
        <p className="text-body text-foreground">
          Dữ liệu tài khoản, nội dung, tệp ảnh/video và mã truy cập đã mã hóa
          được lưu trữ và vận hành trên hạ tầng của Supabase và Vercel.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-section font-semibold text-foreground">
          5. Cách xóa dữ liệu và ngắt kết nối
        </h2>
        <p className="text-body text-foreground">
          Người dùng có thể yêu cầu ngắt kết nối tài khoản mạng xã hội hoặc xóa
          toàn bộ dữ liệu liên quan (email tài khoản, bài viết, ảnh/video và mã
          truy cập đã lưu) bất kỳ lúc nào.
        </p>
        <p className="text-body text-foreground">
          Để gửi yêu cầu xóa dữ liệu hoặc ngắt kết nối, vui lòng liên hệ đội qua
          email của đội (<strong>busibuggers</strong>) hoặc nhắn tin trực tiếp
          qua trang Instagram <strong>@busibuggers</strong>.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-section font-semibold text-foreground">
          6. Liên kết liên quan
        </h2>
        <p className="text-body text-foreground">
          Khi sử dụng dịch vụ, người dùng đồng thời tuân theo{" "}
          <Link
            href="/dieu-khoan"
            className="font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            Điều khoản sử dụng
          </Link>{" "}
          của PostPilot.
        </p>
      </section>
    </LegalPageShell>
  );
}
