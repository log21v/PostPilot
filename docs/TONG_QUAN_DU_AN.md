# PostPilot hoạt động như thế nào?

Tài liệu này dành cho người mới muốn hiểu toàn bộ ý tưởng của PostPilot trong một lần đọc. **Các luồng bên dưới mô tả sản phẩm dự kiến; phần “Đã làm đến đâu?” cho biết mã hiện tại thực sự chạy được gì.**

## 1. PostPilot giải quyết việc gì?

Một nhóm quản lý nội dung cho nhiều thương hiệu thường phải đọc nguồn, chọn thông tin đáng tin, viết bài phù hợp từng kênh, xin duyệt và đăng đúng giờ. PostPilot gom những việc đó vào một web app. Mỗi thương hiệu có một `workspace` (không gian làm việc); bài, media, tài khoản kênh và thành viên sẽ gắn với workspace đó.

Ví dụ: người làm nội dung đưa một bài viết công khai vào PostPilot, chọn những dữ kiện muốn dùng, xem gợi ý cho các nhóm khách, rồi chuẩn bị bài Facebook và Instagram. Người duyệt kiểm tra, sau đó bài được lên lịch và đăng.

## 2. Người dùng thấy những màn nào?

| Màn | Việc của người dùng |
| --- | --- |
| Đăng nhập | Vào ứng dụng bằng tài khoản của mình |
| Tạo bài mới | Nhập nguồn, chọn dữ kiện và chuẩn bị nội dung |
| Chờ duyệt | Xem bản nháp, phản hồi hoặc duyệt |
| Lịch đăng | Xem và quản lý bài hẹn giờ |
| Kho media | Quản lý ảnh dùng cho bài |
| Số liệu | Xem kết quả bài đã đăng |
| Cài đặt | Quản lý thông tin thương hiệu và kết nối |

URL có dạng `/{workspace}/tao-noi-dung`, `/{workspace}/duyet`, v.v. Phần `workspace` xác định thương hiệu. Hiện nhiều màn mới là mẫu giao diện, nên thao tác trên màn chưa đồng nghĩa với việc dữ liệu đã được lưu.

## 3. Luồng tạo bài từ đầu đến cuối

```text
Nguồn URL hoặc văn bản
  → lấy và làm sạch nội dung
  → Gemini trích dữ kiện; người dùng chọn ý được phép dùng
  → Gemini đánh giá nhóm khách từ các dữ kiện đã chọn
  → tạo bản nháp theo kênh / nhóm khách
  → kiểm quy cách và kiểm nội dung
  → gửi duyệt → duyệt → lên lịch
  → cron gọi server → server kiểm điều kiện → Meta đăng bài
  → lưu kết quả → hiển thị số liệu
```

**Nguồn:** người dùng dán URL bài công khai hoặc văn bản. Với URL, server tải trang, giới hạn và làm sạch nội dung. Người dùng có thể sửa hoặc bổ sung thông tin nguồn. Chú thích và ngày được xử lý để dữ kiện có căn cứ.

**Dữ kiện:** Gemini trả về các ý lấy từ nguồn. Người dùng xem và chọn ý chính. Mục đích là để bản nháp sau này dựa trên thông tin có thể kiểm tra, thay vì để AI tự suy đoán.

**Nhóm khách:** Gemini đánh giá những nhóm khách nào phù hợp với các dữ kiện đã chọn. Người dùng xem nhận xét và có thể bổ sung ý kiến.

**Bản nháp và kiểm tra:** theo thiết kế, hệ thống sinh biến thể cho từng kênh và nhóm khách. Mã trong `lib/pipeline/generateVariants.ts` và `lib/checks/` đã chứa logic/schema cho bước này. Kiểm tra gồm quy cách nền tảng bằng code và các vấn đề nội dung, bằng chứng bằng Gemini. Kết quả là các cờ `block`, `review`, `info` để quyết định việc cần sửa hay cần người duyệt xem.

**Duyệt, lên lịch, đăng:** đây là quy trình dự kiến. Quy tắc quan trọng là chỉ bài đã duyệt mới được đăng; server phải kiểm lại trạng thái và nội dung lúc thực hiện. Job theo lịch gọi `POST /api/cron/publish`, sau đó phần server mới gửi lên Meta Graph API. Hiện các bước này **chưa được nối thành luồng đăng thật**.

## 4. Dữ liệu đi qua những đâu?

