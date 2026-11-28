# PostPilot — Theo dõi tiến độ đến Final Pitching (07/12/2026)

**Sản phẩm:** PostPilot · **Đội:** Busi Buggers · **Kênh test:** Page facebook.com/gic2026 · IG @busibuggers (ghi rõ là demo của đội)
**Stack đã chốt 27/11 (`GIC_03` mục 2):** Next.js + TypeScript · Supabase (Postgres, Auth, Storage) · Vercel · sharp · Gemini API. Mỗi workspace có **kho media riêng tư**; khi đăng IG mới tạo **URL ký tạm thời**.

**Vai trò file:** bảng việc sống. Cả nhóm cập nhật **mỗi tối 21:00** (họp 10 phút). Nguồn phạm vi: `GIC_01` (mục 7, 13); tiêu chí xong: `GIC_02` (A1–A10, B1–B3, E1–E13).
**Cách dùng với Antigravity:** chép file này vào repo ở `docs/GIC_04_TIEN_DO.md`. Agent đọc được để biết việc đang làm; **chỉ người** đổi trạng thái sang ✅ sau khi tự kiểm "Xong khi". Mẫu giao việc cho agent: `GIC_05_ANTIGRAVITY_PLAYBOOK.md`.

> **Trạng thái:** ⬜ chưa làm · 🟨 đang làm · 🔍 chờ kiểm (agent xong, người chưa kiểm) · ✅ xong · 🟥 kẹt (ghi lý do ở mục 5)
> **Người phụ trách (nhóm Busi Buggers, cập nhật 27/11):** **Long** quyết cuối về phạm vi; phụ trách Business, Meta, nội dung/hình ảnh demo, kiểm thử, deck · **Thùy** pipeline Gemini, kiểm tra, ảnh, đo M1/M2 · **Ngân** dữ liệu, đăng nhập, duyệt, lịch, đăng FB/IG, dựng giao diện. Nhóm không có Designer riêng; Long yêu cầu làm wireframe → hệ thống thiết kế + wireframe 6 màn + `tokens.css` nằm ở `thiet-ke/GIC_11_HE_THONG_THIET_KE.md` (v0.1 chờ Long duyệt). Thư viện component (đề xuất shadcn/ui) **chưa chốt**: câu Q-08, chốt cùng K0.
> **Quy tắc phạm vi:** chỉ P0 đến hết 03/12. P1 chỉ mở khi cổng G3 đạt.

---

## 1. Cổng kiểm tra (milestone)

Mỗi cổng là một câu hỏi có/không. Trượt cổng → họp quyết định cắt gì ngay tối đó, không dời cổng sau.

> **Long chốt Q-10 lúc 02:18 ngày 28/11: "Cột sống trước, P0 = 9 bước" — ghi thành D20 trong `GIC_01`.** Làm đường đăng bài thật (G0.5) trước pipeline AI; G3 = demo đủ 9 bước. Mọi thứ ngoài 9 bước (và 1 nháp email phụ) chuyển sang **lộ trình**, không làm trước 05/12.
>
> **K0 đạt 28/11 14:30 (D17):** C03–C17, C19–C20, D03, D05 và việc giao Antigravity **bắt đầu ngay**.

