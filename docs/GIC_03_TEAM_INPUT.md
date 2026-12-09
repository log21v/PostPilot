# GIC 2026 — Thông tin nhóm cần bổ sung

**Phiên bản:** 1.0 — 27/11/2026 · **Cập nhật lần cuối:** 27/11/2026 (Claude điền các ô suy ra từ brief/GIC_01, ghi nguồn trong ô)

> **Cách dùng**
> 1. Điền vào các ô `Trả lời:`. Mục nào chưa quyết thì để trống; Claude sẽ dùng **mặc định đề xuất** và ghi rõ đó là mặc định.
> 2. Ưu tiên điền nhóm **🔴 (cần trước khi code, tối nay 27/11)**, rồi **🟠 (trước 01/12)**, rồi **🟢 (trước 05/12)**.
> 3. Điền xong thì tải lại file này lên Project Knowledge của Claude (thay bản cũ).
> 4. Không ghi khóa API, token, mật khẩu hay số điện thoại vào file này.
>
> Vì không còn hỏi được anh Nguyên, các câu hỏi dành cho Ecomdy đã được thay bằng **giả định khóa** (A1–A8 trong `GIC_01`). File này chỉ hỏi những gì **nhóm** tự quyết hoặc tự biết.

---

## 1. Thành viên và phân công 🔴

**Tên đội:** Busi Buggers · **3 thành viên, cả 3 học Computing** (Long trả lời 27/11)

| Họ tên / bí danh | Chuyên ngành | Kỹ năng chính (ngôn ngữ, framework, công cụ) | Việc phụ trách | Trình bày trong pitch? |
|---|---|---|---|---|
| Long | Computing | Đang làm marketing (hiểu nghiệp vụ content/fanpage); đã thử Meta Graph API và Gemini (CLI) ở mức cơ bản | Quyết định phạm vi; Business; **chỉ đạo Design & UX** (đưa ý tưởng, duyệt); kịch bản demo | Có — thuyết trình chính; Q&A kỹ thuật |
| Thùy | Computing | Next.js/TypeScript, Supabase, Gemini API (structured output, xử lý 503/429), RAG mức 0, viết test, làm việc qua PR | Pipeline nội dung: nhập nguồn, trích dữ kiện, phân tệp, sinh bản, kiểm tra; đo M1–M2 | Có — demo; Q&A kỹ thuật |
| Ngân | Computing | Next.js/TypeScript, Supabase (Postgres, RLS, Storage, URL ký tạm), auth/workspace, dựng UI theo token, sharp, Graph API đăng bài | Dữ liệu và kho media, màn hình, luồng duyệt, lịch, đăng bài | Có — demo; Q&A kỹ thuật |

> ⚠️ **Lưu ý:** brief yêu cầu "3 Disciplines – 1 Business Solution" (Computing, Graphic & Digital Design, Business Management); Interdisciplinary Integration = 10 điểm, Design = 15 điểm. Đội không có thành viên học Design hay Business. Cách bù (Long chốt 01/12): **Business do Long; Design & UX do Long đưa ý tưởng và duyệt, AI dựng giao diện theo `tokens.css` và wireframe `GIC_11`** — có quy trình, không phải làm tuỳ hứng. Khi pitch phải nói rõ cách 3 mảng gắn vào một sản phẩm; **không được nói đội có người học Design**.
> Tên nhân vật hư cấu "Ngân" trong GIC_02 đã đổi thành "Vy" (27/11) để không trùng tên thành viên.

- Ai là người quyết định cuối khi nhóm bất đồng về phạm vi? **Trả lời:** Long
- Mỗi người có thể dành bao nhiêu giờ/ngày đến 07/12? **Trả lời:** (Long, 28/11) trung bình **~5 giờ/ngày trở lên** mỗi người; Long sẵn sàng 100%.

**Ảnh hưởng tới:** chia việc, độ lớn phạm vi P0/P1, lựa chọn công nghệ.

---

## 2. Kỹ thuật 🔴