```text
Trình duyệt
  │ thao tác và hiển thị
  ▼
Next.js: trang + Server Actions + API route
  ├─ đọc/ghi Supabase Postgres (dữ liệu nghiệp vụ, khi đã nối)
  ├─ đọc/ghi Supabase Storage (ảnh, khi đã nối)
  ├─ gọi Gemini để xử lý nội dung
  └─ gọi Meta Graph API để đăng bài (theo thiết kế)
```

Giao diện trong `app/` hiển thị trang và nhận thao tác. Các hàm trong `actions.ts` chạy phía server, gọi mã nghiệp vụ ở `lib/`. Supabase dự kiến giữ dữ liệu và ảnh; schema được định nghĩa bằng các file SQL trong `supabase/migrations/`. Biến môi trường ở `.env.local` chứa cấu hình và khóa; khóa bí mật chỉ được dùng ở server.

**Lưu ý trạng thái hiện tại:** một số trang đang nhận dữ liệu từ `app/(app)/[workspace]/_demo/data.ts`. Dữ kiện và đánh giá nhóm khách của màn tạo bài được giữ trong bộ nhớ trang, chưa lưu DB. Tải lại trang có thể làm mất các lựa chọn này. Vì vậy hãy xem dữ liệu mẫu và dữ liệu thật là hai thứ khác nhau.

## 5. Các phần mã chịu trách nhiệm gì?

- `app/`: trang và điều hướng. `app/(app)/[workspace]/` là các màn của một thương hiệu. Trong Next.js, `(app)` là nhóm thư mục, không xuất hiện trong URL.
- `components/ui/`: nút, ô nhập, thẻ, thông báo dùng chung.
- `lib/sources/`: nhận URL/văn bản và chuẩn bị nguồn.
- `lib/pipeline/`: các bước dùng Gemini, schema và xử lý kết quả.
- `lib/knowledge/`: truy xuất tài liệu tri thức để làm ngữ cảnh/bằng chứng theo thiết kế.
- `lib/checks/`: kiểm tra bản nháp và tạo cờ cần xử lý.
- `lib/types/`, `lib/supabase/`, `lib/auth/`: kiểu dữ liệu, truy cập DB và kiểm quyền.
- `lib/media/`, `lib/image/`: media và xử lý ảnh.
- `lib/approval/`, `lib/scheduler/`, `lib/publish/`: khu vực dành cho duyệt, lên lịch và đăng.
- `lib/metrics/`, `lib/export/`: khu vực số liệu và xuất dữ liệu.
- `supabase/migrations/`: cấu trúc DB, đọc theo thứ tự số file.

Tên thư mục thể hiện trách nhiệm hoặc kế hoạch; không có nghĩa toàn bộ chức năng trong đó đã hoàn thành.

## 6. Đã làm đến đâu?

| Phần | Tình trạng trong mã hiện tại |
| --- | --- |
| Giao diện các màn | Có các màn chính; nhiều màn dùng dữ liệu mẫu |
| Đăng nhập | Mẫu giao diện, chưa xác thực thật |
| Nhập/lấy nguồn | Có xử lý URL và văn bản |
| Trích dữ kiện, đánh giá nhóm khách | Có Server Actions gọi Gemini; kết quả hiện giữ trong bộ nhớ trang |
| Sinh biến thể, kiểm nội dung | Có logic/schema và test trong `lib/`; chưa nối trọn vẹn với luồng giao diện và DB |
| Duyệt, lịch, cài đặt, số liệu | Phần lớn là màn mẫu, chưa nối dữ liệu thật |
| Cron đăng bài | Có route kiểm khóa; trả `published: 0`, chưa đăng Meta |

Muốn kiểm tiến độ theo đầu việc, xem [GIC_04](GIC_04_TIEN_DO.md). Muốn hiểu quyết định và mục tiêu đầy đủ, xem [GIC_01](GIC_01_PROJECT_DIRECTION.md) và [K0](kien-truc/K0_DE_XUAT_KIEN_TRUC.md).

## 7. Nếu muốn bắt đầu đọc code

Đọc `app/(app)/[workspace]/tao-noi-dung/page.tsx` → `_components/CreateContentFlow.tsx` → `actions.ts` → `lib/sources/` và `lib/pipeline/`. Đây là tuyến ngắn nhất để thấy một thao tác của người dùng đi từ giao diện đến xử lý phía server. Sau đó đọc `supabase/migrations/` để hiểu dữ liệu dự kiến và `app/api/cron/publish/route.ts` để thấy điểm vào của job đăng bài.