| Cổng | Hạn | Đạt khi | Trạng thái |
|---|---|---|---|
| **K0** Chốt kiến trúc | Trưa T7 28/11 | Long trả lời đủ 5 điểm ở `quan-ly/GIC_09_QUY_TRINH_THAY_DOI.md` mục 2, ghi thành D17 trong `GIC_01` mục 8. **Chưa đạt thì chưa code** (Long dặn 27/11) | ✅ đạt 28/11 14:30 (D17) |
| **G0** Meta + Gemini sống | T6 27/11 (muộn nhất trưa T7 28/11) | Đăng được 1 bài lên Page gic2026 + 1 ảnh lên IG @busibuggers bằng Graph API Explorer; gọi Gemini trả JSON đúng schema. **28/11 00:52:** ✅ đăng Page, ✅ đăng IG; **00:55** ✅ đọc insights (FB + IG); **01:38** ✅ Gemini `gemini-3.8-flash` trả JSON đúng schema bước 1 (Long tự chạy, `GIC_03` 2.2) | ✅ |
| **G1** Khung app chạy online | CN 29/11 (theo Q-10: C03–C05 xong 29/11) | Link deploy mở được; đăng nhập 2 tài khoản (Mai, Tuấn); thấy 2 workspace; ảnh tải vào kho riêng của workspace; **IG nhận được ảnh qua URL ký tạm** (✅ đạt 28/11 00:52, `GIC_03` 2.1) | ⬜ |
| **G0.5** Cột sống đăng được (D20) | Tối CN 30/11 | Chạy được cả chuỗi trên app: đăng nhập → 1 workspace → 1 ContentItem **hard-code** (caption + 1 ảnh trong kho riêng) → màn Duyệt → bấm Duyệt → **đăng thật** lên FB gic2026 và IG @busibuggers → app hiện ID bài. Chưa cần Gemini. Bấm đăng lại không ra bài trùng; tắt 1 kênh thì kênh kia vẫn đăng | ⬜ |
| **G2** Pipeline AI chạy kịch bản A | T4 02/12 | Từ link Smart+: có dữ kiện có trích dẫn (A2), bảng tệp S1–S5 (A3), 2 bài công khai + bản gửi riêng (A4), cờ kiểm tra bắt **6/6** lỗi mẫu trên fixture cố định (A5; ≥ 4/6 chỉ áp dụng khi chạy trên bản Gemini sinh mới); ảnh 9:16 → 4:5 JPEG (A6) | ⬜ |
| **G3** P0 = demo đủ 9 bước (D20, khóa phạm vi) | T5 03/12 | Trên app deploy chạy đủ: (1) đăng nhập/vai trò; (2) dán link → dữ kiện có trích dẫn; (3) bảng tệp có "Chưa rõ"; (4) 2 bài công khai có 1 cờ Chặn đã sửa; (5) ảnh 9:16 → 4:5; (6) duyệt + lịch sử; (7) lên lịch 1 bài, **scheduler tự đăng**, không dùng phương án cắt "chỉ Đăng ngay"; (8) đăng ngay FB + IG + thấy 1 chỉ số; (9) kịch bản B 30–60 giây (giọng Nắng Sân Trường Studio, chặn claim cấm, không đăng thật). Phụ: xuất 1 bản nháp email | ⬜ |
| **G4** Có số đo | T6 04/12 | M1, M2 đã tính trên bộ 5–10 thông báo; buổi kiểm thử 3–5 người xong (M3, M5) | ⬜ |
| **G5** Khóa tính năng | T7 05/12 | Không merge tính năng mới; video demo dự phòng quay xong; deck + AI Usage Declaration bản đủ | ⬜ |
| **G6** Sẵn sàng thi | CN 06/12 | Tập pitch 3 lần đủ giờ (≤ 10 phút); token Meta còn hạn; tài khoản demo đăng nhập sẵn | ⬜ |

---

## 2. Việc Computing (gắn với bước kịch bản)

Cột **AG** = giao cho Antigravity được không: ✔ giao được · ½ agent viết, người phải tự chạy/kiểm phần ngoài (Meta, khóa) · ✘ người tự làm.