| Câu hỏi | Mặc định đề xuất | Trả lời |
|---|---|---|
| Framework web | Next.js + TypeScript | **Chốt 27/11:** Next.js + TypeScript (một ngôn ngữ phổ biến cho cả giao diện và server, dễ bàn giao) |
| Backend/database/auth/storage | Supabase (storage có bucket công khai) | **Chốt 27/11:** Supabase. Mỗi doanh nghiệp/cá nhân là một workspace, có **kho media riêng** (bucket riêng tư theo workspace, phân quyền bằng RLS). Lúc đăng IG mới tạo URL ký tạm thời → cần thử IG có nhận URL ký không. Supabase là mã nguồn mở, tự host được khi bàn giao |
| Hosting demo | Vercel hoặc dịch vụ nhóm quen | **Chốt 27/11:** Vercel (demo). Bàn giao: chạy được trên hạ tầng của doanh nghiệp |
| Xử lý ảnh | sharp (Node) | **Chốt 27/11:** sharp. **Chỉ ảnh**: họp 28/11 bỏ cả lưu trữ video (D10) |
| Scheduler | Job định kỳ 1–5 phút | **Chốt 27/11:** job định kỳ 1–5 phút; kiểm tra giới hạn cron gói miễn phí trước khi code |
| Đã có repo/code chưa? Link repo (nếu muốn Claude Code đọc) | Chưa | **Có:** repo `log21v/PostPilot` (private), Next.js + TypeScript + Supabase; deploy Vercel Production, project tên `post-pilot` |
| Có ai từng làm với Graph API của Meta? | | Long: đã thử (DISO Media social manager), chưa chuyên sâu. **Thùy: chưa từng. Ngân: chưa từng trước dự án; đang làm đăng bài qua Graph API trong dự án (C15)** |
| Có ai từng gọi Gemini API? | | Long: dùng qua Gemini CLI/OpenCode, chưa gọi API trực tiếp. **Thùy: chưa từng trước dự án; đã tự chạy Gemini thật trong dự án từ 29–30/11 (T1). Ngân: chưa từng** |

### 2.1 Trạng thái thiết lập Meta 🔴

Đánh dấu khi xong:

