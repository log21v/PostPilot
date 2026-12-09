# PostPilot

PostPilot là ứng dụng web giúp một nhóm làm nội dung chuyển thông tin nguồn thành bài cho Facebook Page và Instagram: lấy nguồn, trích dữ kiện, chọn nhóm khách, soạn bài, kiểm tra, duyệt, lên lịch, đăng và xem số liệu. Dự án của đội Busi Buggers trong Greenwich Industry Challenge 2026, đề 3 của Ecomdy.

> **Trạng thái hiện tại:** dự án đang phát triển. Luồng tạo nội dung đã có phần lấy nguồn và gọi Gemini để trích dữ kiện, đánh giá nhóm khách. Nhiều màn hình vẫn đọc dữ liệu mẫu từ `_demo/data.ts`, chưa lưu vào Supabase. Endpoint cron hiện chỉ xác thực khóa và trả `published: 0`; chưa đăng bài thật lên Meta. Hãy phân biệt kiến trúc *dự kiến* trong tài liệu với chức năng *đã có* trong mã.

## Ứng dụng hoạt động ra sao?

```text
Người dùng → giao diện Next.js → phần xử lý phía server
                                  ├─ Supabase: dữ liệu, đăng nhập, media
                                  ├─ Gemini: hỗ trợ xử lý nội dung
                                  └─ Meta Graph API: đích đăng bài theo thiết kế
Supabase Cron → POST /api/cron/publish (hiện mới là khung)
```

Một `workspace` là không gian của một thương hiệu. URL `/{workspace}/...` chọn thương hiệu và màn hình. Dự án dùng Next.js App Router, React, TypeScript, Supabase, Gemini, Zod và Vitest. Xem [tài liệu kiến trúc](docs/kien-truc/K0_DE_XUAT_KIEN_TRUC.md) để hiểu các quyết định thiết kế.

## Chạy trên máy

Cần Node.js **20.9 trở lên**, npm và cấu hình trong [.env.example](.env.example).

```bash
npm install
cp .env.example .env.local  # Windows: copy .env.example .env.local
# Điền các giá trị cần thiết vào .env.local
npm run dev
```

Mở `http://localhost:3000`; trang gốc chuyển đến `/dang-nhap`. Không commit `.env.local`. [lib/env.ts](lib/env.ts) kiểm tra biến môi trường phía server; khóa Gemini cần có khi gọi Gemini. Muốn chạy các luồng phụ thuộc Supabase hoặc Gemini, bạn cần cấu hình các dịch vụ đó.

| Lệnh | Công dụng |
| --- | --- |
| `npm run dev` | Chạy bản phát triển |
| `npm run check` | Kiểm kiểu, lint và chạy test |
| `npm run build` | Build bản production |
| `npm run start` | Chạy bản đã build |

## Đọc gì để hiểu dự án?

Đọc **[PostPilot hoạt động như thế nào?](docs/TONG_QUAN_DU_AN.md)** trước. Đây là tài liệu một file giải thích các màn hình, luồng tạo bài, luồng dữ liệu, vai trò từng phần mã và tình trạng triển khai hiện tại. Không cần đọc mã nguồn hay toàn bộ tài liệu thiết kế để nắm bức tranh chung.

Sau đó, nếu muốn tìm hiểu sâu hơn:

- [GIC_01](docs/GIC_01_PROJECT_DIRECTION.md): mục tiêu, phạm vi và quyết định sản phẩm.
- [K0](docs/kien-truc/K0_DE_XUAT_KIEN_TRUC.md): kiến trúc và các hệ thống liên quan.
- [GIC_04](docs/GIC_04_TIEN_DO.md): bảng việc và tiến độ.
- [GIC_07](docs/qa-qc/GIC_07_TEST_CASES.md): các tình huống kiểm thử.

Tài liệu tổng quan cũng chỉ tuyến đọc code ngắn nhất khi bạn muốn bắt đầu lập trình.
