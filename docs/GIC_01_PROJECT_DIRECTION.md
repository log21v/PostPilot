# GIC 2026 — Hướng đi dự án (bản chính thức)
## Đề 3: Multi-Channel Content Tool — Adapt, Schedule, Approve, Publish

**Phiên bản:** 1.0 — 27/11/2026
**Vai trò file:** nguồn chính thức về phạm vi, quyết định và giả định của dự án. Nếu file khác mâu thuẫn với file này, **file này được ưu tiên**.
**File liên quan:** `GIC_02_SCENARIO.md` (kịch bản chi tiết), `GIC_03_TEAM_INPUT.md` (thông tin nhóm điền), brief cuộc thi, `ECOMDY_OVERVIEW.md`.

> **Quy ước nhãn**
> - **[Xác nhận]**: Ecomdy nói trực tiếp (anh Nguyên hoặc mentor tech lead) hoặc có trong brief/tài liệu chính thức.
> - **[Giả định khóa]**: nhóm tự quyết vì không còn thời gian hỏi Ecomdy. Dùng như yêu cầu, nhưng phải nói rõ là giả định khi trình bày.
> - **[Hư cấu demo]**: dữ liệu, nhân vật, thương hiệu tạo ra để demo.

---

## 1. Bối cảnh cuộc thi

- **Cuộc thi:** Greenwich Industry Challenge 2026, đối tác doanh nghiệp Ecomdy.
- **Đề đã chọn:** #3 Multi-Channel Content Tool. Yêu cầu chung của mọi đề: **working demo** và **measurable value**.
- **Final Pitching:** thứ Hai **07/12/2026**, 13:30–17:00. Mỗi đội 10 phút trình bày + demo, 7 phút Q&A.
- **Bài nộp:** brief cuộc thi liệt kê Executive Brief; Pitch Deck 10–12 slide; Working Prototype/PoC + Implementation Plan; AI Usage Declaration. **Hạn 06/12** [Xác nhận: BTC, qua Long 28/11]. **D38 (30/11):** vẫn nộp đủ 4 bài theo đề, kể cả AI Usage Declaration (ghi chú 28/11 "không cần định dạng nộp, không cần AI Declaration" không còn áp dụng). Hội trường có màn LED và Wi-Fi.
- **Thang điểm:** Innovation & Solution Quality 20 · Business Feasibility & Impact 20 · Problem Understanding 15 · Technology 15 · Design 15 · Interdisciplinary Integration 10 · Final Pitch & Q&A 5.
- **Quy tắc đạo đức của brief:** không đưa dữ liệu mật lên nền tảng AI công khai; ghi nguồn; xin phép trước khi khảo sát/phỏng vấn; nhóm chịu trách nhiệm về độ chính xác và bản quyền dù có dùng AI.

---

## 2. Insight đã thu thập

### Từ anh Vĩnh Nguyên (Nemo), Head of Global Marketing — email [Xác nhận]

- Vấn đề của đề 3 **không nằm nhiều ở schedule và post**, mà ở việc nắm được cập nhật mới trong ngành rồi điều chỉnh theo đúng thông tin khách hàng Ecomdy cần.
- Ví dụ công khai: **TikTok Smart+ (2024)**. Mỗi loại nhà quảng cáo có cách áp dụng khác nhau, nên khi truyền thông phải **phân loại thông tin đúng với tệp nhà quảng cáo** sẽ dùng.
- **Nguồn tin:** chủ yếu từ TikTok trực tiếp (tin nhắn, thông báo, thảo luận, tài liệu/hướng dẫn) vì Ecomdy là đối tác chính thức và được thử nghiệm sớm; update lớn thì có trên TikTok Newsroom.
- **Phân tệp khách hàng:** lưu trên CRM của từng team đang chăm sóc tệp đó. Không có một người quyết định khách nào bị ảnh hưởng; việc truyền thông do **team Marketing và team Sale/Support** của tệp đó quyết định.
- **Kênh:** lý tưởng là mọi khách hàng nhận thông tin **cùng lúc** trên social, tin nhắn và email.
- **Duyệt:** bắt buộc có người chuyên môn kiểm duyệt trước khi gửi/đăng, nhất là với thương hiệu lớn như Ecomdy.
- **Chỉ số quan trọng nhất:** **độ chính xác khi phân loại khách hàng**. Số lần sửa nội dung không quan trọng, vì quan điểm là **đưa thông tin sát nhất với thông báo chính thức**.

### Từ mentor tech lead — họp 27/11/2026 [Xác nhận]

- Ecomdy làm giải pháp e-commerce cho doanh nghiệp (B2B) và thương hiệu cá nhân; cùng hệ sinh thái có DNES.
- Sản phẩm dùng cho **Ecomdy và khách hàng của Ecomdy** để quản lý nội dung **theo từng doanh nghiệp/cá nhân**.
- Nỗi đau lớn nhất: **tối ưu nội dung đăng bài**. Khi có thông tin mới, nhân viên marketing tốn sức nhất ở việc soạn content cho từng mạng xã hội và chỉnh ấn phẩm/video đúng định dạng từng nền tảng (dọc, vuông, ngang).
- Mong muốn thêm: gợi ý lịch theo chiến dịch/kế hoạch quý/kho ảnh; gợi ý theo trend; thu thập reach, tương tác và học từ đó; giữ thương hiệu, giọng văn; tránh từ ngữ/chủ đề nhạy cảm; học văn phong từ bài mẫu khách thích.
- Lịch đăng: **người dùng tự chọn**, đồng thời có tuyến bài công cụ tự đề xuất.
- Dễ dùng cho **người non-tech** và cho **cả team**. Sản phẩm dạng **web**.
- Đội tech Ecomdy đề xuất **Gemini API**. Dùng tài khoản developer của các nền tảng để đăng và lấy số liệu.
- **Không được tự đăng** khi người dùng chưa duyệt.

### Đối chiếu hai nguồn

| | Kết luận |
|---|---|
| **Đồng thuận** | Khâu **adapt** (soạn và điều chỉnh) tốn công nhất; bắt buộc **người duyệt**; **đa kênh**; dùng cho **team** |
| **Khác biệt 1** | Nguyên: adapt theo **tệp khách**. Mentor: adapt theo **nền tảng**. → Làm cả hai trục: **tệp khách × kênh** |
| **Khác biệt 2** | Nguyên: **bám sát nguồn chính thức**. Mentor: **sáng tạo theo giọng thương hiệu, trend**. → Hai **chế độ nội dung** (mục 5) |
| **Khác biệt 3** | Nguyên: social + tin nhắn + email. Mentor/nhóm: mạng xã hội. → MVP đăng thật Facebook/Instagram; email/tin nhắn là bản nháp |
| **Chưa ai xác nhận** | Người dùng hằng ngày chưa được hỏi trực tiếp; cả hai nguồn là cấp quản lý/kỹ thuật |

---

## 3. Nhật ký quyết định (đã chốt)

