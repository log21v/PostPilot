# GIC 2026 — Kịch bản chi tiết
## Đề 3: Multi-Channel Content Tool

**Phiên bản:** 1.0 — 27/11/2026
**Dùng cùng:** `GIC_01_PROJECT_DIRECTION.md` (phạm vi, quyết định, kỹ thuật). Nếu mâu thuẫn, `GIC_01` được ưu tiên.

> **Quy ước nhãn**
> - **[Xác nhận]**: Ecomdy nói trực tiếp, hoặc lấy từ nguồn công khai có link.
> - **[Giả định khóa]**: nhóm quyết định vì không còn thời gian hỏi Ecomdy.
> - **[Hư cấu demo]**: nhân vật, thương hiệu, nội dung tạo ra để demo.
>
> Văn bản mẫu trong file là **minh họa kết quả mong muốn**. Gemini thật có thể sinh khác; tiêu chí chấp nhận ở mỗi bước mới là yêu cầu.

---

## 1. Mục đích

File mô tả hai kịch bản sử dụng từ đầu đến cuối, dùng để:
- thiết kế màn hình và luồng (Design);
- viết code và kiểm thử (Computing);
- viết kịch bản demo, Executive Brief, pitch (Business).

| Kịch bản | Chế độ | Workspace | Vai trò trong demo |
|---|---|---|---|
| **A. TikTok ra mắt Smart+** | Cập nhật chính thức | Ecomdy (demo) | Demo chính, đăng thật |
| **B. Studio kỷ yếu chạy chiến dịch** | Chiến dịch | Nắng Sân Trường Studio [Dữ liệu thật, ẩn tên và logo — D15, D18] | Demo phụ 30–60 giây |

---

## 2. Bối cảnh

- Ecomdy là đối tác chính thức của TikTok, nhận cập nhật sớm qua tin nhắn, thông báo và tài liệu từ TikTok; update lớn có trên TikTok Newsroom. **[Xác nhận — anh Nguyên]**
- Tệp khách hàng nằm trong CRM của từng team chăm sóc tệp; truyền thông do team Marketing và Sale/Support của tệp quyết định. **[Xác nhận — anh Nguyên]**
- Mỗi loại nhà quảng cáo áp dụng Smart+ khác nhau, nên thông tin phải đúng tệp. **[Xác nhận — anh Nguyên]**
- Nội dung phải sát thông báo chính thức. **[Xác nhận — anh Nguyên]**
- Khách hàng của Ecomdy là doanh nghiệp B2B và thương hiệu cá nhân; nhân viên marketing tốn sức nhất ở việc soạn content và chỉnh ấn phẩm theo từng nền tảng. **[Xác nhận — mentor]**
- Ấn phẩm của Ecomdy thường làm cho TikTok, tức **dọc 9:16**. Instagram feed chỉ nhận ảnh **JPEG, tỷ lệ 4:5 đến 1.91:1**, nên ảnh 9:16 phải chỉnh lại. **[Giả định khóa]** về thói quen làm ảnh dọc; **[Xác nhận — tài liệu Meta]** về quy cách Instagram.

---

## 3. Nhân vật [Hư cấu demo]

| Tên | Vai trò | Workspace | Quyền |
|---|---|---|---|
| **Mai** | Marketing Executive, Ecomdy | Ecomdy | Biên tập viên |
| **Tuấn** | Marketing Lead, Ecomdy | Ecomdy | Người duyệt |
| **Huy** | Trưởng nhóm Support tệp Game/App, Ecomdy | Ecomdy | Người góp input chuyên môn; (P1) người duyệt nội dung tệp Game/App |
| **Vy** | Nhân viên content, studio | Nắng Sân Trường Studio | Biên tập viên |
| **Hạnh** | Quản lý thương hiệu, studio | Nắng Sân Trường Studio | Người duyệt, quản trị workspace |

Demo cần ít nhất 2 tài khoản đăng nhập: một Biên tập viên, một Người duyệt.

---

## 4. Thiết lập ban đầu

### 4.1 Workspace Ecomdy (demo)

**Hồ sơ thương hiệu** [Hư cấu demo, dựa trên quan sát kênh công khai của Ecomdy]
- **Giọng văn:** chuyên nghiệp, rõ ràng, thân thiện; xưng "Ecomdy", gọi người đọc là "bạn"; câu ngắn; emoji vừa phải (tối đa 3 mỗi bài).
- **Quy tắc:** khi nói về cập nhật của nền tảng, luôn ghi nguồn và ngày công bố; giữ tên sản phẩm bằng tiếng Anh (Smart+, GMV Max).
- **Từ/claim cấm:** "đảm bảo", "cam kết hiệu quả", "100%", "tốt nhất thị trường", "chắc chắn tăng".
- **Chủ đề cấm:** chính trị, tôn giáo, giới tính, so sánh hạ thấp đối thủ.
- **CTA mặc định:** "Liên hệ đội ngũ Ecomdy để được tư vấn giải pháp phù hợp."
- **Bài mẫu thương hiệu thích:** 1–2 bài công khai từ Fanpage Ecomdy Media (nhóm chọn, ghi link).

**Tệp khách hàng** [Giả định khóa — A1 trong `GIC_01`]