| ID | Việc | Ai | Hạn | AG | Xong khi (tự kiểm) | TT |
|---|---|---|---|---|---|---|
| C01 | Meta: app Business (PostPilot Demo, Development mode); IG @busibuggers chuyển professional + liên kết Page gic2026; ghi "demo của đội" ở phần giới thiệu; thêm vai trò thành viên, đăng thử Page + IG bằng Graph API Explorer, đọc insights 1 bài | Long | 27/11 | ✘ | Tick đủ `GIC_03` mục 2.1; lỗi (nếu có) ghi vào `GIC_03`. **28/11:** xong app, Page, IG, đăng Page + IG, đọc insights 00:55, scope token ghi ở `GIC_03` 2.1; thêm vai trò thành viên hoãn, phải xong trước C15 (~02/12) | 🟨 |
| C02 | Gemini: lấy khóa, chọn model Flash, thử 1 lần gọi structured output | Thùy | 27/11 | ✘ | Trả JSON hợp lệ theo schema bước 1; ghi model + giá vào `GIC_03` 2.2. **28/11 01:38 (Long chạy):** JSON đạt, model `gemini-3.8-flash`; giá $0,75/$3,75 mỗi 1M token vào/ra đã ghi (01:40) | ✅ |
| C03 | Repo + Next.js/TS + Supabase + `.env.example` + deploy Vercel + file rules cho Antigravity | Thùy | 29/11 | ½ | `npm run build` xanh; link deploy mở được; `.env` không có trong git (`git ls-files | grep env` chỉ ra `.env.example`); **đã kiểm giới hạn cron của gói miễn phí** (không đạt → cron ngoài gọi endpoint có khóa bí mật, hoặc phương án cắt 3 ở mục 6, chỉ khi Long quyết lại D20) | ⬜ |
| C04 | Schema DB theo `GIC_01` mục 8 (Workspace … MetricSnapshot) + kho media **riêng tư theo workspace** (RLS) + hàm tạo URL ký tạm ở server + bảng `KnowledgeDocument`/`KnowledgeChunk` và trường mới theo `kien-truc/K1` §3 (**+2 giờ**) | Ngân | 29/11 | ✔ | Migration chạy lại từ đầu không lỗi; người workspace khác **không** đọc được ảnh; URL ký mở được ở tab ẩn danh và hết hạn đúng; (IG đã nhận URL ký tạm khi thử 28/11 → giữ D16, không cần dự phòng) | ⬜ |
| C05 | Đăng nhập + workspace + 2 vai trò; seed 2 workspace Ecomdy (demo) + Nắng Sân Trường Studio (tên hiển thị theo `GIC_02`; **không** seed tên/logo thật của studio — D18), 5 nhân vật hư cấu (Mai, Tuấn, Huy, Vy, Hạnh — `GIC_02` mục 3) | Ngân | 29/11 | ✔ | Mai chỉ thấy Ecomdy; Vy chỉ thấy Nắng Sân Trường Studio; tìm trong seed và giao diện không thấy tên studio thật; tài khoản Biên tập viên **không có nút Duyệt** | ⬜ |
| C06a | Kho media của workspace: tải ảnh lên, xem dạng lưới, chọn ảnh khi tạo nội dung (không lưu video — D22, D10) | Ngân | 01/12 | ✔ | Tải 3 ảnh vào Ecomdy (demo); đăng nhập Vy (Nắng Sân Trường Studio) không thấy; chọn được ảnh ở màn Tạo nội dung | ⬜ |
| C06 | Cài đặt workspace: hồ sơ thương hiệu, tệp khách S1–S5, khung giờ; seed theo `GIC_02` mục 4; màn thêm tài liệu/bài mẫu (dán văn bản, chọn loại, hiệu lực — `K1`, **+3 giờ**) + đánh dấu bài mẫu và **nhập số tương tác** (`KnowledgeDocument` loại `sample_post` — D23) | Ngân | 01/12 | ✔ | Sửa từ cấm / tệp khách trên UI, tải lại trang vẫn còn; thêm 1 bài mẫu kèm số tương tác → có chunk trong `KnowledgeChunk`, lưu được điểm tương tác | ⬜ |
| C07 | Nhập nguồn: dán văn bản / link (lấy nội dung, bỏ menu/footer) / ý tưởng + ảnh | Thùy | 01/12 | ✔ | **A1**: link Smart+ ra nội dung chính + ngày 07/10/2024; link hỏng → hiện ô dán văn bản (E1); thiếu ngày → cảnh báo, nhập tay (E2); bỏ ký hiệu chú thích dạng `(n)` khỏi văn bản nguồn trước khi trích | ⬜ |
| C08 | Gemini bước 1 — trích dữ kiện (JSON schema) + code kiểm trích dẫn khớp nguyên văn | Thùy | 01/12 | ✔ | **A2**: có ~F1–F9; mọi `quote` là chuỗi con của nguồn (code kiểm); F3, F8 giữ đủ `qualifiers`; có cờ "three vs bốn loại"; id dữ kiện được chuẩn hóa dù Gemini trả `fact_1`/`F01`/trùng/thiếu (**TC-FACT-07**); lỗi 503/429 tự thử lại có giới hạn, lỗi liên tục báo rõ và vẫn cho soạn tay (**TC-FACT-08**, E10) | ⬜ |
| C09 | Chỉnh ảnh bằng sharp: phát hiện sai quy cách IG, tạo 4:5 (cắt / thêm viền), JPEG, xem trước | Ngân | 02/12 | ✔ | **A6**: 1080×1920 PNG → 1080×1350 JPEG ≤ 8 MB, sRGB; ảnh gốc còn trong kho; bản đã chỉnh lưu cạnh bản gốc | ⬜ |
| C10 | Gemini bước 2 — phân tệp + UI sửa trạng thái + ô input chuyên môn | Thùy | 02/12 | ✔ | **A3**: mỗi tệp có trạng thái/lý do/fact_ids; "Chưa rõ" được giữ; sửa được và lưu người nhập + thời điểm | ⬜ |
| C11 | Gemini bước 3 — sinh phiên bản theo ma trận tệp × kênh + hàm truy xuất tài liệu/bài mẫu, đưa vào prompt, trả `evidence[]` (`K1`, **+4 giờ**) + **ưu tiên bài mẫu điểm tương tác cao** làm ví dụ khi viết (D23; D23 ước nửa ngày cho cả C06 + C11) | Thùy | 02/12 | ✔ | **A4**: không có bản gửi riêng cho tệp Chưa rõ/Không áp dụng; có `fact_ids_used`; `[Tên khách]` giữ nguyên; bài công khai có nguồn + ngày; **B2** giọng studio khác Ecomdy, giống bài mẫu của studio; bản nháp không nhắc tên studio thật; mỗi bản có `evidence[]` trỏ tới chunk thật; 2 bài mẫu khác điểm → bài điểm cao được chọn làm ví dụ; **RAG-TEST-01, 03, 04** | ⬜ |
| C12 | Bước 4 — kiểm tra: phần code (hashtag ≤ 30, caption ≤ 2.200, từ cấm, ảnh) + phần Gemini (bám nguồn, khái quát hóa, nhạy cảm) + kiểm `chunk_id`/`fact_id` hợp lệ, mức `review`, `overridable` (`K1`, **+2 giờ**) | Thùy | 02/12 | ✔ | **A5**: bắt đủ 6 lỗi mẫu trong bảng A5 (fixture cố định); **B2** (Nắng Sân Trường Studio): chặn claim cấm, ngày/mức ưu đãi khác đầu vào, so sánh hạ thấp đơn vị khác; cờ Chặn còn mở → không gửi duyệt được; id bịa → cờ; **RAG-TEST-06, 07, 09** và 5 lớp chuẩn bản nháp **FIX-01…12** (D22; mã QA đang thêm vào `GIC_07`) | ⬜ |
| C13 | **Lõi (G0.5, 30/11):** màn Duyệt cho 1 ContentItem, nút Duyệt chỉ cho Người duyệt, chặn đăng ở server khi chưa duyệt. **Đủ (02/12):** Màn **Bảng duyệt** (nguồn trái / bản giữa / cờ phải) + luồng duyệt, yêu cầu sửa, từ chối, lịch sử | Ngân | Lõi 30/11 · đủ 02/12 | ✔ | **A7**: sửa sau duyệt → về Chờ duyệt (E4); bỏ qua cờ Chặn phải nhập lý do (E11); xem được lịch sử ai/khi nào | ⬜ |
| C14 | Lên lịch 1 bài + job scheduler tự đăng (bước 7 của G3); xem dạng danh sách. "Gửi đồng loạt", gợi ý khung giờ, xem tuần/tháng → **lộ trình** (Q-10) | Ngân | 03/12 (trước G3) | ✔ | **A8**: hiện múi giờ Asia/Ho_Chi_Minh; không chọn được giờ quá khứ; màu theo trạng thái | ⬜ |
| C15 | **Lõi (G0.5, 30/11):** đăng thật FB + IG, lưu ID, chống trùng, một kênh lỗi kênh kia vẫn đăng. **Đủ (03/12):** Đăng thật FB Page + IG (container → publish), lưu ID, idempotency, "Đăng một phần" | Ngân (+Thùy ngày 30/11) | Lõi 30/11 · đủ 03/12 | ½ | **A9**: bài hiện trên gic2026 / @busibuggers; URL ký tạo mới ngay lúc đăng và còn hạn ≥ 1 giờ; bấm thử lại không ra bài trùng (E7); 1 kênh lỗi kênh kia vẫn đăng (E9); token hỏng → "Lỗi – cần xử lý" (E5) | ⬜ |
| C16 | Lấy số liệu + dashboard theo bài/kênh (**mặc định chỉ bảng số**, biểu đồ chỉ khi dư giờ sau G3) (tra tên metric Insights v27.0 trước khi code); *không còn phần "top bài tương tác cao" của K1 — thay bằng D23 ở C06 + C11* | Thùy | 03/12 | ½ | **A10**: số liệu có thời điểm cập nhật; không có chữ "hiệu quả" khi chỉ có vài bài | ⬜ |
| C17 | Xuất **1 bản nháp email** (sao chép hoặc tải .md) — việc phụ của G3; tin nhắn và nhiều bản → lộ trình | Thùy | 03/12 | ✔ | Trạng thái về "Đã xuất"; nội dung tải về khớp bản đã duyệt | ⬜ |
| C18 | Đăng 2–4 bài thật lên trang test để dashboard có số | Long | từ 02/12 | ✘ | Có ≥ 2 bài có số liệu trước 05/12 | ⬜ |
| C19 | Script đo M1/M2: chạy công cụ trên bộ thông báo, so với đáp án nhóm gán, xuất bảng | Thùy | 04/12 | ✔ | Ra tỷ lệ đúng, số tệp bị sót, số "Chưa rõ" (M1); tỷ lệ câu có dữ kiện khớp (M2) | ⬜ |
| C20 | Ghép nối, sửa lỗi, nạp dữ liệu demo; chạy sẵn A1–A3 và lưu kết quả | Thùy+Ngân | 04/12 | ½ | Đi hết kịch bản demo `GIC_02` mục 8 hai lần liên tiếp không lỗi | ⬜ |
| C21 | Khóa tính năng; quay video demo dự phòng toàn luồng | Thùy+Long | 05/12 | ✘ | Video ≤ 4 phút, đủ 7 bước của mục 8 | ⬜ |
| C22 | Kiểm token Meta, tài khoản demo, 2 cửa sổ đăng nhập sẵn; **xóa tay bài và ảnh test** trên Page gic2026 và IG @busibuggers (ID ở `GIC_03` §2.1) | Ngân+Long | 06/12 | ✘ | Checklist "Chuẩn bị trước" `GIC_02` mục 8 đủ; Page/IG chỉ còn bài định trình diễn | ⬜ |