| # | Quyết định | Lý do |
|---|---|---|
| D1 | Chỉ làm **đề 3** | Tập trung một vấn đề theo yêu cầu brief |
| D2 | Nền tảng đầu tiên: **Facebook Page + Instagram professional** | Nhóm chốt; API Meta tài liệu rõ, demo đăng công khai được |
| D3 | Sản phẩm dạng **web app** | Mentor đề xuất; dễ tiếp cận cho mọi người |
| D4 | Mô hình AI: **Gemini API** | Đội tech Ecomdy đề xuất |
| D5 | **Hai chế độ nội dung:** "Cập nhật chính thức" và "Chiến dịch" | Gộp insight của anh Nguyên và mentor vào một sản phẩm |
| D6 | **Không bao giờ tự đăng/gửi khi chưa duyệt** | Cả hai nguồn yêu cầu |
| D7 | Demo **chỉ dùng dữ liệu công khai hoặc hư cấu** | Điều khoản Gemini bản miễn phí và quy tắc đạo đức của brief |
| D8 | **Danh sách tệp khách cấu hình được** theo từng workspace; demo dùng 5 tệp giả định | Không phụ thuộc cách chia tệp nội bộ chưa biết của Ecomdy |
| D9 | Email/tin nhắn trong MVP là **bản nháp xuất ra**; gửi email tới hộp thư test là P1 | Giữ phạm vi 10 ngày |
| D10 | **Không làm video** trong MVP (chỉ ảnh). *Họp 28/11: bỏ cả lưu trữ video, khung tải lên từ chối video* | Thời gian; xử lý video nặng |
| D11 | **Không làm gợi ý theo trend** trong MVP; đưa vào lộ trình | Grounding with Google Search là dịch vụ trả phí, có điều khoản riêng |
| D12 | **Tự viết scheduler** cho cả hai nền tảng | Instagram API không có tham số hẹn giờ |
| D13 | Đăng thật lên **Page/Instagram test của nhóm**, ghi rõ là demo, không dùng như kênh chính thức của Ecomdy | Tránh gây hiểu nhầm danh tính thương hiệu |
| D14 | Mốc Final Pitching: **07/12/2026** | Agenda chi tiết của brief |
| D15 | *(đã sửa bởi D18)* Kịch bản B dùng **DISO Media** (thương hiệu thật của Long) thay Lá Sương [Hư cấu]; chỉ dữ liệu đã công khai, đăng lên Page/IG test của đội | Long chọn 27/11/2026: dữ liệu thật thuyết phục hơn, Long nắm rõ giọng thương hiệu |
| D16 | **Kho media riêng tư theo workspace**; lúc đăng, server tạo **URL ký tạm**, không lưu URL ký. **Đã thử 28/11/2026:** Instagram nhận ảnh từ bucket Supabase riêng tư qua URL ký (Graph API Explorer, xem GIC_03 mục 2.1), không cần dự phòng | Long chốt 27/11/2026 (GIC_03 mục 2): sản phẩm bàn giao cho doanh nghiệp, kho ảnh/video là tài sản riêng của từng doanh nghiệp |
| D18 | **Sửa D15:** vẫn dùng dữ liệu thật của studio kỷ yếu của Long (DISO Media) — brand guideline, kho ảnh/video, văn phong — nhưng **ẩn hoàn toàn tên và logo** trong demo, slide, bài đăng; tên hiển thị trong demo là tên đặt riêng | Long chốt 27/11/2026: mục tiêu là thử công cụ trên dữ liệu thực tế, không cần quảng bá thương hiệu |
| D19 | Model Gemini chính: **`gemini-3.8-flash`** cho cả 4 bước pipeline; code tự thử lại khi gặp 503/429 | Long chốt 28/11/2026: đạt thử structured output bước 1 trên Free tier; `gemini-4-hydrogen` bị 503 khi thử. Giá chưa tra |
| D20 | **Cột sống trước, P0 = 9 bước demo** (mục 7). Dựng "cột sống đăng được" xong trước tối 30/11 (cổng G0.5): đăng nhập, 1 workspace, 1 ContentItem hard-code, duyệt, đăng thật FB + IG, hiện ID; Gemini lắp sau | Long chốt 28/11/2026 02:18 (Q-10, luồng Quản lý; nguồn `quan-ly/QL_PHAN_BIEN_RA_SOAT_DOC_LAP_28-11.md` mục 5): giảm rủi ro không kịp phần đăng thật |
| D17 | **Kiến trúc:** một app Next.js + TypeScript (giao diện + server) trên Vercel; Supabase (Postgres, Auth, Storage riêng tư theo D16: 1 bucket riêng tư, thư mục theo workspace; RLS bật trên mọi bảng không kèm luật, mọi truy cập qua server kiểm Membership; tải file lên bằng URL có ký); job đăng theo lịch do **Supabase Cron mỗi 1 phút** gọi endpoint có khóa bí mật (dự phòng cron-job.org; không dùng cron Vercel); giữ khung `Web_Product_Pilot`; chia thư mục Thùy / Ngân, chung `lib/types`; Git + PR | Long chốt trong họp nhóm 28/11/2026 14:30; câu chốt theo `kien-truc/K0_DE_XUAT_KIEN_TRUC.md` v1.1. Cổng K0 đạt |
| D21 | **Moodboard + wireframe:** `thiet-ke/GIC_11_HE_THONG_THIET_KE.md` v0.2, `thiet-ke/PostPilot_Moodboard_Wireframe_v0.2.pdf`, `thiet-ke/tokens.css` v0.2 | Long chốt trong họp nhóm 28/11/2026 14:30 |
| D22 | **Mô tả MVP + chuẩn bản nháp** (mục 7): người dùng đưa link hoặc nội dung kèm ảnh (không video) → công cụ tối ưu bài cho từng nền tảng (MVP: Facebook, Instagram), xem được số liệu chi tiết của bài, AI học giọng văn/bản chất thương hiệu và bài mẫu người dùng đưa vào. Mỗi bản nháp phải qua 5 lớp: thương hiệu, RAG, quy tắc bất biến, tệp khách đọc được, đề xuất của mentor và anh Nguyên | Long chốt trong họp nhóm 28/11/2026 14:30; quy tắc ở `RAG_GIAI_THICH_VA_RULES.md` và `FIX_RULE_META_CONTENT.md` (thư mục gốc) |
| D23 | **Học từ bài tương tác cao — bản nhẹ:** người dùng đánh dấu bài mẫu và nhập số tương tác (reach, like, bình luận, lưu, chia sẻ); khi viết, hệ thống ưu tiên bài mẫu điểm cao làm ví dụ (RAG mức 0, `KnowledgeDocument` loại sample_post). Nằm trong 9 bước P0, ước tính ~nửa ngày. Tự lấy số liệu bài đã đăng để chọn mẫu là **lộ trình** | Long chốt 28/11/2026 15:29 (thẻ quyết định); trang test ít tương tác nên demo bằng bài thật của studio (ẩn danh theo D18) |
| D24 | **Khớp GIC_01 với FIX_RULE (K1 §4):** (1) `Check.severity` = block/review/info, cờ review chặn đăng tới khi người duyệt quyết; (2) không thêm trạng thái "Đang kiểm"; (3) `Check` thêm `rule_id`, `overridable`; `overridable=false` thì server không cho bỏ qua (§8) | Long xác nhận "OK cả 3" 28/11/2026 15:30 (luồng Kiến trúc) |
| D25 | **Ai nhận bản nháp email/tin nhắn (Q-01):** mọi tệp ở trạng thái **áp dụng**, **có điều kiện**, **áp dụng sản phẩm khác** đều nhận email + tin nhắn; tệp **chưa rõ** chưa có bản nháp, chờ input chuyên môn. Smart+ (GIC_02 A4): 4 email + 4 tin nhắn (S1–S4) | Long chốt 28/11/2026 17:21 (phương án 1, luồng Sơ đồ); khớp ý anh Nguyên "mọi khách nhận thông tin cùng lúc" |
| D26 | **Không làm OCR chữ trong ảnh** ở MVP; người duyệt xem preview ảnh; Gemini đọc ảnh là lộ trình (Q-17) — *sửa một phần bởi D35* | Long giao Quản lý chọn phương án "đạt MVP, thuận tiện nhất" (28/11/2026 22:54); tiết kiệm ~0,5 ngày |
| D27 | **Không dùng thư viện UI** (shadcn/ui, lucide-react); component tự viết theo `thiet-ke/tokens.css` (Q-08) | Như D26; ít phụ thuộc, khớp D21 |
| D28 | **Migration Supabase chạy bằng SQL Editor** theo thứ tự tên file, mỗi file chạy lại được, không dùng CLI; Long (chủ repo) nhập repo vào Vercel và điền biến môi trường (Q-18) | Như D26 |
| D29 | **Giữ đo M1 bản nhỏ:** ~3 thông báo công khai × 5 tệp (~1 giờ), AI gợi ý danh sách, Long duyệt; thay bộ 5–10 thông báo (B04 đã hủy). Số liệu thật, ghi rõ cỡ mẫu nhỏ khi pitch | Long chốt 28/11/2026 23:00 (thẻ quyết định, luồng Quản lý): M1 là số duy nhất chứng minh chia tệp đúng (A6) |
| D30 | **Thời gian pilot nội bộ (giai đoạn 1) là 2–3 tháng**, thay cho 4–6 tuần; giai đoạn 2 giữ 6–8 tuần, chờ Long xác nhận riêng | Long chọn "Xác nhận 2–3 tháng" trên thẻ quyết định, 29/11/2026 (sau câu trả lời trong luồng Executive Brief: "dự kiến khoảng 2–3 tháng để đạt hiệu quả tốt nhất") |
| D31 | **Mức suy nghĩ Gemini = `LOW`** cho bước 1 rút dữ kiện; bước 2 phân tệp tạm cũng `LOW`, ghi số đo khi chạy thật. Nếu lần chạy Smart+ thật làm mất điều kiện đi kèm của ROAS 52% hoặc GMV 30% thì quay về mức mặc định (Q-AG-4) | Long chốt 30/11/2026 00:43 (luồng Cập nhật thông tin đội), trả lời báo cáo Thùy 30/11. Thử 29–30/11: cùng 7 dữ kiện, 0 cờ; 7 s so với 16 s; ~0,0039 so với ~0,0077 USD |
| D32 | **Thử lại khi Gemini trả 504:** đúng 1 lần (429/503 giữ tối đa 4 lần gọi); giảm giới hạn mỗi lần gọi từ 90 s xuống ~45 s (Q-AG-6) | Long chốt 30/11/2026 00:43 (luồng Cập nhật thông tin đội), trả lời báo cáo Thùy 30/11 |
| D33 | **Bật gọi Gemini và đọc link nguồn trên bản Vercel** trước khi có đăng nhập, để 3 thành viên test; bỏ chặn `NODE_ENV=production`. Long đã đặt hạn mức chi tiêu trên Google API. Khi C05 gộp, thêm kiểm Membership ngay (Q-AG-7, Q-AG-8) | Long chốt 30/11/2026 00:43 (luồng Cập nhật thông tin đội), trả lời báo cáo Thùy 30/11. Link Vercel chỉ 3 thành viên biết; không chia sẻ link ra ngoài trước C05 |
| D34 | **Từ cấm của workspace:** mức block nhưng `overridable=true`; bỏ qua phải ghi lý do (Q-AG-2, theo D24) | Long chốt 30/11/2026 00:43 (luồng Cập nhật thông tin đội), trả lời báo cáo Thùy 30/11 |
| D35 | **Đầu vào MVP bắt buộc có ảnh + nội dung** (mô tả hoặc link bài viết). **AI tham gia đổi tỷ lệ ảnh theo nền tảng** để không cắt mất chữ/element khi ép tỷ lệ (đưa P1 "cắt ảnh giữ chủ thể bằng Gemini" vào MVP; sửa một phần D26: Gemini đọc ảnh để tìm vùng cần giữ được làm ở MVP, OCR kiểm chữ vẫn không làm). **Tạo ảnh từ chữ là lộ trình**, làm thêm nếu MVP xong sớm | Long chốt 30/11/2026 01:16 (luồng Lập trình viên). Cách làm đề xuất, chưa chốt: Gemini trả JSON vùng chữ/chủ thể, sharp cắt 4:5 bao trọn vùng đó, không vừa thì thêm viền; người dùng xem trước và chọn. Ảnh hưởng: Ngân (`lib/image`) + 1 lời gọi Gemini (Thùy), ước ~0,5 ngày chưa kiểm chứng |
| D36 | **Ảnh kịch bản B (Nắng Sân Trường Studio), kể cả ảnh có học sinh, được gửi qua Gemini** để tìm vùng giữ khi đổi tỷ lệ (D35); **chỉ dùng key trả phí** (không dùng key Free tier cho ảnh có người). Ẩn danh D18 vẫn áp dụng cho mọi bài đăng/slide (R28) | Long chọn "Cho gửi, dùng key trả phí" trên thẻ quyết định 30/11/2026 01:22. QA đề xuất không gửi; Long chọn khác |
| D37 | **Câu hỏi Thùy 30/11 (Q-AG-9…13):** (9) máy tự ngắt sau 45 s (lỗi hủy, không mã) tính như 504, thử lại 1 lần, dùng chung lượt 504; (10) sửa chỉ dẫn bước 2 (truyền sản phẩm chính) để S2 ra `other_product`, chạy lại 1 lần (~0,004 USD); (11) bước 3 viết bài dùng mức `LOW`, chạy thật 2 lần (Smart+ và brief NST, ~0,04 USD); (12) nối bước 3 + bước 4 vào màn Tạo nội dung ngay (hiện bản nháp + cờ), màn Duyệt C13 của Ngân làm riêng; (13) đo tỷ lệ bắt thật của bước 4: 3 lần gọi (~0,06 USD), cho thêm 1 script chạy tay | Long đồng ý cả 5 đề xuất, 30/11/2026 13:18 (luồng Cập nhật thông tin đội). Tổng chi phí thử < 0,15 USD |
| D38 | **Vẫn nộp đủ 4 bài theo đề:** Executive Brief; Pitch Deck 10–12 slide; Working Prototype/PoC + Implementation Plan; **AI Usage Declaration**. Đảo lại ghi chú 28/11 ("không cần định dạng nộp, không cần AI Declaration"). Hạn nộp 06/12 giữ nguyên; AI Declaration làm trước G5 (05/12) từ `tien-do/AI_USAGE_LOG.md` | Long xác nhận 30/11/2026 15:39 khi chốt `00_GEMINI_AUDIT/01_NORTH_STAR_BASELINE.md` (qua luồng Tổng quản lý) |
| D39 | **Mở rộng người dùng:** ngoài team marketing Ecomdy và thương hiệu Ecomdy hỗ trợ (A7), còn **chủ doanh nghiệp, team marketing của thương hiệu khác và cá nhân** (người làm nội dung một mình) | Long xác nhận 30/11/2026 15:39 khi chốt `00_GEMINI_AUDIT/01_NORTH_STAR_BASELINE.md` (qua luồng Tổng quản lý). Ảnh hưởng §6, §10, Executive Brief, deck |
| D40 | Q-AG-14, Q-AG-15: (14) bước 2 (phân nhóm) thêm chỉ dẫn "nguồn không nhắc tới tệp nào thì chọn Chưa rõ, không suy luận ra Có điều kiện", chạy lại **1 lần** (~0,004 USD) để S5 ra đúng; (15) cờ "từ cấm" do Gemini gắn trên đoạn chỉ có emoji hạ từ Chặn xuống **Cần người duyệt**, khớp GIC_07 F-B2-13 và luật code VOICE_EMOJI; sửa code, không gọi Gemini | Long chọn trên thẻ quyết định 30/11/2026 18:22, từ báo cáo Thùy T10–T14 (PR #16–#20) |
| D41 | Q-AG-16 và chi phí thử: (1) bước 3 (viết bài) **bỏ việc tự chèn tên nhóm khách** vào nội dung bài (tên nhóm là nhãn nội bộ); (2) cho Thùy chạy lại bước 1–4 trên Vercel **1 lần** sau khi gộp PR #26–#28 để kiểm lưu DB thật (~0,05 USD); **nâng mức chi thử Gemini của D37 từ 0,15 lên 0,25 USD** | Long chọn trên thẻ quyết định 01/12/2026 18:19, từ báo cáo Thùy 01/12 (T15, T3/T4, T6, T7) |

Khi nhóm chốt thêm điều gì, ghi thêm dòng D… vào bảng này. Việc chưa chốt gọi bằng số tạm Q-xx (xem `quan-ly/GIC_08_BAN_DO_NGUON_SU_THAT.md` mục 5). D17 = kiến trúc (chốt 28/11).

---

## 4. Giả định đã khóa (thay cho câu hỏi chưa kịp hỏi Ecomdy)

| # | Giả định | Căn cứ | Nếu giám khảo hỏi |
|---|---|---|---|
| A1 | Tệp khách được chia theo **loại nhà quảng cáo**: người bán có website, người bán TikTok Shop, nhà phát hành game/app, doanh nghiệp dịch vụ, agency | Anh Nguyên nói Smart+ có practice khác nhau theo loại advertiser; Ecomdy công khai phục vụ các nhóm này (Ecomdy Media, Ecombator/TikTok Shop, Ecomdy Global Gaming, sự kiện Services on TikTok 2026, dịch vụ white-label) | "Danh sách tệp cấu hình được. Ecomdy nhập đúng cách chia tệp trong CRM của họ, công cụ dùng theo." |
| A2 | "Tin nhắn" là các kênh chat như Zalo/Telegram/WhatsApp | Kênh liên hệ công khai của Ecomdy Global Gaming gồm Zalo, WhatsApp, Telegram | "MVP tạo bản nháp tin nhắn ngắn dùng được cho mọi kênh chat; kết nối Zalo OA là bước sau." |
| A3 | Bài công khai trên Page **không chia theo tệp**; nội dung theo tệp đi qua kênh gửi riêng | Một bài trên Page hiển thị cho mọi người theo dõi | "Bài công khai là thông báo chung có chỉ dẫn cho từng nhóm; nội dung chi tiết theo tệp gửi qua email/tin nhắn." |
| A4 | Thông tin TikTok gửi trước cho đối tác có thể là thông tin chưa công bố | Anh Nguyên nói nguồn chính là kênh trực tiếp từ TikTok | "Demo chỉ dùng nguồn công khai. Bản thật cần Gemini trả phí hoặc hạ tầng doanh nghiệp, và Ecomdy kiểm tra cam kết bảo mật với TikTok." |
| A5 | Người duyệt nội dung theo tệp là người của team Sale/Support phụ trách tệp đó | Anh Nguyên nói truyền thông do Marketing và Sale/Support của tệp quyết định | "Mỗi tệp gán một người duyệt; bài công khai do Marketing duyệt." (P1) |
| A6 | Chỉ số chính: **độ chính xác phân tệp**; thứ hai: **bám nguồn** | Anh Nguyên nói rõ | Trình bày số đo ở mục 11 |
| A7 | Người dùng hằng ngày là nhân viên marketing, phần lớn non-tech | Mentor | Kết quả kiểm thử khả dụng |
| A8 | Ngôn ngữ giao diện và nội dung mặc định: **tiếng Việt** | Khách hàng chính ở Việt Nam; giám khảo tại Đà Nẵng | "Có thể thêm tiếng Anh cho khách quốc tế trong lộ trình." (nhóm xác nhận trong `GIC_03`) |

---

## 5. Problem statement và định vị

### Problem statement

> **Team marketing của Ecomdy, các thương hiệu Ecomdy hỗ trợ, chủ doanh nghiệp, team marketing của thương hiệu khác và cá nhân tự làm nội dung** *(ba nhóm cuối: `[Giả định khóa]`)* cần biến một thông tin mới thành nội dung đúng người đọc và đúng kênh. Hiện họ phải tự đọc nguồn, tự đoán ai bị ảnh hưởng, hỏi thêm người có chuyên môn, rồi soạn lại câu chữ và chỉnh ảnh cho từng nền tảng — khâu tốn công nhất và dễ sai nhất. Sai một claim hoặc sót một nhóm khách là mất uy tín thương hiệu, trong khi một thương hiệu lớn không được phép đăng sai.

Ghi chú khi trình bày: dựa trên 2 nguồn từ Ecomdy (cấp quản lý và kỹ thuật) và kiểm thử với người dùng thay thế; chưa phỏng vấn nhân viên Ecomdy làm hằng ngày.

### Định vị

> Từ **một nguồn tin hoặc một ý tưởng** → bộ nội dung **đúng người, đúng kênh, đúng giọng thương hiệu**, có **trích nguồn**, được **người duyệt** trước khi đăng.

### Hai chế độ nội dung

| | **Cập nhật chính thức** | **Chiến dịch** |
|---|---|---|
| Ví dụ | TikTok ra Smart+, policy mới | Ra mắt sản phẩm, khuyến mãi, sự kiện |
| Ưu tiên | Chính xác, đúng tệp khách | Giọng thương hiệu, thu hút |
| AI được làm | Trích dữ kiện, phân tệp, viết lại sát nguồn | Viết sáng tạo trong khuôn giọng thương hiệu |
| AI không được làm | Thêm thông tin, con số, lời hứa không có trong nguồn; khái quát hóa số liệu | Đưa claim chưa xác nhận, chủ đề nhạy cảm, claim sức khỏe/pháp lý |
| Hiển thị bắt buộc | Đoạn trích nguồn cho từng ý; bảng tệp khách | Cờ cảnh báo claim |
| Gốc insight | Anh Nguyên | Mentor tech lead |

Hai chế độ dùng chung phần chỉnh ảnh, duyệt, lịch, đăng và đo lường.

---

## 6. Người dùng

| Vai trò | Ai | Việc chính trong công cụ |
|---|---|---|
| **Biên tập viên** | Nhân viên marketing Ecomdy hoặc nhân viên content của thương hiệu khách | Nhập nguồn, chỉnh bản nháp, gửi duyệt, lên lịch |
| **Người duyệt** | Marketing Lead; (P1) người Sale/Support phụ trách tệp | Duyệt / yêu cầu sửa / từ chối |
| **Quản trị workspace** | Chủ thương hiệu hoặc quản lý | Cấu hình hồ sơ thương hiệu, tệp khách, kết nối kênh, mời thành viên |

**Nhóm người dùng (D39):** team marketing Ecomdy; thương hiệu Ecomdy hỗ trợ (A7); **chủ doanh nghiệp**; **team marketing của thương hiệu khác**; **cá nhân** làm nội dung một mình (một người giữ cả 3 vai trò trên).

Workspace = một thương hiệu. Một người có thể thuộc nhiều workspace (phù hợp với agency như Ecomdy quản lý nhiều khách).

---

## 7. Phạm vi sản phẩm

### P0 — bắt buộc trong demo 07/12

**Mô tả MVP (D22, họp 28/11):** người dùng đưa link hoặc nội dung kèm ảnh (không video); hệ thống tối ưu nội dung cho từng nền tảng (MVP: Facebook + Instagram; nền tảng khác là lộ trình); xem được số liệu chi tiết của bài đã đăng; AI học giọng văn, tính cách thương hiệu và bài mẫu người dùng đưa vào; bài mẫu có số tương tác cao được ưu tiên làm ví dụ (D23).

**Chuẩn của mọi bản nháp (D22)** — bản nháp chỉ được gửi duyệt khi qua đủ 5 lớp:
1. **Thương hiệu:** đúng giọng văn, tính cách, xưng hô, từ cấm của workspace (hồ sơ thương hiệu).
2. **RAG:** chỉ dùng tri thức của đúng workspace, đã duyệt, còn hiệu lực; mỗi claim truy về `fact_id`/nguồn; thiếu thì hỏi, không đoán. Làm ở **mức 0** (dữ liệu có cấu trúc trong Postgres, lọc theo workspace, chưa cần vector DB) — theo `RAG_GIAI_THICH_VA_RULES.md` mục 6 và 12.
3. **Quy tắc bất biến khi đăng:** từ/chủ đề nhạy cảm, claim, quyền ảnh, quy cách ảnh/caption theo nền tảng; mức `BLOCK` / `REVIEW` / `INFO` — theo `FIX_RULE_META_CONTENT.md`.
4. **Tệp khách:** bài viết cho đúng tệp sẽ đọc (bảng tệp S1–S5 ở chế độ Cập nhật; đối tượng trong brief ở chế độ Chiến dịch).
5. **Đề xuất của mentor và anh Nguyên** (mục 2): bám nguồn chính thức, phân tệp đúng, người duyệt bắt buộc, dễ dùng cho người non-tech.

**Định nghĩa xong P0 (D20):** P0 xong khi demo chạy đủ 9 bước sau.

1. Đăng nhập, vai trò đúng.
2. Dán link, ra dữ kiện có trích dẫn khớp nguyên văn.
3. Bảng tệp S1–S5, có tệp "Chưa rõ".
4. 2 bài công khai FB + IG, có 1 cờ Chặn đã sửa.
5. Ảnh 9:16 → 4:5 JPEG.
6. Duyệt + lịch sử ai/khi nào.
7. Lên lịch 1 bài, scheduler tự đăng.
8. Đăng ngay FB + IG, hiện 1 chỉ số.
9. Kịch bản B 30–60 giây: giọng NST, chặn claim cấm, không đăng thật.

Phụ: xuất 1 nháp email. Mọi thứ ngoài danh sách này là **lộ trình**, khi pitch phải nói rõ.

**Thứ tự build (D20):** cột sống đăng được trước (xong tối 30/11, cổng G0.5), Gemini lắp sau.

**Danh sách tính năng chi tiết** (tham khảo khi làm 9 bước trên; phần nào không phục vụ 9 bước thì coi là lộ trình):

1. **Workspace** theo thương hiệu (ít nhất 2: Ecomdy demo và một thương hiệu khách hư cấu); đăng nhập; 2 vai trò (Biên tập viên, Người duyệt).
2. **Hồ sơ thương hiệu:** mô tả giọng văn, 1–3 bài mẫu thương hiệu thích, từ/chủ đề/claim cấm, CTA mặc định.
3. **Tệp khách hàng cấu hình được:** tên, mô tả, tiêu chí nhận diện.
4. **Đầu vào:** văn bản dán vào; link (lấy nội dung trang, nếu thất bại thì yêu cầu dán văn bản); ý tưởng kèm ảnh.
5. **Pipeline Gemini 4 bước** (mục 8): trích dữ kiện → phân tệp → sinh phiên bản → kiểm tra.
6. **Bảng tệp khách** (chế độ Cập nhật): áp dụng / có điều kiện / không áp dụng / áp dụng sản phẩm khác / chưa rõ, kèm lý do và dữ kiện dẫn chứng. Mục "chưa rõ" có ô ghi **input chuyên môn**.
7. **Phiên bản:** Facebook (công khai), Instagram (công khai), bản nháp email + tin nhắn cho từng tệp ở trạng thái áp dụng / có điều kiện / áp dụng sản phẩm khác; tệp chưa rõ không có bản nháp, chờ input chuyên môn (D25).
8. **Kiểm tra tự động** gắn cờ: ý không có trong nguồn, khái quát hóa số liệu, từ/claim cấm, chủ đề nhạy cảm, quy cách nền tảng, mâu thuẫn ngay trong nguồn. Cờ mức "chặn" phải được xử lý trước khi duyệt.
9. **Chỉnh ảnh (D35):** đầu vào bắt buộc có ảnh. Phát hiện tỷ lệ/định dạng không hợp lệ cho Instagram (ví dụ 9:16, PNG); **AI (Gemini đọc ảnh) tìm vùng chữ/chủ thể cần giữ** rồi tạo bản 4:5 không cắt mất vùng đó (không vừa thì thêm viền), người dùng xem trước và chọn; xuất JPEG. Schema JSON vùng ảnh: chưa chốt.
10. **Duyệt:** gửi duyệt, duyệt, yêu cầu sửa kèm bình luận, từ chối; sửa sau khi duyệt → phải duyệt lại; lịch sử phiên bản.
11. **Lịch:** người dùng chọn giờ; tùy chọn "gửi đồng loạt" một giờ cho mọi kênh; gợi ý giờ từ khung giờ đã cấu hình; xem dạng lịch.
12. **Đăng thật** lên Facebook Page và Instagram test; lưu ID bài; trạng thái và lỗi; chống đăng trùng khi thử lại.
13. **Kết quả:** lấy số liệu của bài đã đăng; dashboard theo bài và kênh.
14. **Xuất bản nháp email/tin nhắn** (sao chép hoặc tải xuống).

### P1 — nếu còn thời gian (theo thứ tự ưu tiên)

1. Gửi email thật tới hộp thư test (dịch vụ email giao dịch).
2. Gán người duyệt theo tệp khách (Sale/Support của tệp).
3. Lưu bản đã duyệt và chỉnh sửa của người dùng làm ví dụ cho lần sau (bản nhẹ từ bài mẫu người dùng nhập đã vào MVP theo D23).
4. Nhập brief chiến dịch/kế hoạch quý → đề xuất tuyến bài trên lịch.
5. Gemini tóm tắt bài nào hiệu quả (ghi rõ cỡ mẫu).
6. ~~Cắt ảnh giữ chủ thể bằng Gemini nhận diện vị trí chủ thể.~~ Đã vào P0 mục 9 (D35). Tạo ảnh từ chữ: lộ trình, làm nếu MVP xong sớm.

### P2 — lộ trình, không làm trong cuộc thi

Gợi ý theo trend · video (chỉnh tỷ lệ, cắt dọc/ngang) · TikTok, LinkedIn, Zalo OA, Messenger · kết nối CRM thật · gợi ý giờ đăng từ dữ liệu lịch sử lớn · tiếng Anh và ngôn ngữ khác.

### Ngoài phạm vi

Tự đăng không qua duyệt · quản lý quảng cáo trả phí · thay thế nền tảng quảng cáo hiện có của Ecomdy · xử lý dữ liệu khách hàng thật.

---

## 8. Hướng kỹ thuật (Computing)

### Kiến trúc mặc định (nhóm xác nhận hoặc đổi trong `GIC_03`)

- **Web:** Next.js (React) + TypeScript.
- **Backend/dữ liệu:** Supabase (Postgres, Auth, Storage). Ảnh lưu ở **kho riêng tư theo workspace** (D16; 1 bucket, thư mục theo workspace; không nhận video); lúc đăng, server tạo **URL ký tạm** để Instagram tải ảnh.
- **AI:** Gemini API, gọi từ server, dùng **structured output (JSON schema)**.
- **Xử lý ảnh:** sharp (Node).
- **Scheduler (D17):** **Supabase Cron mỗi 1 phút** gọi `/api/cron/publish` có khóa bí mật, quét bài đến giờ và đăng; dự phòng cron-job.org. Không dùng cron Vercel (gói Hobby chỉ 1 lần/ngày).
- **Bảo mật:** token Meta, khóa Gemini chỉ ở server/biến môi trường; không commit lên repo; không gửi xuống trình duyệt.

### Pipeline Gemini

Tách 4 lần gọi cho nội dung để dễ kiểm soát và đo lường; thêm 1 lần gọi đọc vùng ảnh cho bước chỉnh ảnh (D35, schema chưa chốt). Mọi đầu ra là JSON theo schema.

**Bước 1 — Trích dữ kiện**
```json
{
  "source": { "title": "", "publisher": "", "published_date": "", "url": "" },
  "facts": [
    { "id": "F1", "statement_vi": "", "quote": "", "type": "product|metric|condition|date|availability|other", "qualifiers": "" }
  ]
}
```
`qualifiers` giữ điều kiện đi kèm số liệu (đối tượng, thời gian, nguồn dữ liệu) để tránh khái quát hóa.

**Bước 2 — Phân tệp** (chỉ chế độ Cập nhật)
```json
{
  "segments": [
    { "segment_id": "S1", "status": "applies|conditional|not_applicable|other_product|unclear",
      "reason": "", "fact_ids": ["F1"], "conditions": [""], "open_questions": [""] }
  ]
}
```

**Bước 3 — Sinh phiên bản**
```json
{
  "variants": [
    { "channel": "facebook|instagram|email|message", "segment_id": null,
      "subject": "", "text": "", "hashtags": [], "cta": "", "fact_ids_used": ["F1"] }
  ]
}
```
Đầu vào bước 3: chỉ các dữ kiện đã trích + hồ sơ thương hiệu + quy cách kênh + (chế độ Cập nhật) bảng tệp đã được người dùng xác nhận.

**Bước 4 — Kiểm tra**
```json
{
  "checks": [
    { "variant_ref": "", "severity": "block|review|info", "rule_id": "", "overridable": false,
      "type": "unsupported_claim|overgeneralization|banned_term|sensitive_topic|platform_spec|missing_info|source_inconsistency",
      "excerpt": "", "explanation": "", "suggestion": "" }
  ]
}
```
Kiểm tra quy cách nền tảng (độ dài caption, số hashtag, định dạng ảnh) làm bằng **code**, không cần AI. Kiểm tra bám nguồn và nhạy cảm dùng Gemini + danh sách cấm của thương hiệu.

**Mức cờ (D22, D24):** `block` = BLOCK, `review` = REVIEW, `info` = INFO, theo `FIX_RULE_META_CONTENT.md` (luật CNT-01…16, test FIX-01…12). Kiểm quy cách bằng code trước, AI sau, người duyệt cuối. Mỗi cờ có `rule_id` và `overridable`. Phần OCR trong FIX_RULE (§1.2, §5.1) **không làm ở MVP** (D26); chữ trong ảnh do người duyệt kiểm qua preview.

**Quy tắc chặn (D24):** cờ `block` phải được sửa trước khi bấm Duyệt; chỉ cờ `block` có `overridable=true` mới được Người duyệt bỏ qua kèm lý do (lưu audit). Cờ `review` **chặn đăng** cho tới khi Người duyệt quyết. Cờ `overridable=false` thì server từ chối bỏ qua; gồm: sai quy cách API/ảnh, claim sai hoặc mâu thuẫn nguồn, PII nhạy cảm không có căn cứ, chưa duyệt hoặc `content_hash` khác bản đã duyệt. Không thêm trạng thái "Đang kiểm"; giữ chuỗi trạng thái hiện tại.

### Ràng buộc Meta (đọc tài liệu ngày 27/11/2026, API v27.0)

**Facebook Page**
- Đăng bài `/{page_id}/feed`; ảnh `/{page_id}/photos`.
- Quyền: `pages_manage_posts`, `pages_read_engagement`, `pages_manage_engagement`, `pages_read_user_engagement`.
- Hẹn giờ gốc: `published=false` + `scheduled_publish_time`, từ 10 phút đến 30 ngày (nhóm vẫn dùng scheduler riêng để thống nhất với Instagram).

**Instagram**
- Tài khoản **professional** liên kết Facebook Page.
- Tạo container `/{ig_id}/media` (`image_url`, `caption`) → đăng `/{ig_id}/media_publish`.
- Ảnh: **chỉ JPEG**, ≤ 8 MB, **tỷ lệ 4:5 đến 1.91:1**, rộng 320–1440 px, ở **URL truy cập được từ Internet (URL ký tạm)**.
- Caption ≤ 2.200 ký tự, ≤ 30 hashtag, ≤ 20 @tag.
- Container hết hạn sau 24 giờ; 100 bài đăng qua API / 24 giờ.
- Không có tham số hẹn giờ → container phải tạo trong vòng 24 giờ trước lúc đăng.
- **Xóa bài IG:** từ 12/2025 xóa được bằng `DELETE /{ig_media_id}`, nhưng cần scope `instagram_manage_contents`, **đội chưa có**. Sản phẩm chưa làm chức năng gỡ bài (ngoài P0, nằm trong lộ trình). Dọn bài thử: xóa tay trong app Instagram. *(Kiểm tra tài liệu 28/11/2026, `kien-truc/META_KIEM_TRA_28-11.md`)*
- **Xóa bài Page:** `DELETE /{post_id}`.
- Có `is_ai_generated` để tự công bố nội dung dùng AI.

**Kết quả thử thật (Graph API Explorer 28/11/2026, chưa đối chiếu Access Token Debugger; chi tiết GIC_03 mục 2.1)**
- Token dùng được với 8 scope: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `read_insights`, `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, `business_management`. (Danh sách quyền ở mục Facebook Page phía trên là theo tài liệu; danh sách này là thứ đội đã chạy được.)
- Đọc insights Facebook + Instagram bằng Page token: chạy được.

**Gemini — kết quả thử thật (28/11/2026 01:38, Free tier; chi tiết GIC_03 mục 2.2)**
- `gemini-3.8-flash`: structured output theo schema bước 1 chạy được, JSON đúng schema, mọi `quote` khớp nguyên văn nguồn.
- `gemini-4-hydrogen`: trả lỗi 503 (quá tải) khi thử.
- **Yêu cầu code:** mọi lần gọi Gemini phải tự thử lại khi gặp 503/429 (chờ tăng dần, giới hạn số lần), sau đó báo lỗi rõ cho người dùng.
- Giá model chưa tra, chưa tính chi phí/bài.

**Quyền truy cập ứng dụng**
- Cuộc thi: app ở chế độ phát triển, tài khoản có vai trò trong app (Standard Access) là đủ.
- Khách hàng thật kết nối tài khoản: cần **Advanced Access qua App Review + xác minh doanh nghiệp** → thuộc kế hoạch triển khai.
- Tên metric insights thay đổi qua các phiên bản: tra tài liệu Insights v27.0 trước khi code.

**TikTok (để trả lời câu hỏi):** Content Posting API yêu cầu app được duyệt scope `video.publish`; tài liệu TikTok (cập nhật 26/11/2026) ghi **mọi nội dung đăng bởi app chưa qua audit bị giới hạn ở chế độ riêng tư** cho tới khi qua audit.

### Mô hình dữ liệu tối thiểu

`Workspace` · `Membership` (user, workspace, role) · `BrandProfile` · `AudienceSegment` · `ChannelConnection` (page_id, ig_id, token đã mã hóa) · `Source` · `Fact` · `SegmentAssessment` · `ContentItem` (mode, campaign, status) · `Variant` (channel, segment, version, `content_hash` để cổng đăng so với bản đã duyệt) · `Asset` (gốc, đã chỉnh, đường dẫn trong kho riêng tư; URL ký tạo lúc đăng, không lưu; `rights_status`, `has_identifiable_people`; chỉ ảnh) · `Check` · `ApprovalEvent` · `ScheduleJob` · `PublishRecord` (platform_post_id, status, error, idempotency_key) · `MetricSnapshot`

**Bổ sung RAG mức 0 (D22; chi tiết `kien-truc/K1_RAG_VA_LUAT_NOI_DUNG.md` §3):** `KnowledgeDocument` (workspace, loại brand_guide/brief/sample_post/faq, trạng thái draft/approved/expired/revoked, version, hiệu lực từ–đến, rights_status, người/ngày duyệt, nguồn, content_hash) · `KnowledgeChunk` (document, workspace, section, text, chỉ mục full-text). `Check`: `severity` block/review/info, thêm `rule_id`, `overridable` (D24).

### Trạng thái

`Nháp → Chờ duyệt → Cần sửa → Đã duyệt → Đã lên lịch → Đang đăng → Đã đăng | Lỗi – cần xử lý`

- Chỉnh sửa sau "Đã duyệt" → về "Chờ duyệt".
- "Đã đăng" chỉ khi nền tảng trả về ID.
- Thử lại dùng `idempotency_key` để không đăng trùng.
- Bản nháp email/tin nhắn: `Nháp → Chờ duyệt → Đã duyệt → Đã xuất` (P1: `Đã gửi`).

---

## 9. Hướng thiết kế (Graphic & Digital Design)

### Màn hình

1. **Tạo nội dung:** chọn workspace, chế độ, nhập nguồn (link/văn bản/ý tưởng + ảnh), chọn kênh.
2. **Phân tích nguồn** (chế độ Cập nhật): danh sách dữ kiện + bảng tệp khách; sửa trạng thái tệp; nhập input chuyên môn cho mục "chưa rõ".
3. **Bảng duyệt:** trái là nguồn và dữ kiện; giữa là các phiên bản theo tab kênh/tệp, xem trước giống Facebook/Instagram; phải là cờ cảnh báo và bình luận. Rê chuột vào câu thì sáng dữ kiện nguồn tương ứng.
4. **Lịch:** tháng/tuần, màu theo trạng thái.
5. **Kết quả:** số liệu theo bài và kênh.
6. **Cài đặt workspace:** hồ sơ thương hiệu, tệp khách, kết nối kênh, thành viên.

### Nguyên tắc

- Tiếng Việt, ít thuật ngữ; mọi trạng thái nói rõ "đang chờ ai".
- Không có nút Đăng ở bài chưa duyệt.
- Cảnh báo nói rõ vấn đề và cách sửa.
- Xem trước giống bài thật để người duyệt quyết định nhanh.
- Ghi rõ nội dung nào do AI tạo.

### Kiểm thử khả dụng

3–5 người (nhân viên marketing, chủ shop online, sinh viên quản lý fanpage). Nhiệm vụ: "Từ link này, tạo bài Facebook và Instagram, gửi duyệt, lên lịch." Đo thời gian, số lần bị kẹt, chỗ không hiểu. Ghi rõ đây là **người dùng thay thế**, không phải nhân viên Ecomdy.

---

## 10. Hướng kinh doanh (Business Management)

### Khách hàng

- **Giai đoạn 1:** team Marketing và Sale/Support của Ecomdy.
- **Giai đoạn 2:** khách hàng của Ecomdy (người bán, doanh nghiệp B2B, thương hiệu cá nhân) và startup trong hệ sinh thái DNES.
- **Mở rộng (D39):** chủ doanh nghiệp, team marketing của thương hiệu khác và cá nhân làm nội dung, ngoài hệ sinh thái Ecomdy.
- **Kênh phân phối:** TikTok for Business công bố Ecomdy Media đã hỗ trợ hơn 8.000 nhà quảng cáo SMB qua nền tảng của Ecomdy. Công cụ có thể là giá trị cộng thêm giữ chân khách quảng cáo (giả thuyết).

### Khác biệt

| | Meta Business Suite | Buffer / Hootsuite / Later | Sản phẩm |
|---|---|---|---|
| Lên lịch, đăng FB/IG | Có | Có | Có |
| Insights | Có | Có | Có |
| Viết theo **tệp khách hàng** | Không | Không | **Có** |
| **Bám nguồn có trích dẫn** cho người duyệt | Không | Không | **Có** |
| Giọng thương hiệu theo workspace | Hạn chế | Tùy gói | **Có** |
| Duyệt cho team quản lý nhiều thương hiệu | Hạn chế | Gói trả phí | **Có, tiếng Việt** |

Kiểm tra lại cột đối thủ trước khi đưa lên slide.

### Mô hình doanh thu (giả thuyết để trình bày)

- **Nội bộ Ecomdy:** giảm thời gian từ khi nhận thông tin tới khi khách nhận đúng nội dung.
- **Khách hàng Ecomdy:** gói kèm dịch vụ quảng cáo (giữ chân khách) hoặc thuê bao theo workspace.
- **Chi phí vận hành mỗi bài** = token Gemini (4 lần gọi nội dung + 1 lần gọi vùng ảnh, D35) + lưu trữ ảnh + hosting. Nhóm điền con số theo bảng giá Gemini hiện hành của model đã chọn.

### Kế hoạch triển khai

| Giai đoạn | Thời gian | Nội dung | Điều kiện |
|---|---|---|---|
| 0. PoC cuộc thi | đến 07/12/2026 | FB/IG test, dữ liệu công khai | Đã có |
| 1. Pilot nội bộ | 2–3 tháng | Team marketing Ecomdy dùng với thông báo công khai; đo độ chính xác phân tệp, thời gian | Gemini trả phí/hạ tầng doanh nghiệp; Ecomdy xác nhận quy định dữ liệu; cấu hình tệp khách thật |
| 2. Pilot khách hàng | 6–8 tuần | 5–10 khách hàng/startup DNES kết nối trang thật | Meta App Review, xác minh doanh nghiệp, chính sách quyền riêng tư |
| 3. Mở rộng | sau đó | TikTok (cần audit), LinkedIn, Zalo, email; kết nối CRM; trend; video | Đánh giá API từng nền tảng |

---

## 11. Đo lường giá trị

Đo thật, nói rõ cỡ mẫu nhỏ. Không dùng số tương tác của trang test để kết luận hiệu quả kinh doanh. Không nhờ người tương tác giả.

| # | Chỉ số | Cách đo |
|---|---|---|
| M1 | **Độ chính xác phân tệp** (ưu tiên số 1 theo anh Nguyên) | **Bộ nhỏ (D29): ~3 thông báo công khai** của TikTok × 5 tệp (~1 giờ); AI gợi ý danh sách, Long duyệt. Nhóm gán đáp án độc lập (2 người gán, thống nhất khi lệch) trước khi chạy công cụ. Tính tỷ lệ đúng, số tệp bị sót (đáng lẽ áp dụng nhưng công cụ nói không), số "chưa rõ". **Ghi rõ cỡ mẫu nhỏ** khi trình bày |
| M2 | **Bám nguồn** | Tỷ lệ câu trong bản nháp có dữ kiện nguồn khớp; số cờ "không có trong nguồn" và "khái quát hóa" bắt được |
| M3 | **Thời gian** | Từ nguồn tới bộ bài FB + IG đã sẵn sàng duyệt: làm tay vs dùng công cụ, trong buổi kiểm thử |
| M4 | **Ảnh** | Tỷ lệ ảnh sai quy cách được chỉnh đúng và đăng thành công lên Instagram |
| M5 | **Khả dụng** | Tỷ lệ hoàn thành nhiệm vụ, số lần bị kẹt |

---

## 12. AI có trách nhiệm và dữ liệu

- **Gemini bản miễn phí:** theo Gemini API Additional Terms (hiệu lực 23/03/2026), dữ liệu gửi qua phần miễn phí có thể được Google dùng để cải thiện sản phẩm và người đánh giá có thể đọc; Google yêu cầu không gửi thông tin nhạy cảm, mật, cá nhân. Bản trả phí không dùng dữ liệu để cải thiện sản phẩm. Điều khoản yêu cầu người dùng API từ 18 tuổi.
- **Demo:** chỉ nguồn công khai và dữ liệu hư cấu.
- **Con người duyệt** mọi lần đăng/gửi.
- **Nhật ký:** ai tạo, phần nào do AI sinh, ai sửa, ai duyệt.
- Bật `is_ai_generated` trên Instagram khi phù hợp.
- Bộ lọc nhạy cảm lấy từ GitHub (nếu dùng): kiểm tra giấy phép, độ phù hợp tiếng Việt, ghi nguồn.
- **AI Usage Declaration (D38):** **có nộp**, soạn từ nhật ký `tien-do/AI_USAGE_LOG.md`, xong trước G5 (05/12). Không ghi tên/logo studio thật (D18).

---

## 13. Lịch đến 07/12

| Ngày | Business | Computing | Design |
|---|---|---|---|
| **T6 27/11** | Chốt problem statement, điền `GIC_03` | **Tạo app Meta, Page test, IG professional, đăng thử 1 ảnh bằng Graph API Explorer**; lấy khóa Gemini | Wireframe 6 màn hình |
| **T7 28/11** | Bảng đối thủ; chọn bộ ~3 thông báo đánh giá M1 (D29) | Khung dự án, auth, workspace, kho media riêng tư + URL ký tạm | Nhận diện sản phẩm, mẫu xem trước FB/IG |
| **CN 29/11 – T3 01/12** | Gán đáp án bộ đánh giá; viết kịch bản demo | Pipeline Gemini 4 bước; chỉnh ảnh | Màn tạo nội dung, phân tích nguồn, bảng duyệt |
| **T4 02/12 – T5 03/12** | Executive Brief nháp; kế hoạch triển khai và chi phí | Duyệt, lịch, scheduler, đăng FB/IG, lấy số liệu, xuất nháp email/tin nhắn | Lịch, dashboard, cài đặt |
| **T6 04/12** | Chạy bộ đánh giá M1–M2 | Ghép nối, sửa lỗi, nạp dữ liệu demo | **Kiểm thử 3–5 người** (M3, M5) |
| **T7 05/12** | Deck; **AI Usage Declaration** (D38) (hạn nộp BTC 06/12) | **Khóa tính năng**; quay video demo dự phòng | Hoàn thiện slide |
| **CN 06/12** | Tập pitch 3 lần, luyện Q&A | Kiểm tra token, tài khoản demo | Chỉnh slide |
| **T2 07/12** | **Final Pitching** | | |

Đăng vài bài thật lên trang test từ khoảng 02/12 để dashboard có số liệu thật.

---

## 14. Cấu trúc bài nộp

### Pitch deck (10–12 slide, 10 phút gồm demo)

1. Tên sản phẩm, đội, đề 3 (0:20)
2. Vấn đề: hai insight từ Ecomdy, trích lời anh Nguyên và mentor (1:00)
3. Cách nhóm tìm hiểu: nguồn, đối chiếu, giả định (0:40)
4. Người dùng và quy trình hiện tại, chỗ tốn công (0:40)
5. Giải pháp: một nguồn → đúng người, đúng kênh, đúng giọng; hai chế độ (0:40)
6. **Demo trực tiếp** (4:00)
7. AI được kiểm soát thế nào: pipeline, trích nguồn, người duyệt (0:40)
8. Kết quả đo M1–M5 (0:40)
9. Khác biệt so với công cụ có sẵn (0:20)
10. Mô hình kinh doanh và kế hoạch triển khai (0:40)
11. Rủi ro, dữ liệu, AI có trách nhiệm (0:20)
12. Đề xuất pilot với Ecomdy (0:20)

### Executive Brief (gợi ý 2 trang)

Vấn đề và bằng chứng · Người dùng · Giải pháp và hai chế độ · Công nghệ và giới hạn · Kết quả đo · Mô hình kinh doanh · Kế hoạch triển khai · Rủi ro và giả định.

---

## 15. Câu hỏi Q&A dự kiến

| Câu hỏi | Hướng trả lời |
|---|---|
| Khác gì Meta Business Suite? | MBS lên lịch và đo; sản phẩm giải khâu **trước đó**: đọc nguồn, phân tệp, viết đúng giọng, bám nguồn có trích dẫn, duyệt cho team. Lên lịch/đăng là phần nối tiếp |
| Ecomdy là agency TikTok, sao không làm TikTok trước? | Nhóm chốt Meta vì đăng công khai được ngay trong chế độ phát triển; TikTok Content Posting API giới hạn bài của app chưa audit ở chế độ riêng tư. Bộ adapt độc lập với kênh, thêm TikTok là thêm một connector |
| AI phân tệp sai thì sao? | Có trạng thái "chưa rõ", lý do và dẫn chứng cho từng tệp; người dùng sửa; người duyệt bắt buộc; đo độ chính xác M1 |
| Dữ liệu mật TikTok gửi trước thì sao? | Demo chỉ dùng công khai; bản thật cần Gemini trả phí/hạ tầng doanh nghiệp và Ecomdy kiểm tra cam kết bảo mật |
| Ecomdy chia tệp khác cách của nhóm? | Danh sách tệp cấu hình được theo workspace |
| Chi phí vận hành? | Chi phí mỗi bài theo công thức mục 10, con số nhóm tính từ bảng giá |
| Khách hàng thật dùng được chưa? | Chưa; cần Meta App Review và xác minh doanh nghiệp, nằm ở giai đoạn 2 |
| Sao không làm video? | Có trong lộ trình; MVP tập trung ảnh để đăng thật được trong 10 ngày |
| Bằng chứng người dùng? | Hai nguồn Ecomdy + kiểm thử với người dùng thay thế; thừa nhận chưa phỏng vấn nhân viên Ecomdy hằng ngày |

---

## 16. Rủi ro và cách xử lý

| Rủi ro | Xử lý |
|---|---|
| Thiết lập Meta lâu hoặc lỗi | Làm ngày đầu; đăng thử bằng Graph API Explorer trước khi code |
| Mạng/API lỗi lúc thi | Video demo dự phòng; dữ liệu demo nạp sẵn |
| Gemini trả kết quả không ổn định | Structured output; prompt cố định; chạy trước và lưu kết quả cho demo chính, chạy trực tiếp một phần |
| Hết quota Gemini miễn phí | Theo dõi số lần gọi; cache kết quả khi phát triển |
| Phạm vi phình to | Chỉ làm P0 đến 03/12; P1 chỉ khi P0 xong |
| Link không lấy được nội dung | Cho dán văn bản |
| Ảnh bị cắt mất chủ thể | Cho chọn cắt hoặc thêm viền, xem trước |
| Bị xem là giả danh Ecomdy | Page/IG test ghi rõ là demo của đội |

---

## 17. Nguồn

- Email anh Vĩnh Nguyên (Nemo), Head of Global Marketing, Ecomdy.
- Ghi chú họp mentor tech lead, 27/11/2026.
- Greenwich Industry Challenge 2026 — Overview & Agenda.
- [TikTok Newsroom — Smart+ (07/10/2024)](https://newsroom.tiktok.com/tiktok-is-building-for-the-future-with-smart-plus?lang=en)
- [Meta — Pages API: Posts](https://developers.facebook.com/docs/pages-api/posts)
- [Meta — Instagram Content Publishing](https://developers.facebook.com/docs/instagram-platform/content-publishing/)
- [Meta — IG User Media](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media)
- [Gemini API Additional Terms](https://ai.google.dev/gemini-api/terms)
- [TikTok — Content Posting API, Direct Post](https://developers.tiktok.com/doc/content-posting-api-get-started)
- [TikTok for Business — Ecomdy Media case study](https://ads.tiktok.com/business/vi/inspiration/ecomdy-media)