| ID | Tên tệp | Tiêu chí nhận diện |
|---|---|---|
| S1 | Người bán có website riêng | Bán qua website/DTC, thường bán xuyên biên giới |
| S2 | Người bán TikTok Shop | Bán trực tiếp trên TikTok Shop |
| S3 | Nhà phát hành game/app | Cần lượt cài đặt và chuyển đổi trong app |
| S4 | Doanh nghiệp dịch vụ | Làm đẹp, giáo dục, du lịch, bất động sản…; cần khách hàng tiềm năng |
| S5 | Agency đối tác (white-label) | Chạy quảng cáo TikTok cho khách hàng của chính họ |

**Kênh kết nối:** Facebook Page test và Instagram professional test của nhóm, tên ghi rõ là demo của đội, không phải kênh chính thức của Ecomdy.

**Khung giờ đăng ưu tiên:** 09:00 và 19:30, thứ Hai đến thứ Sáu (nhóm cấu hình; không phải giờ "tối ưu" do AI tính).

### 4.2 Workspace Nắng Sân Trường Studio (NST) [Ảnh thật đã ẩn danh; tên, ưu đãi, bài mẫu là Hư cấu demo — D15, D18]

> Thay Lá Sương từ 27/11/2026 (D15, D18). Lấy cảm hứng và kho ảnh/video từ studio kỷ yếu thật của Long, nhưng **không hiện tên, logo thương hiệu thật** ở bất kỳ đâu (demo, slide, bài đăng). Tên "Nắng Sân Trường Studio" Long chốt 28/11/2026. Hồ sơ, giọng văn, brief dưới đây là **đầu vào mẫu nhập vào công cụ**, chép từ `noi-dung/GIC_10_THUONG_HIEU_DEMO_KICH_BAN_B.md` (nguồn gốc, gồm cả gói dịch vụ mẫu mục 5 và bài mẫu mục 6). Nhân vật Vy, Hạnh là hư cấu demo.

- **Mô tả:** Studio chụp ảnh và quay video kỷ yếu cho học sinh, sinh viên tại Đà Nẵng; nhận chụp concept lớp, quay video kỷ yếu, chụp tốt nghiệp.
- **Đối tượng:** học sinh lớp 12, sinh viên năm cuối (người quyết định là ban cán sự lớp), và phụ huynh/giáo viên chủ nhiệm (người duyệt chi). *[Mặc định đề xuất]*
- **Kênh demo:** Page test gic2026 + IG busibuggers (D13). Không đăng lên Page thật.
- **Khung giờ đăng (cấu hình):** 11:30 và 20:00 hằng ngày — giờ nghỉ trưa và tối của học sinh. *[Mặc định đề xuất, không phải giờ "tối ưu" do AI tính]*
- **Tệp khách:** không dùng ở chế độ Chiến dịch.
- **Quy tắc dữ liệu:** che logo/watermark trên ảnh; ảnh có mặt khách chỉ dùng khi đã có đồng ý đăng, ưu tiên không rõ mặt; không gửi tên/thông tin cá nhân khách lên Gemini bản miễn phí.

**Giọng văn**

| Thuộc tính | Quy tắc |
|---|---|
| Xưng hô | Xưng **"NST"** hoặc **"tụi mình"**; gọi người đọc **"các bạn"**, **"lớp mình"**. Không dùng "quý khách". |
| Cảm xúc | Ấm, hoài niệm nhẹ, vui tươi; nói về **khoảnh khắc và kỷ niệm**, không khoe thiết bị. |
| Độ dài câu | Câu ngắn, 8–15 chữ. Mở bài bằng 1 câu gợi cảm xúc, sau đó mới tới thông tin. |
| Cấu trúc bài FB | Câu mở cảm xúc → thông tin ưu đãi (ngày, mức) → cách đăng ký → CTA. 60–120 chữ. |
| Cấu trúc caption IG | 1–2 câu cảm xúc + 1 dòng ưu đãi + CTA "inbox"/"link ở bio". Dưới 60 chữ. |
| Emoji | 2–5 mỗi bài, nhóm cho phép: 📸 🎓 ☀️ 💛 ✨ 🗓️. Không dùng 🔥💯 hay emoji tiền. |
| Hashtag | 3–5, cuối bài: #NangSanTruongStudio #KyYeuDaNang #KyYeu2027 + 1–2 theo concept. Không dùng hashtag riêng của studio thật. |
| Viết hoa | Không viết hoa cả câu; chỉ in đậm (FB) cho ngày và mức ưu đãi. |

**Từ/claim cấm** (Chặn):
"đảm bảo", "cam kết", "100%", "rẻ nhất", "đẹp nhất", "số 1", "duy nhất", "chắc chắn", so sánh hạ thấp studio khác ("không như mấy chỗ khác…"), mọi ngày/mức ưu đãi/quà tặng không có trong brief.

**Chủ đề cấm:** chính trị, tôn giáo, ngoại hình học sinh (béo/gầy/xấu), áp lực điểm số, nhắc tên trường/lớp cụ thể khi chưa được phép.

**CTA mặc định:** "Nhắn tin cho NST để giữ lịch chụp cho lớp mình nhé."