- [x] Tài khoản Meta for Developers (Long, 28/11)
- [x] Tạo app (loại Business), thêm sản phẩm Facebook Login for Business / Instagram — app **PostPilot Demo**, Development mode (Long, 28/11). Page ID `843275368871953` (tên hiển thị "Busi Buggers"), IG ID `17841463680937270` (liên kết đúng)
- [x] Facebook Page test (tên: **gic2026**, facebook.com/gic2026) — phần giới thiệu đã ghi là demo của đội (Long xác nhận 27/11)
- [x] Instagram **professional** (Business hoặc Creator) test, liên kết với Page (tên: **busibuggers**) — Long xác nhận 27/11
- [x] Các thành viên cần dùng đã được thêm vai trò trong app — Thùy và Ngân đã được thêm vào vai trò Developer của app PostPilot Demo (Long xác nhận 01/12)
- [x] Đăng thử 1 bài lên Page bằng Graph API Explorer — POST `/feed` bằng Page token, trả ID `843275368871953_122159593971121203`, bài hiện trên Page (28/11 00:37). Ghi chú: message đặt thẳng trên URL bị cắt ở dấu "(" → trong code phải gửi tham số qua body/mã hóa URL
- [x] Đăng thử 1 ảnh lên Instagram bằng Graph API Explorer — ảnh JPEG trong **bucket Supabase riêng tư** (`media-test`, tắt Public), dùng **URL ký tạm** làm `image_url`; Page token; container `17949629013122698` → `media_publish` trả media ID `18078143390788463` (28/11 00:52). ⇒ **IG chấp nhận URL ký tạm: giữ D16 (kho riêng tư), không cần phương án dự phòng**
- [x] Đọc được insights của 1 bài (28/11 00:55, Page token, cả 3 lệnh trả dữ liệu): IG `18078143390788463/insights?metric=reach,likes,comments,saved,shares`; FB `{post_id}?fields=reactions.summary(true),comments.summary(true),shares`; FB `{post_id}/insights?metric=post_reactions_by_type_total` (period lifetime, value rỗng vì chưa có tương tác). Danh sách metric dùng thật chốt ở C16.
- [x] Quyền (scope) của token đã dùng — 8 quyền chọn trong Graph API Explorer khi tạo token, mọi lệnh đăng/đọc đều chạy: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `read_insights`, `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, `business_management`. Nguồn: ảnh chụp ô Permissions của Explorer (Long, 28/11), chưa đối chiếu bằng Access Token Debugger. Không cần cấp thêm quyền cho insights.
- [ ] (Tùy chọn) Page + Instagram test thứ hai cho workspace Nắng Sân Trường Studio

Nếu bước nào báo lỗi, ghi lại thông báo lỗi ở đây (không ghi token): **Trả lời:** Không có lỗi ở các bước 2.1. App PostPilot Demo đã tạo 28/11 (Development mode); Page `gic2026` và IG `@busibuggers` đã đăng thử thành công — bằng chứng ở mục 2.1. **Đã chốt 27/11 (Long):** tạo **Page + IG professional test mới**, tên ghi rõ là demo của đội; **không** dùng Page/IG thật DISO Media (giữ đúng D13).

### 2.2 Gemini 🔴

| Câu hỏi | Mặc định đề xuất | Trả lời |
|---|---|---|
| Đã có khóa Gemini API chưa? | | Có (Long, Google AI Studio, project tạo 16/11/2026) |
| Dùng gói miễn phí hay có billing? | Miễn phí, chỉ dữ liệu công khai/hư cấu | Phần chữ: Free tier (chưa bật billing). Phần ảnh: D36 (30/11) bắt buộc dùng key trả phí cho ảnh kịch bản B có học sinh → phải bật billing trước khi chạy kịch bản B; chưa bật thì kịch bản B chưa đúng D36. Gói Google One/Pro của tài khoản **không** phải billing API. Long sẵn sàng trả phí nếu cần |
| Người đứng tên tài khoản API từ 18 tuổi trở lên? | Bắt buộc theo điều khoản | Có (Long, 22 tuổi) |
| Model sẽ dùng | Model Flash hiện hành (rẻ, nhanh) | **Chốt D19 (28/11):** **`gemini-3.8-flash`** (Long thử 28/11 01:38, Free tier, script `thu-nghiem/gemini_test.mjs`): structured output schema bước 1 → **ĐẠT** (JSON đúng schema, mọi `quote` khớp nguyên văn nguồn). 1 lần gọi: 122 token vào, 209 token ra, **1.096 token suy nghĩ**, tổng 1.427. `gemini-4-hydrogen` (mặc định AI Studio) trả **503 UNAVAILABLE** (quá tải) lúc 01:36 → code phải thử lại khi 503/429. Ghi chú cho C08: model trả `id` dạng `fact_1` thay vì `F1` (schema chưa ràng buộc) → thêm `pattern`/hướng dẫn trong prompt; cân nhắc mức suy nghĩ thấp để giảm token |
| Giá model (để tính chi phí/bài) | Nhóm tra bảng giá | `gemini-3.8-flash`: **Input $0,75 / Output $3,75 cho mỗi 1 triệu token**, mọi độ dài ngữ cảnh; giá ghi "through December 31, 2026" (có thể đổi sau 31/12/2026). Nguồn: thẻ model trong Google AI Studio, ảnh chụp của Long 28/11 01:40 (đơn vị "mỗi 1 triệu token" là cách AI Studio hiển thị, cần đối chiếu trang bảng giá khi làm B09). Token suy nghĩ tính như output. Lần gọi thử (122 vào, 209 ra + 1.096 suy nghĩ) ≈ **$0,005**. Chi phí/bài đầy đủ (4 bước) tính ở B09 |

---

## 3. Quyết định sản phẩm 🟠

| Câu hỏi | Mặc định đề xuất | Trả lời |
|---|---|---|
| Tên sản phẩm | Chưa có | **PostPilot** (Long chọn 27/11). Cần tra trùng tên/nhãn hiệu trước khi in lên slide |
| Ngôn ngữ giao diện | Tiếng Việt | |
| Ngôn ngữ nội dung sinh ra | Tiếng Việt (tiếng Anh là P2) | |
| Danh sách tệp khách cho demo | S1–S5 như `GIC_02` mục 4.1 | |
| Số vai trò trong MVP | 2: Biên tập viên, Người duyệt | |
| Làm "người duyệt theo tệp" (P1) không? | Chỉ khi P0 xong | |
| Gửi email thật tới hộp thư test (P1)? | Có nếu kịp; dịch vụ email giao dịch có gói miễn phí | |
| Kịch bản B đăng thật hay dừng ở lịch? | Dừng ở "Đã lên lịch" nếu chỉ có 1 Page test | |
| Ảnh: cắt hay thêm viền là mặc định? | Thêm viền (không mất chữ/chủ thể) | |
| Khung giờ đăng ưu tiên mặc định | 09:00 và 19:30, thứ Hai–thứ Sáu | |
| Mentor có yêu cầu bắt buộc video trong MVP không? | Không (D10) | |

---

## 4. Dữ liệu demo 🟠

| Câu hỏi | Mặc định đề xuất | Trả lời |
|---|---|---|
| Dùng tên "Ecomdy" cho workspace demo? | Có, ghi "Ecomdy (demo)"; Page test **không** mang tên/logo Ecomdy | |
| 1–2 bài mẫu từ Fanpage Ecomdy Media để làm "bài thương hiệu thích" (dán link) | | |
| Poster Smart+ dọc 1080×1920: ai làm, xong ngày nào? | Designer, 30/11 | |
| Ảnh sản phẩm Lá Sương: tự chụp/thiết kế hay ảnh có giấy phép? | Tự thiết kế | **Chốt 27/11 (D15, sửa bởi D18):** dữ liệu thật của studio kỷ yếu của Long thay Lá Sương ở kịch bản B, **ẩn tên và logo** (che logo/watermark trên ảnh). Ảnh lấy từ ảnh DISO **đã công khai**, có đồng ý của người trong ảnh; không gửi thông tin cá nhân khách lên Gemini bản miễn phí. GIC_02 mục 4.2 và 6 đã cập nhật, giọng văn + brief chiến dịch (đầu vào mẫu) đã chép vào GIC_02 §4.2, §6 từ `noi-dung/GIC_10` |
| Bài mẫu giọng văn Lá Sương: ai viết? | Business | 2 bài mẫu [Hư cấu demo] theo giọng NST, ở `noi-dung/GIC_10` mục 6; có thể thay bằng bài thật đã bỏ tên/logo |
| Thương hiệu hư cấu có muốn đổi tên khác "Lá Sương"? | Giữ | Thay bằng dữ liệu thật của studio kỷ yếu, ẩn tên/logo; tên hiển thị **Nắng Sân Trường Studio** (Long chốt 28/11) (D15, D18) |

### 4.1 Bộ đánh giá M1 (độ chính xác phân tệp)

**Bộ nhỏ (D29, 28/11):** ~3 thông báo **công khai** của TikTok (Newsroom, TikTok for Business blog); AI gợi ý danh sách, Long duyệt. Dòng 4–5 dưới đây không cần điền. **Long duyệt 3 bài 30/11 01:02** (`noi-dung/B04_BO_DANH_GIA_M1.md`, luật chấm ở mục 2 file đó); cột S1–S5 điền ở B06 (01/12). Thông báo TikTok chỉ là nguồn tin đầu vào, MVP chỉ đăng FB/IG (D2). Hai người gán đáp án **độc lập trước khi chạy công cụ**, rồi thống nhất chỗ lệch.

Trạng thái dùng: `Áp dụng` · `Có điều kiện` · `Không áp dụng` · `Áp dụng sản phẩm khác` · `Chưa rõ`

| # | Tiêu đề / link | Ngày | S1 | S2 | S3 | S4 | S5 | Người gán |
|---|---|---|---|---|---|---|---|---|
| 1 | Smart+ — newsroom.tiktok.com/tiktok-is-building-for-the-future-with-smart-plus | 07/10/2024 | | | | | | |
| 2 | GMV Max TikTok Shop UK — newsroom.tiktok.com/en-gb/gmvmax | 23/01/2025 | | | | | | |
| 3 | TikTok Ad Network now available for U.S. targeting — ads.tiktok.com/business/en-US/blog/tiktok-ad-network | 05/10/2026 | | | | | | |
| 4 | | | | | | | | |
| 5 | | | | | | | | |

---

## 5. Thiết kế 🟠

| Câu hỏi | Trả lời |
|---|---|
| Link Figma (nếu có) | |
| Màu chủ đạo, font, logo sản phẩm | |
| Màn hình nào đã có wireframe? | |
| Có cần chế độ mobile không? (mặc định: chỉ desktop) | |

---

## 6. Kiểm thử với người dùng 🟢

| Câu hỏi | Mặc định đề xuất | Trả lời |
|---|---|---|
| Ai tham gia (vai trò, không cần tên thật) | 3–5 người: nhân viên marketing, chủ shop online, sinh viên quản lý fanpage | |
| Ngày kiểm thử | 04/12 | |
| Có xin phép ghi âm/màn hình? | Có, xin trước | |
| Mốc so sánh "làm tay" đo thế nào? | Cho cùng một người làm tay 1 bài FB + IG từ cùng nguồn, bấm giờ | |

**Kết quả** (điền sau buổi test): thời gian làm tay ___ phút · dùng công cụ ___ phút · tỷ lệ hoàn thành ___ · chỗ bị kẹt: ___

---

## 7. Cuộc thi 🟢

| Câu hỏi | Mặc định | Trả lời |
|---|---|---|
| BTC đã xác nhận Final Pitching 07/12? | 07/12 | Có [Xác nhận: brief, agenda chi tiết]: T2 07/12/2026, 13:30–17:00, Hall tầng 2, Greenwich Đà Nẵng. Mỗi đội 10' trình bày + demo, 7' Q&A |
| Hạn nộp Executive Brief, deck, prototype, AI Declaration | | **Hạn 06/12** [Xác nhận: BTC, qua Long 28/11] |
| Định dạng nộp (PDF, link, video?) | | ~~Không yêu cầu định dạng (BTC, 28/11)~~ **D38 (30/11): nộp đủ 4 bài theo đề** |
| Mẫu AI Usage Declaration của trường (nếu có) | | **D38 (30/11): có nộp** AI Usage Declaration, soạn từ `tien-do/AI_USAGE_LOG.md`, xong trước 05/12 |
| Tại hội trường: Wi-Fi, máy chiếu, cổng HDMI/USB-C, có dùng máy của đội không? | | Có màn LED và Wi-Fi đầy đủ (28/11). Cổng kết nối, máy của đội: chưa rõ |
| Có được đăng nhập Facebook/Instagram trên máy trình chiếu? | | |
| Thứ tự trình bày của đội (nếu biết) | | |

---

## 8. Ghi nhận mới từ mentor / Ecomdy (nếu có) 🟢

Ghi lại mọi góp ý mới sau ngày 27/11 kèm ngày và người nói. Nếu góp ý mâu thuẫn với `GIC_01`, ghi rõ để cập nhật nhật ký quyết định.

| Ngày | Người | Nội dung | Ảnh hưởng tới quyết định nào |
|---|---|---|---|
| 27/11/2026 | Mentor tech lead (họp 27/11) | Đã ghi đầy đủ trong GIC_01 mục 2; không mâu thuẫn GIC_01 | D2–D6, D10, D11 (đã phản ánh) |
| | | | |

---

## 9. Ngân sách 🟢

| Câu hỏi | Mặc định | Trả lời |
|---|---|---|
| Nhóm sẵn sàng trả phí nhỏ (Gemini có billing, hosting, tên miền)? | Không; dùng gói miễn phí | |
| Nếu có, giới hạn bao nhiêu? | | |