**P1 (chỉ sau G3, theo thứ tự `GIC_01` 7-P1):** gửi email tới hộp thư test (~0,5 ngày) · gán người duyệt theo tệp (~0,5 ngày). Mở P1 nào thì ghi vào mục 5 kèm thứ bị đánh đổi.

---

## 3. Việc Design

| ID | Việc | Ai | Hạn | Xong khi | TT |
|---|---|---|---|---|---|
| D01 | Wireframe 6 màn hình (`GIC_01` mục 9) — sản phẩm ở `thiet-ke/GIC_11` | Long (luồng Thiết kế soạn) | 28/11 | Long duyệt v0.1 của GIC_11; gửi Thùy + Ngân | ✅ (D21: `thiet-ke/GIC_11` v0.2) |
| D02 | Nhận diện sản phẩm (tên, màu, font) + mẫu xem trước FB/IG — sản phẩm ở `thiet-ke/GIC_11` + `thiet-ke/tokens.css` | Long (luồng Thiết kế soạn) | 28/11 | Long duyệt bảng màu + font trong `tokens.css`; tên ghi vào `GIC_03` mục 3 | ✅ (D21: `GIC_11` v0.2, `tokens.css` v0.2) |
| D03 | Dựng màn Tạo nội dung, Phân tích nguồn, Bảng duyệt theo wireframe `thiet-ke/GIC_11` **v0.2** và `tokens.css` **v0.2** (D21; thư viện component theo D17; giao Antigravity, Long duyệt) | Ngân | 30/11 | Long duyệt bố cục trên app deploy | ⬜ |
| D04 | Poster Smart+ 1080×1920 PNG (không logo TikTok trái quy định) + ảnh studio dọc 1080×1920 PNG cho kịch bản B (chỉ ảnh **đã công khai**, có đồng ý của người trong ảnh). Mọi ảnh/video đưa vào kho demo **không lộ logo, watermark hay tên studio** (cắt hoặc che trước khi tải lên — D18) | Long | 30/11 | 2 file PNG đã tải vào kho media của workspace demo; người thứ hai soát lại không thấy logo/watermark/tên studio | ⬜ |
| D05 | Dựng màn Lịch, Kết quả, Cài đặt (như D03, theo `GIC_11` v0.2) | Ngân | 02/12 | Như D03 | ⬜ |
| D06 | Kiểm thử khả dụng 3–5 người (xin phép ghi màn hình trước) | Long | 04/12 | Có thời gian làm tay vs dùng công cụ, tỷ lệ hoàn thành, chỗ kẹt → điền `GIC_03` mục 6 | ⬜ |
| D07 | Thiết kế slide deck | Long | 05/12 | 10–12 slide theo `GIC_01` mục 14 | ⬜ |