**Bài mẫu thương hiệu thích:** 2 bài [Hư cấu demo] ở GIC_10 mục 6.

---

## 5. Kịch bản A — Cập nhật chính thức: TikTok ra mắt Smart+

**Nguồn [Xác nhận]:** [TikTok Newsroom, 07/10/2024 — "Automate, Measure and Maximize: TikTok Is Building For The Future With New Performance Advertising Solutions"](https://newsroom.tiktok.com/tiktok-is-building-for-the-future-with-smart-plus?lang=en). Đây là ví dụ công khai anh Nguyên đưa.

**Mục tiêu nghiệp vụ:** thông báo Smart+ tới khách hàng Ecomdy **cùng lúc** trên Facebook, Instagram và kênh gửi riêng; mỗi tệp nhận đúng phần liên quan tới mình; không có thông tin ngoài nguồn.

### A1. Nhập nguồn

**Mai làm:** chọn workspace Ecomdy → "Tạo nội dung" → chế độ **Cập nhật chính thức** → dán link Newsroom → chọn kênh Facebook, Instagram, Email, Tin nhắn → tải ảnh poster dọc 1080×1920 PNG.

**Hệ thống làm:** lấy nội dung trang; nếu không lấy được thì hiện ô dán văn bản. Lưu `Source` gồm tiêu đề, nhà phát hành, ngày, URL.

**Tiêu chí hoàn thành**
- Lấy được nội dung chính, bỏ menu/footer.
- Nhận diện ngày công bố 07/10/2024; nếu không thấy ngày thì cảnh báo và cho nhập tay.
- Link thất bại thì không chặn luồng: chuyển sang dán văn bản.

### A2. Trích dữ kiện

**Hệ thống làm:** Gemini bước 1 trả danh sách dữ kiện, mỗi dữ kiện có trích dẫn gốc.

| ID | Dữ kiện (tiếng Việt) | Trích dẫn gốc | Ràng buộc đi kèm |
|---|---|---|---|
| F1 | Smart+ tự động hóa quảng cáo hiệu suất ở khâu nhắm mục tiêu, đặt giá thầu và creative | "Smart+ automates the performance advertising process across targeting, bidding, and creative…" | — |
| F2 | Nhà quảng cáo đưa vào tài sản, ngân sách, mục tiêu; Smart+ tự tạo hoặc chọn creative (dùng TikTok Symphony) và chọn đối tượng | "Advertisers simply input their assets, budget, and targeting goals and Smart+ automatically creates or selects the best creative asset - utilizing TikTok Symphony…" | — |
| F3 | Nhà quảng cáo dùng Smart+ Web Campaigns tối ưu theo giá trị ghi nhận ROAS cải thiện 52% | "…advertisers using Smart+ Web Campaigns to optimize for value seeing a 52% improvement in their return on ad spend" | Chỉ Web Campaigns, tối ưu theo giá trị; dữ liệu nội bộ TikTok Ads Manager 08–09/2024 |
| F4 | Smart+ Web Campaigns: tăng truy cập và hành động cuối phễu, gồm doanh số, trên website | "Drives traffic and lower funnel actions, including sales, on advertisers websites" | — |
| F5 | Smart+ Catalog Ads: tự đề xuất sản phẩm phù hợp theo sở thích, ý định, hành động | "…automatically delivering relevant product recommendations to people based on their interests, intent and actions" | — |
| F6 | Smart+ App Campaigns: tăng lượt cài đặt và chuyển đổi trong app | "…drive app installs and conversions" | — |
| F7 | Smart+ Lead Generation Campaigns: biến người xem quan tâm thành khách hàng giá trị cao | "Turns leaned-in audiences into high-value customers…" | — |
| F8 | GMV Max tự động tạo chiến dịch TikTok Shop (nhắm mục tiêu, giá thầu, chọn creative), tối ưu trên nội dung tự nhiên, quảng cáo và affiliate; giảm một nửa thời gian thiết lập; thử nghiệm ban đầu tăng GMV trung bình 30% | "In initial testing, merchants saw an average of 30% Gross Merchandise Value uplift when using GMV Max" | Thử nghiệm ban đầu; dữ liệu nội bộ TikTok Shop Ads 08/2024 |
| F9 | Công bố tại Advertising Week, ngày 07/10/2024 | "Today at Advertising Week…" | — |

**Cảnh báo về nguồn (hệ thống phát hiện):** bài gốc viết Smart+ có "three campaign objectives" nhưng liệt kê **bốn** loại (Web, Catalog, App, Lead Generation). Hệ thống gắn cờ `warn` loại `source_inconsistency`; gợi ý: liệt kê bốn loại, không ghi con số.

**Mai làm:** đọc nhanh, có thể bỏ chọn dữ kiện không dùng.

**Tiêu chí hoàn thành**
- Mỗi dữ kiện có trích dẫn khớp nguyên văn với nguồn.
- Số liệu giữ ràng buộc (ai, điều kiện, thời gian, nguồn dữ liệu).
- Phát hiện mâu thuẫn trong nguồn nếu có.

### A3. Phân tệp khách hàng

**Hệ thống làm:** Gemini bước 2 đánh giá từng tệp.

| Tệp | Trạng thái | Lý do | Dữ kiện | Điều kiện / câu hỏi mở |
|---|---|---|---|---|
| S1 Người bán có website | **Áp dụng** | Web Campaigns phục vụ truy cập và doanh số trên website | F4, F3 | Catalog Ads (F5) phù hợp **nếu** có danh mục sản phẩm. Đây là **suy luận**, nguồn không nói rõ điều kiện |
| S2 Người bán TikTok Shop | **Áp dụng sản phẩm khác** | Nguồn giới thiệu GMV Max cho chiến dịch TikTok Shop, không phải Smart+ | F8 | — |
| S3 Game/App | **Áp dụng** | App Campaigns phục vụ cài đặt và chuyển đổi trong app | F6 | — |
| S4 Doanh nghiệp dịch vụ | **Áp dụng** | Lead Generation phục vụ khách hàng tiềm năng | F7 | — |
| S5 Agency đối tác | **Chưa rõ** | Nguồn không nói về agency | — | Ecomdy có hỗ trợ agency triển khai Smart+ cho khách của họ không? |

**Câu hỏi mở chung:** nguồn không nêu thị trường hoặc loại tài khoản được dùng → mọi bản gửi riêng cần **input chuyên môn** trước khi gửi.

**Mai làm:**
1. Giữ nguyên S1–S4.
2. Với câu hỏi mở chung, nhờ Huy góp ý. Huy nhập: *"Đội Support sẽ kiểm tra tài khoản của từng khách trước khi hướng dẫn bật. Trong tin nhắn chỉ mời khách liên hệ, không nêu thị trường áp dụng."* Đây là **quyết định quy trình**, không phải dữ kiện mới, nên không đưa vào nội dung như thông tin sản phẩm.
3. S5 để "Chưa rõ" → hệ thống **không** sinh bản gửi riêng cho S5.

**Tiêu chí hoàn thành**
- Mỗi tệp có trạng thái, lý do, dữ kiện dẫn chứng.
- Suy luận được đánh dấu khác với điều nguồn nói rõ.
- "Chưa rõ" là trạng thái hợp lệ; không ép thành có/không.
- Người dùng sửa được trạng thái; chỉnh sửa được lưu và dùng cho bước sau.
- Input chuyên môn được lưu cùng người nhập và thời điểm.

### A4. Sinh phiên bản

**Hệ thống làm:** Gemini bước 3 sinh theo ma trận **tệp × kênh**, chỉ dùng F1–F9 và hồ sơ thương hiệu.

| Kênh | Bản | Tệp |
|---|---|---|
| Facebook | 1 bài công khai | Chung (có chỉ dẫn cho từng nhóm) |
| Instagram | 1 bài công khai | Chung |
| Email | 3 bản | S1, S3, S4 |
| Tin nhắn | 4 bản | S1, S2, S3, S4 |

**Ví dụ Facebook (sau khi đã sửa cờ):**

> 🚀 **TikTok giới thiệu Smart+: tự động hóa quảng cáo hiệu suất**
>
> Ngày 07/10/2024, TikTok công bố Smart+, giải pháp tự động hóa quảng cáo hiệu suất ở cả ba khâu: nhắm mục tiêu, đặt giá thầu và creative. Bạn chỉ cần đưa vào tài sản quảng cáo, ngân sách và mục tiêu; Smart+ sẽ tự tạo hoặc chọn creative (dùng TikTok Symphony) và tìm đúng đối tượng.
>
> Smart+ có các loại chiến dịch:
> • **Web Campaigns:** tăng truy cập và doanh số trên website
> • **Catalog Ads:** tự đề xuất sản phẩm phù hợp với từng người xem
> • **App Campaigns:** tăng lượt cài đặt và chuyển đổi trong app
> • **Lead Generation:** thu về khách hàng tiềm năng
>
> Bạn bán trên TikTok Shop? Cùng đợt này TikTok giới thiệu **GMV Max**, tự động hóa chiến dịch cho TikTok Shop.
>
> 👉 Liên hệ đội ngũ Ecomdy để được tư vấn giải pháp phù hợp.
> Nguồn: TikTok Newsroom, 07/10/2024.

**Ví dụ Instagram (caption):**

> TikTok ra mắt Smart+ 🚀 Tự động hóa nhắm mục tiêu, giá thầu và creative cho quảng cáo hiệu suất. 4 loại chiến dịch: Web, Catalog, App, Lead Generation. Bán trên TikTok Shop? Xem thêm GMV Max.
> Nguồn: TikTok Newsroom (07/10/2024).
> #TikTokAds #SmartPlus #Ecomdy

**Ví dụ tin nhắn — S3 Game/App:**

> Chào [Tên khách], TikTok vừa giới thiệu Smart+ App Campaigns, tự động hóa nhắm mục tiêu, giá thầu và creative để tăng lượt cài đặt và chuyển đổi trong app. Nếu [Tên app] đang chạy chiến dịch cài đặt trên TikTok, đội Ecomdy có thể trao đổi cách thử nghiệm phù hợp với tài khoản của bạn. Nguồn: TikTok Newsroom, 07/10/2024.

**Ví dụ tin nhắn — S2 TikTok Shop:**

> Chào [Tên khách], cùng đợt ra mắt Smart+, TikTok giới thiệu GMV Max: tự động tạo chiến dịch TikTok Shop và tối ưu trên nội dung tự nhiên, quảng cáo và bài affiliate. Theo TikTok, trong thử nghiệm ban đầu người bán ghi nhận GMV tăng trung bình 30% (dữ liệu nội bộ TikTok Shop Ads, 08/2024). Liên hệ Ecomdy để kiểm tra khả năng áp dụng cho shop của bạn.

**Ví dụ email — S1 Người bán có website:**

> **Tiêu đề:** TikTok Smart+ Web Campaigns: tự động hóa chiến dịch cho website của bạn
>
> Chào [Tên khách],
> Ngày 07/10/2024, TikTok công bố Smart+, tự động hóa nhắm mục tiêu, giá thầu và creative cho quảng cáo hiệu suất. Với người bán có website, **Smart+ Web Campaigns** hướng tới tăng truy cập và doanh số trên website. Theo TikTok, nhà quảng cáo dùng Smart+ Web Campaigns tối ưu theo giá trị ghi nhận ROAS cải thiện 52% (dữ liệu nội bộ TikTok Ads Manager, 08–09/2024).
> Nếu bạn có danh mục sản phẩm, **Smart+ Catalog Ads** có thể tự đề xuất sản phẩm phù hợp cho từng người xem.
> Đội Ecomdy sẽ kiểm tra tài khoản của bạn trước khi hướng dẫn bật. Bạn trả lời email này để đặt lịch trao đổi.
> Nguồn: TikTok Newsroom, 07/10/2024.

**Tiêu chí hoàn thành**
- Không có bản gửi riêng cho tệp "Chưa rõ" hoặc "Không áp dụng".
- Mỗi bản ghi lại các dữ kiện đã dùng (`fact_ids_used`).
- Số liệu đi kèm đủ ràng buộc như trong dữ kiện.
- Bản công khai có ngày và nguồn.
- Biến cá nhân hóa (`[Tên khách]`, `[Tên app]`) để nguyên dạng, không tự điền.

### A5. Kiểm tra tự động

Bản nháp đầu tiên của Gemini có lỗi; hệ thống phải bắt được các lỗi sau.

| Bản | Đoạn | Loại | Mức | Giải thích | Gợi ý |
|---|---|---|---|---|---|
| Facebook v1 | "Smart+ giúp tăng 52% ROAS" | Khái quát hóa | **Chặn** | Nguồn chỉ nói về Smart+ Web Campaigns tối ưu theo giá trị, dữ liệu nội bộ 08–09/2024 | Bỏ con số khỏi bài chung, hoặc ghi đủ điều kiện |
| Instagram v1 | "Ecomdy đảm bảo hiệu quả" | Claim cấm | **Chặn** | "đảm bảo" nằm trong danh sách cấm | Bỏ câu |
| Facebook v1 | "3 loại chiến dịch" | Mâu thuẫn nguồn | **Cần người duyệt** (review, chặn đăng tới khi duyệt quyết — D24) | Nguồn ghi 3 nhưng liệt kê 4 | Liệt kê, không ghi số |
| Instagram v1 | 32 hashtag | Quy cách nền tảng | **Chặn** | Instagram tối đa 30 | Giữ 3–5 hashtag |
| Instagram | Ảnh 1080×1920 PNG | Quy cách nền tảng | **Chặn** | Instagram chỉ nhận JPEG, tỷ lệ 4:5–1.91:1 | Chỉnh ảnh (A6) |
| Tin nhắn S1 v1 | Không có ngày công bố | Thiếu thông tin | Thông tin | Quy tắc thương hiệu yêu cầu ghi ngày | Thêm "07/10/2024" |

**Mai làm:** nhấn vào từng cờ, đoạn liên quan được tô sáng; sửa tay hoặc áp dụng gợi ý.

**Tiêu chí hoàn thành**
- Kiểm tra quy cách (hashtag, độ dài, định dạng ảnh) chạy bằng code, kết quả ổn định.
- Cờ "Chặn" còn mở thì không gửi duyệt được, trừ khi Người duyệt bỏ qua kèm lý do (được ghi lại).
- Sửa xong thì chạy lại kiểm tra cho bản đó.

### A6. Chỉnh ảnh

**Đầu vào:** poster dọc 1080×1920 PNG (làm cho TikTok/Story).

**Hệ thống làm:**
- Instagram feed: báo không hợp lệ (tỷ lệ 0,56 < 0,8; PNG). Đưa 2 lựa chọn 1080×1350 (4:5):
  - **Cắt:** giữ phần giữa (P1: giữ chủ thể do Gemini xác định vị trí).
  - **Thêm viền:** giữ nguyên poster, thêm nền màu thương hiệu hai bên.
- Facebook: dùng bản 4:5 hoặc giữ ảnh gốc (người dùng chọn).
- Xuất JPEG, sRGB, dưới 8 MB, lưu vào kho riêng tư của workspace (D16).

**Mai làm:** chọn "Thêm viền" vì poster có chữ sát mép; xem trước trong khung Instagram.

**Tiêu chí hoàn thành**
- Ảnh xuất đạt quy cách Instagram (JPEG, ≤ 8 MB, tỷ lệ trong khoảng cho phép, rộng 320–1440).
- Ảnh gốc được giữ lại.
- Server tạo URL ký tạm cho ảnh và URL tải được từ Internet trước khi gọi Instagram.

### A7. Duyệt

1. Mai bấm **Gửi duyệt** cho bộ nội dung (2 bài công khai + 7 bản gửi riêng).
2. Tuấn đăng nhập, mở **Bảng duyệt**: nguồn và dữ kiện bên trái, bản nháp ở giữa, cờ đã xử lý bên phải.
3. Tuấn thấy email S1 dài, **Yêu cầu sửa**: "Rút gọn đoạn 2, giữ số liệu 52% kèm điều kiện."
4. Mai sửa → trạng thái về **Chờ duyệt** → Tuấn **Duyệt**.
5. (P1) Bản tin nhắn S3 được chuyển cho Huy duyệt vì Huy phụ trách tệp Game/App.

**Tiêu chí hoàn thành**
- Duyệt được theo từng bản hoặc cả bộ.
- Mọi chỉnh sửa sau khi duyệt đưa bản đó về "Chờ duyệt".
- Lịch sử: phiên bản, ai sửa, ai duyệt, bình luận, thời điểm.
- Biên tập viên không có nút Duyệt; bản chưa duyệt không có nút Đăng.

### A8. Lên lịch

**Hệ thống gợi ý:** "Gửi đồng loạt" vào khung giờ ưu tiên gần nhất (ví dụ 09:00 ngày làm việc kế tiếp) cho Facebook, Instagram, và đánh dấu thời điểm gửi cho email/tin nhắn. Ghi rõ: *"Gợi ý từ khung giờ đã cấu hình."*

**Mai làm:** chấp nhận, hoặc đổi giờ; hoặc chọn **Đăng ngay** (dùng trong demo).

**Tiêu chí hoàn thành**
- Hiển thị múi giờ đang dùng (mặc định Asia/Ho_Chi_Minh).
- Không cho chọn giờ trong quá khứ.
- Lịch hiển thị đúng trạng thái và màu.

### A9. Đăng và xuất bản nháp

**Hệ thống làm khi đến giờ:**
1. Kiểm tra lại: đã duyệt, không sửa sau duyệt, token còn hạn, ảnh truy cập được.
2. Facebook: đăng ảnh + nội dung lên Page → lưu ID bài.
3. Instagram: tạo container → đăng → lưu ID media.
4. Email/tin nhắn: chuyển sang **Đã xuất**; Mai sao chép hoặc tải về (P1: gửi email tới hộp thư test).
5. Nếu một kênh lỗi: kênh khác vẫn đăng; bộ nội dung hiện "Đăng một phần" và liệt kê kênh lỗi.

**Demo:** mở Page và Instagram test trên điện thoại/trình duyệt để chứng minh bài đã lên.

**Tiêu chí hoàn thành**
- "Đã đăng" chỉ khi nền tảng trả về ID.
- Thử lại không tạo bài trùng.
- Lỗi hiện rõ nguyên nhân và hành động tiếp theo.

### A10. Kết quả và đo lường

**Hệ thống làm:** lấy số liệu bài đã đăng theo định kỳ; dashboard theo bài và kênh.

**Trong pitch:** trình bày thêm kết quả đo **M1 (độ chính xác phân tệp)** và **M2 (bám nguồn)** trên bộ 5–10 thông báo công khai (cách đo ở `GIC_01` mục 11).

**Tiêu chí hoàn thành**
- Số liệu có thời điểm cập nhật.
- Không gọi là "hiệu quả" khi chỉ có vài bài trên trang test.

---

## 6. Kịch bản B — Chiến dịch: Nắng Sân Trường Studio [Ảnh thật đã ẩn danh; tên, ưu đãi, bài mẫu là Hư cấu demo — D15, D18]

### B1. Nhập ý tưởng

**Vy làm:** workspace Nắng Sân Trường Studio → chế độ **Chiến dịch** → nhập brief.

**Brief chiến dịch [Hư cấu demo — đầu vào mẫu]**

| Trường | Giá trị |
|---|---|
| Tên chiến dịch | **Giữ nắng sớm — Mở lịch kỷ yếu mùa 2027** |
| Mục tiêu | Lớp đặt lịch sớm cho mùa chụp 01–05/2027 |
| Ưu đãi | **Giảm 10%** gói chụp concept lớp **+ tặng 1 video highlight 60 giây** |
| Thời gian nhận ưu đãi | **08/12/2026 – 21/12/2026** (đặt cọc trong khoảng này) |
| Lịch chụp áp dụng | 05/01/2027 – 31/05/2027 |
| Điều kiện | Lớp từ 25 bạn trở lên; mỗi lớp một ưu đãi; không cộng dồn ưu đãi khác |
| Cách đăng ký | Inbox Page, gửi tên lớp + ngày dự kiến |
| Kênh | Facebook Page + Instagram (ảnh 4:5) |
| Ảnh | 1 ảnh dọc 1080×1920 PNG từ kho thật, đã che watermark/logo, không rõ mặt |
| Chuỗi bài (P1) | 06/12 nhá hàng → 08/12 mở đăng ký → 19/12 nhắc "còn 2 ngày" |

**Câu nhập brief để dán vào ô Chiến dịch (B1):**
> Mở lịch chụp kỷ yếu mùa 2027. Lớp đặt cọc từ 08/12/2026 đến 21/12/2026 được giảm 10% gói chụp concept lớp và tặng 1 video highlight 60 giây. Áp dụng cho lịch chụp từ 05/01/2027 đến 31/05/2027, lớp từ 25 bạn, không cộng dồn ưu đãi khác. Đăng ký bằng cách nhắn tin Page.

Tải 1 ảnh dọc 1080×1920 PNG từ kho thật, đã che logo/watermark. Chọn Facebook và Instagram.

### B2. Sinh bản nháp theo giọng thương hiệu

Gemini dùng giọng văn và bài mẫu của studio. Bản nháp v1 cần bắt được **ít nhất các loại lỗi sau** (bản v1 cụ thể và bảng lỗi: GIC_10 mục 7):

| Loại lỗi cần cài sẵn để demo | Mức | Ví dụ dạng |
|---|---|---|
| Claim cấm | **Chặn** | "cam kết ảnh đẹp nhất", "rẻ nhất Đà Nẵng" |
| Không có trong đầu vào (ngày/mức ưu đãi bị kéo dài hoặc đổi) | **Chặn** | Đầu vào ghi một khoảng ngày, bản nháp ghi "cả tháng" |
| So sánh hạ thấp đơn vị khác | **Chặn** | Nằm trong danh sách cấm |

**Ví dụ bản Facebook sau khi sửa:**

> Mùa kỷ yếu 2027, NST mở lịch sớm rồi đây ☀️
>
> Lớp mình đặt cọc từ **08/12 đến 21/12/2026** sẽ được **giảm 10% gói chụp concept lớp** và **tặng 1 video highlight 60 giây** 📸
>
> Ưu đãi áp dụng cho lịch chụp từ 05/01 đến 31/05/2027, lớp từ 25 bạn, không cộng dồn ưu đãi khác.
>
> Nhắn tin cho NST tên lớp và ngày dự kiến để giữ lịch chụp cho lớp mình nhé 💛
>
> #NangSanTruongStudio #KyYeuDaNang #KyYeu2027

**Caption Instagram tương ứng:**
> Giữ nắng sớm cho mùa kỷ yếu 2027 ☀️
> Đặt cọc 08/12–21/12: giảm 10% gói concept lớp + tặng video highlight 60s 🎓
> Inbox NST để giữ lịch nhé 💛
> #NangSanTruongStudio #KyYeuDaNang #KyYeu2027

### B3. Ảnh, duyệt, lịch

- Ảnh 9:16 → bản 4:5 JPEG cho Instagram (như A6).
- Vy gửi duyệt → Hạnh duyệt.
- Lịch: gợi ý từ khung giờ NST cấu hình (11:30 / 20:00). (P1) Gợi ý chuỗi 3 bài: 06/12 nhá hàng → 08/12 mở đăng ký → 19/12 nhắc "còn 2 ngày".
- Đăng thật lên Page test gic2026 / IG busibuggers, hoặc dừng ở "Đã lên lịch" nếu muốn giữ Page test cho kịch bản A (xem `GIC_03`).

**Tiêu chí hoàn thành**
- Giọng văn khác rõ so với workspace Ecomdy và giống bài mẫu NST.
- Không xuất hiện tên/logo thương hiệu thật trong chữ và ảnh.
- Claim cấm bị chặn dù người dùng không yêu cầu.
- Ngày và mức ưu đãi khớp đầu vào.
- Không có thông tin cá nhân khách hàng trong dữ liệu gửi Gemini.

---

## 7. Tình huống lỗi và ngoại lệ

| # | Tình huống | Hệ thống xử lý |
|---|---|---|
| E1 | Không lấy được nội dung từ link | Báo lỗi, chuyển sang ô dán văn bản |
| E2 | Nguồn không có ngày công bố | Cảnh báo, cho nhập tay; bản công khai ghi "chưa rõ ngày" nếu người dùng bỏ qua |
| E3 | Mọi tệp đều "Chưa rõ" | Chỉ sinh bài công khai chung; nhắc cần input chuyên môn trước khi sinh bản gửi riêng |
| E4 | Sửa bản đã duyệt | Bản đó về "Chờ duyệt", người duyệt nhận thông báo |
| E5 | Token Meta hết hạn hoặc mất quyền | Bài chuyển "Lỗi – cần xử lý", yêu cầu kết nối lại; không thử lại liên tục |
| E6 | Instagram không tải được ảnh (URL ký hết hạn hoặc bị từ chối) | Báo lỗi cụ thể; tạo lại URL ký rồi thử lại; nếu vẫn lỗi, chuyển "Lỗi – cần xử lý" |
| E7 | Gọi API đăng bị timeout | Kiểm tra trạng thái trước khi thử lại; dùng khóa chống trùng |
| E8 | Server tắt lúc tới giờ đăng | Khi chạy lại: đăng bài quá giờ và ghi "đăng trễ" kèm thời gian thực tế |
| E9 | Một kênh lỗi khi gửi đồng loạt | Kênh khác vẫn đăng; hiện "Đăng một phần" |
| E10 | Gemini lỗi hoặc hết quota | Báo lỗi; vẫn cho soạn tay và duyệt bình thường |
| E11 | Người duyệt bỏ qua cờ "Chặn" | Bắt buộc nhập lý do; ghi nhật ký |
| E12 | Nguồn tiếng Anh | Dữ kiện và bản nháp tiếng Việt; trích dẫn giữ nguyên tiếng Anh |
| E13 | Gần giới hạn 100 bài Instagram/24 giờ | Cảnh báo trước khi lên lịch |

---

## 8. Kịch bản demo trong pitch (4 phút)

**Chuẩn bị trước:** chạy sẵn bước A1–A3 và lưu kết quả để không phụ thuộc thời gian phản hồi của Gemini; hai cửa sổ trình duyệt đăng nhập sẵn (Mai và Tuấn); Page và Instagram test mở sẵn trên điện thoại.

| Thời gian | Thao tác | Điểm cần nói |
|---|---|---|
| 0:00–0:30 | Dán link Smart+, chọn chế độ Cập nhật | "Đúng ví dụ anh Nguyên đưa cho nhóm" |
| 0:30–1:15 | Mở danh sách dữ kiện và bảng tệp | Mỗi ý có trích dẫn; S2 được gợi ý GMV Max; S5 "Chưa rõ" và không tự đoán |
| 1:15–2:00 | Mở bản Facebook v1, cờ "52% ROAS" và "đảm bảo"; sửa | "Thông tin phải sát thông báo chính thức" |
| 2:00–2:30 | Ảnh 9:16 → 4:5 JPEG | "Ấn phẩm TikTok dọc, Instagram không nhận" |
| 2:30–3:00 | Chuyển sang Tuấn: yêu cầu sửa → duyệt | "Không có gì được đăng khi chưa duyệt" |
| 3:00–3:30 | Đăng ngay; mở Page/Instagram thật | Đăng thật qua API Meta |
| 3:30–4:00 | Lướt nhanh workspace Nắng Sân Trường Studio: claim cấm bị chặn; dashboard | Cùng công cụ, giọng khác cho một thương hiệu khác (dữ liệu thật, ẩn danh) |

**Dự phòng:** video quay sẵn toàn bộ luồng; nếu lỗi mạng thì chiếu video và tiếp tục nói.

---

## 9. Dữ liệu demo cần chuẩn bị

- [ ] Facebook Page test và Instagram professional test (tên ghi rõ là demo của đội).
- [ ] (Tùy chọn) Page/Instagram test thứ hai cho Nắng Sân Trường Studio (không dùng Page thật).
- [ ] 2 tài khoản người dùng: Biên tập viên, Người duyệt (thêm Huy nếu làm P1).
- [ ] Hồ sơ thương hiệu Ecomdy demo và Nắng Sân Trường Studio (mục 4).
- [ ] 5 tệp khách S1–S5.
- [ ] Poster dọc 1080×1920 PNG cho Smart+ (nhóm tự thiết kế, không dùng logo TikTok trái quy định thương hiệu).
- [ ] Ảnh studio dọc 1080×1920 PNG, đã che logo/watermark, lấy từ ảnh đã công khai, có đồng ý của người trong ảnh.
- [ ] Bộ 5–10 thông báo công khai của TikTok cho đo M1, kèm đáp án đã gán.
- [ ] 2–4 bài đã đăng từ khoảng 02/12 để dashboard có số liệu thật.
- [ ] Video demo dự phòng.

---

## 10. Phần nào thật, phần nào mô phỏng

| Phần | Trong demo |
|---|---|
| Lấy nội dung link, Gemini trích dữ kiện, phân tệp, sinh bản, kiểm tra | **Thật** (một phần chạy sẵn, một phần chạy trực tiếp) |
| Chỉnh ảnh | **Thật** |
| Duyệt, lịch, trạng thái | **Thật** |
| Đăng Facebook/Instagram | **Thật**, trên tài khoản test của đội |
| Email/tin nhắn | **Bản nháp xuất ra** (P1: email gửi tới hộp thư test) |
| Số liệu | **Thật** từ bài đã đăng; phần tóm tắt "học từ số liệu" nếu có thì ghi rõ dữ liệu mẫu |
| Thương hiệu Ecomdy, tệp khách | Hồ sơ **hư cấu dựa trên quan sát công khai**; cách chia tệp là **giả định khóa** |
| Nắng Sân Trường Studio | **Ảnh/video thật** (brand guideline, ảnh/video, văn phong) của studio của Long, **ẩn tên và logo**; tên, ưu đãi, bài mẫu, nhân viên Vy, Hạnh là **hư cấu** |

---

## 11. Nguồn

- [TikTok Newsroom — Smart+ (07/10/2024)](https://newsroom.tiktok.com/tiktok-is-building-for-the-future-with-smart-plus?lang=en)
- [Meta — Instagram Content Publishing](https://developers.facebook.com/docs/instagram-platform/content-publishing/)
- [Meta — IG User Media (quy cách ảnh)](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media)
- [Meta — Pages API: Posts](https://developers.facebook.com/docs/pages-api/posts)
- Email anh Vĩnh Nguyên (Nemo); ghi chú họp mentor tech lead 27/11/2026.