## 4. Việc Business

| ID | Việc | Ai | Hạn | Xong khi | TT |
|---|---|---|---|---|---|
| B01 | Chốt problem statement; điền `GIC_03` mục 🔴 | Long | 27/11 | `GIC_03` mục 1, 2 có câu trả lời | ⬜ |
| B02 | **Hỏi BTC:** hạn và định dạng nộp 4 bài, mẫu AI Declaration, máy chiếu/Wi-Fi, đăng nhập FB trên máy trình chiếu | Long | 28/11 | Điền `GIC_03` mục 7 | ⬜ |
| B03 | Kiểm lại bảng đối thủ (MBS, Buffer, Hootsuite, Later) | Long | 28/11 | Mỗi ô có link nguồn | ⬜ |
| B04 | Chọn 5–10 thông báo công khai TikTok cho bộ đo M1 | Long | 28/11 | Bảng `GIC_03` 4.1 có link + ngày | ⬜ |
| B04a | Rubric gán nhãn M1: định nghĩa 5 trạng thái, mỗi trạng thái 3 ví dụ; cơ cấu bộ đo **2 broad, 2 narrow, 1 other_product, 1 unclear** | Long+Thùy | 29/11 | Rubric viết xong; 2 người cùng hiệu chỉnh trên 3 mục trước khi gán độc lập (B06) | ⬜ |
| B05 | Điền giọng văn, 1–2 bài mẫu đã công khai, brief chiến dịch của studio (`GIC_02` mục 4.2, B1; không dữ liệu cá nhân khách; bỏ tên studio thật khỏi bài mẫu và brief — D18); chọn 1–2 bài mẫu Ecomdy Media (link) | Long | 29/11 | Đưa Ngân để seed (C06) | ⬜ |
| B06 | 2 người **gán đáp án độc lập** cho bộ M1, rồi thống nhất | Long+Thùy | 01/12 | Có 2 bảng gốc + bảng thống nhất, **trước** khi chạy công cụ | ⬜ |
| B07 | Viết kịch bản demo + lời nói 4 phút | Long | 01/12 | Khớp `GIC_02` mục 8 | ⬜ |
| B07a | Khung Executive Brief: đủ mục `GIC_01` mục 14, **chừa ô trống cho số** (M1–M5, chi phí) | Long | 29/11 | Khung 2 trang có ô trống đánh dấu rõ; không điền số ước | ⬜ |
| B08 | Executive Brief bản nháp (điền số thật vào khung B07a) | Long | 03/12 | 2 trang, đủ mục `GIC_01` mục 14 | ⬜ |
| B09 | Kế hoạch triển khai + chi phí mỗi bài (giá Gemini thật của model đã chọn) | Long+Thùy | 03/12 | Công thức `GIC_01` mục 10 có số, ghi nguồn bảng giá; token tính **cả token suy nghĩ** của Gemini, không chỉ vào + ra (thử 28/11: suy nghĩ 1.096 / tổng 1.427), số lấy từ log thật (**TC-FACT-09**), **không dùng số ước**; đơn giá giờ công marketing phải có nguồn hoặc gắn nhãn [Giả định khóa] | ⬜ |
| B10 | Chạy đo M1–M2 (dùng C19) | Long+Thùy | 04/12 | Số đo + cỡ mẫu, không làm tròn đẹp | ⬜ |
| B11 | Deck nội dung + **AI Usage Declaration** (ghi cả Gemini trong sản phẩm **và** Antigravity/model nó dùng, Claude) | Long | 05/12 | Mọi giả định gắn nhãn [Giả định khóa]; có slide/câu trả lời "Sao không dùng ChatGPT?"; AI Declaration lấy từ `tien-do/AI_USAGE_LOG.md` | ⬜ |
| B12 | Tập pitch 3 lần + luyện 9 câu Q&A (`GIC_01` mục 15) | Cả nhóm | 06/12 | Lần 3 ≤ 10 phút | ⬜ |

---

## 5. Nhật ký hằng ngày và vướng mắc

Mỗi tối thêm 1 dòng. Ghi lỗi bằng thông báo lỗi, **không dán token/khóa**.

| Ngày | Xong hôm nay (ID) | Kẹt (ID + lý do) | Quyết định / cắt phạm vi | Ngày mai |
|---|---|---|---|---|
| 27/11 | | G0 chưa đạt hạn 27/11 (C01, C02 chưa xong); còn hạn chót trưa 28/11 | Long dặn dừng code tới khi chốt kiến trúc → thêm cổng K0 | Long chốt K0; Long làm C01; Thùy làm C02 |
| 28/11 | C01 phần lớn (app PostPilot Demo, đăng Page 00:37, đăng IG 00:52 qua URL ký từ bucket riêng tư); G1 ý "IG nhận URL ký" đạt | Thêm vai trò app cho Thùy, Ngân (trước C15) | Giữ D16 kho riêng tư, bỏ phương án dự phòng. Lưu ý code: gửi `message` qua body/mã hóa URL (đặt trên URL bị cắt ở dấu "(") | **G0 đạt 01:38** (insights 00:55, Gemini 01:38). Code Gemini phải retry khi 503 (`gemini-4-hydrogen` quá tải) | K0; B09 tính chi phí/bài từ giá đã ghi. **Thứ tự mới (Q-10, Long chốt 02:18), Thùy + Ngân lưu ý:** 29/11 xong C03, C04, C05 (G1) · 30/11 lõi C13 duyệt + lõi C15 đăng thật, Thùy hỗ trợ C15 (G0.5 tối 30/11) · 01–02/12 pipeline C07–C12 + kho media/cài đặt (C06a, C06) + ảnh C09 (G2 02/12) · 03/12 C14 scheduler, C16 chỉ số, C17 1 nháp email (G3) |
| 28/11 (14:30) | **K0 đạt** (họp nhóm, D17); D01, D02 xong (D21: GIC_11 v0.2, tokens.css v0.2) | — | D17 kiến trúc; D21 moodboard + wireframe; D22 mô tả MVP + 5 lớp chuẩn bản nháp, bỏ lưu video; RAG theo `kien-truc/K1` (+~1,5 ngày-người: Ngân +5 giờ C04/C06, Thùy +6 giờ C11/C12; dòng C16 +1 giờ của K1 thay bằng D23 lúc 15:29: bài mẫu + số tương tác ở C06, ưu tiên bài điểm cao ở C11, ~nửa ngày) | Bắt đầu code ngay. **⚠ Họp 21:00 xem lại tải Thùy ở G2:** C07, C08, C10, C11, C12 dồn 01–02/12 cộng thêm 6 giờ (C11 +4, C12 +2); cân nhắc chuyển 1 việc sang Ngân/Long hoặc áp phương án cắt 1 |
| 29/11 | | | | |
| 30/11 | | | | |
| 01/12 | | | | |
| 02/12 | | | | |
| 03/12 | | | | |
| 04/12 | | | | |
| 05/12 | | | | |
| 06/12 | | | | |

## 6. Phương án cắt nếu trễ (quyết sẵn, theo thứ tự cắt trước)

> Lịch dạng tuần/danh sách và dashboard chỉ bảng số đã thành **mặc định** (C14, C16), không còn là phương án cắt.

1. Nếu trượt G2: cắt phần **ưu tiên bài điểm tương tác cao** (D23, trong C11) trước, **giữ bài mẫu người dùng đưa vào** (`K1` mục 5).
2. Link → chỉ dán văn bản (giữ thông báo lỗi E1).
3. Scheduler tự chạy → chỉ "Đăng ngay" trong demo (vẫn lưu giờ hẹn). Làm mất bước ⑦ của G3 → **không được tự áp dụng**; chỉ dùng khi trượt G3 và **Long quyết lại D20**; khi đó phải nói rõ lúc pitch.

> Kịch bản B không đăng thật đã là mặc định theo Q-10 (bước 9 của G3).

Không cắt: trích dẫn nguồn, bảng tệp, cờ Chặn, duyệt trước khi đăng, đăng thật FB + IG.

---

## 7. Lộ trình (ngoài 9 bước P0 — D20, không làm trước 05/12)

- Tự lấy số liệu bài đã đăng để học (D23; P0 chỉ có bản nhẹ: người dùng nhập số tương tác cho bài mẫu).
- "Gửi đồng loạt", gợi ý khung giờ, xem lịch tuần/tháng (C14).
- Bản nháp tin nhắn và nhiều bản email theo tệp (C17).
- Biểu đồ trên dashboard (C16).
- Lưu và xử lý video (D22, D10).
- P1/P2 trong `GIC_01` mục 7.
