# BỘ QUY TẮC TỔNG QUÁT: NHẬN DIỆN & CHUYỂN ĐỔI TỪ NHẠY CẢM (ĐA NỀN TẢNG)

Tài liệu này là **bộ tiêu chuẩn thực thi (SOP & Rulebook)** giúp con người hoặc công cụ/AI **tự động phát hiện, phân loại và chuyển đổi bất kỳ từ ngữ/chủ đề nhạy cảm nào** có nguy cơ bị đánh gậy nhầm hoặc bóp tương tác (shadowban) trên Facebook, Instagram, TikTok, YouTube và Email.

> **Phạm vi áp dụng & Nguyên tắc đạo đức:**
> Bộ quy tắc này **chỉ** áp dụng cho các nội dung hợp pháp, tích cực và đúng ngữ cảnh (cảnh báo an toàn, hỗ trợ sức khỏe tâm thần, giáo dục, tin tức khách quan, kinh doanh tuân thủ pháp luật) nhằm tránh bị bộ lọc tự động quét nhầm. Tuyệt đối **không** dùng để lách luật cho nội dung độc hại, vi phạm pháp luật, lừa đảo hay cổ súy hành vi nguy hiểm.

---

## 1. Hệ thống Nhận diện Tổng quát (Universal Detection Framework)

Thay vì chỉ kiểm tra theo một danh sách từ khóa cố định, công cụ/người viết phải quét toàn bộ văn bản dựa trên **7 nhóm ngữ nghĩa gốc** và **2 mẫu câu trúc rủi ro** sau. Bất kỳ từ hoặc cụm từ nào mang ý nghĩa thuộc các nhóm này đều phải đưa vào quy trình xử lý:

### 1.1. 7 Nhóm ngữ nghĩa có nguy cơ ăn gậy / Shadowban cao
1. **Sinh mạng, Tự hại & Sức khỏe tâm thần:** Mọi từ chỉ hành vi kết thúc cuộc sống, tự gây thương tích, cái chết bất thường, tai nạn thương tâm, bệnh lý tâm thần nặng, rối loạn ăn uống.
2. **Bạo lực, Tội phạm & Vũ khí:** Mọi từ chỉ hành vi tấn công thể chất, máu me, thương tích, hung khí/vũ khí, chất nổ, bắt cóc, hành vi phạm pháp nghiêm trọng, ngược đãi.
3. **Chất cấm, Chất kích thích & Hàng hóa kiểm soát:** Mọi từ chỉ chất gây nghiện, thuốc lá/vape, rượu bia nồng độ cao (với tệp dưới 18+), động vật hoang dã quý hiếm, thuốc kê đơn.
4. **Sức khỏe, Bệnh lý & Cam kết Y tế/Thẩm mỹ:** Tên bệnh lý nghiêm trọng, bộ phận cơ thể nhạy cảm, thủ thuật xâm lấn, và mọi từ khẳng định hiệu quả tuyệt đối (*chữa khỏi, dứt điểm, vĩnh viễn, thần tốc, 100%*).
5. **Tài chính rủi ro, Tín dụng & Lừa đảo:** Cờ bạc, cá cược, vay nặng lãi, tiền mã hóa chưa cấp phép, đa cấp, lừa đảo chiếm đoạt, cam kết làm giàu nhanh/lợi nhuận chắc chắn.
6. **18+, Gợi dục, Thù ghét & Chính trị nhạy cảm:** Nội dung tình dục, dịch vụ nhạy cảm, từ ngữ miệt thị (chủng tộc, giới tính, ngoại hình, vùng miền, khuyết tật), bạo loạn, xung đột vũ trang.
7. **Tín hiệu Bóp tương tác (Reach Killers - Không vi phạm nhưng bị giảm phân phối):**
   * *Điều hướng nền tảng đối thủ:* Nhắc tên trực tiếp Shopee, TikTok, Facebook, YouTube, Zalo, hoặc chèn từ "link" trên bài đăng gốc.
   * *Tín hiệu bán hàng lộ liễu (trên bài Organic):* Từ khóa giá tiền trực tiếp, kêu gọi mua/chốt đơn/inbox dày đặc.
   * *Câu tương tác (Engagement Bait):* Ép người xem like, share, comment, tag bạn bè.

### 1.2. 2 Mẫu cấu trúc câu kích hoạt AI (Syntactic Triggers)
* **Cấu trúc đặc điểm cá nhân (Personal Attributes):** `[Đại từ ngôi 2: Bạn/Các bạn] + [Đang bị/Gặp phải] + [Bệnh lý / Khuyết điểm ngoại hình / Khó khăn tài chính / Tâm lý]`.
* **Cấu trúc cam kết tuyệt đối (Absolute Claims):** `[Động từ tác động] + [100% / Dứt điểm / Tận gốc / Vĩnh viễn / Chắc chắn / Sau X ngày]`.

---

## 2. Lưu đồ Ra quyết định (Decision Matrix theo Kênh)

Khi phát hiện từ/cụm từ thuộc Mục 1, áp dụng đúng **Tầng chuyển đổi** tương ứng với kênh xuất bản:

| Kênh xuất bản | Tầng được phép sử dụng | Tầng CẤM TUYỆT ĐỐI | Lý do kỹ thuật |
| :--- | :--- | :--- | :--- |
| **Quảng cáo trả phí**<br>*(Meta Ads, TikTok Ads, Google Ads)* | **Chỉ Tầng 1** (Uyển ngữ & Viết lại ngữ nghĩa) | **Tầng 2, Tầng 3, Tầng 4** | Mọi hình thức tách chữ, đổi font Unicode hay tiếng lóng né lọc trong Ads đều bị đánh lỗi **Lách hệ thống (Circumventing Systems)** — nguy cơ khóa tài khoản vĩnh viễn. |
| **Email Marketing**<br>*(Gmail, Outlook, Yahoo)* | **Chỉ Tầng 1** (Uyển ngữ & Viết lại ngữ nghĩa) | **Tầng 3, Tầng 4** | Bộ lọc Spam đánh điểm rủi ro cực cao với ký tự chèn dấu, font Unicode lạ và từ viết tách. |
| **Bài Organic Thương hiệu / Chuyên nghiệp**<br>*(Fanpage lớn, LinkedIn, Blog)* | **Ưu tiên Tầng 1**.<br>Dự phòng **Tầng 3 / Tầng 4 (bán phần)** cho tối đa 1–2 từ khóa cực nhạy cảm. | Lạm dụng Tầng 4 cho cả câu hoặc dòng mở đầu (Hook). | Giữ sự trang trọng, bảo toàn SEO, tránh lỗi hiển thị trên thiết bị đọc màn hình. |
| **Bài Organic Cộng đồng / Gen Z / Video ngắn**<br>*(TikTok, Reels, Fanpage cộng đồng)* | **Kết hợp Tầng 1 + Tầng 2**.<br>Dự phòng **Tầng 3** hoặc **Tầng 4 (bán phần)** khi cần gọi đúng tên sự việc. | Lạm dụng quá 3 từ biến đổi mặt chữ trong một bài đăng. | Tránh bị bộ lọc từ khóa cứng quét nhầm mà vẫn giữ được sự tự nhiên, đồng cảm với người đọc. |

---

## 3. Bộ Quy tắc Chuyển đổi 4 Tầng (4-Tier Transformation Engine)

Công cụ và người viết áp dụng tuần tự từ **Tầng 1 -> Tầng 4** tùy theo mức độ cho phép ở Mục 2.

### Tầng 1: Quy tắc Chuyển đổi Ngữ nghĩa / Uyển ngữ (Semantic Paraphrasing)
Áp dụng cho **mọi từ nhạy cảm** theo 5 công thức tổng quát:
1. **Đổi "Hành vi cực đoan" sang "Trạng thái/Hệ quả":** Thay tên hành động bạo lực/tự hại bằng nguyên nhân tâm lý hoặc cách nói giảm tránh trang trọng *(VD: Hành vi tự hại -> khủng hoảng tâm lý, ý định nghĩ quẩn, chọn cách rời bỏ cuộc sống)*.
2. **Đổi "Cam kết tuyệt đối" sang "Quá trình hỗ trợ":** Thay `[Trị/Chữa/Đánh bay/Cam kết]` bằng `[Hỗ trợ cải thiện / Đồng hành / Góp phần làm dịu / Tối ưu hóa]`.
3. **Đổi "Ngôi thứ 2 trực diện" sang "Ngôi thứ 3 khách quan":** Thay *"Bạn đang bị [vấn đề]?"* thành *"Giải pháp cho tình trạng [vấn đề]..."* hoặc *"Nhiều người thường gặp khó khăn với..."*.
4. **Đổi "Danh từ cấm/nhạy cảm" sang "Danh từ phạm trù rộng":** Thay tên cụ thể của chất cấm/vũ khí/tệ nạn bằng danh từ pháp lý chung *(chất cấm, vật sắc nhọn, hành vi gian lận, trò chơi may rủi trái phép)*.
5. **Đổi "Từ thương mại" sang "Từ giá trị":** Thay `[Giá/Tiền/Mua/Sale/Inbox]` bằng `[Chi phí/Mức đầu tư/Sở hữu/Trải nghiệm/Đặc quyền/Kết nối]`.

### Tầng 2: Quy tắc Tạo Algospeak / Nói lái / Ẩn dụ (Organic)
Khi cần gần gũi với cộng đồng trẻ (TikTok/FB/IG), chuyển đổi từ nhạy cảm theo 4 cơ chế:
1. **Số đồng âm / Hán-Việt:** Thay âm tiết nhạy cảm bằng chữ số có âm đọc tương tự *(VD: `4` = tứ/tư -> `44` = tự tử; `0đ` = miễn phí)*.
2. **Ẩn dụ đời thường / Ngôn ngữ game:** Mượn động từ công nghệ hoặc đời sống để diễn đạt nhẹ nhàng hơn *(VD: đăng xuất, bay màu, tác động vật lý, lên phường uống trà, lùa gà, úp bô)*.
3. **Màu sắc / Ký tự đại diện cho nền tảng đối thủ:** Thay tên nền tảng bằng đặc điểm nhận diện *(Shopee -> sàn cam / sàn S; TikTok -> tóp tóp / sàn T; Facebook -> phở bò / FB; YouTube -> YTB)*.
4. **Quy tắc giữ sắc thái:** Với chủ đề đau buồn/cảnh báo (như sức khỏe tâm thần, tai nạn), nếu dùng Algospeak (như `44`), **nên mở ngoặc giải thích bằng Tầng 1 ở lần xuất hiện đầu tiên** *(VD: `44 (nghĩ quẩn)`)* để mọi độ tuổi đều hiểu đúng sự nghiêm túc của thông điệp.

### Tầng 3: Quy tắc Tách chữ & Thay thế Ký tự (Separator & Masking Rules)
Áp dụng cho **bất kỳ từ tiếng Việt/tiếng Anh nào** trong bài Organic khi không thể dùng Tầng 1 hoặc Tầng 2:

* **Quy tắc 3.1 – Chèn dấu phân tách đơn (Ưu tiên nhất trong Tầng 3):**
  * Ký tự cho phép: Dấu chấm `.` hoặc gạch chéo `/`.
  * Vị trí chèn: Chèn **đúng 1 ký tự** ngay sau phụ âm đầu (hoặc chữ cái đầu tiên) của từng âm tiết nhạy cảm.
  * *Công thức:* `[Chữ đầu] + [.] + [Phần còn lại]`
  * *Ví dụ áp dụng mọi từ:* `t.ự t.ử`, `ch.ết`, `b.ạo l.ực`, `l.ừa đ.ảo`, `m.a t.ú.y`, `s.úng`, `g.iá`, `l.ink`.
  * *Tránh:* Không chèn nhiều dấu liền nhau (`t..ự  t..ử`) hoặc dùng quá nhiều ký tự lạ (`t._.ự`) vì gây rối mắt và dễ kích hoạt bộ lọc spam.

* **Quy tắc 3.2 – Che nguyên âm bằng dấu sao (`*`) hoặc Leetspeak:**
  * Thay 1 nguyên âm ở giữa âm tiết bằng `*` *(VD: `t* t*`, `b*o l*c`, `l*a đ*o`, `ch*t`)*.
  * Hoặc ánh xạ Leetspeak (chủ yếu dùng cho từ tiếng Anh hoặc tiếng Việt không dấu):
    * `a / A` → `4` hoặc `@`
    * `e / E` → `3`
    * `i / I` → `1`
    * `o / O` → `0`
    * `s / S` → `5` hoặc `$`
    * `t / T` → `7`

### Tầng 4: Bảng Ánh xạ Chữ cái Unicode (Chuẩn YayText cho Công cụ & AI)

> **Cảnh báo kỹ thuật quan trọng trước khi dùng Tầng 4:**
> 1. Các mô hình AI hiện đại có bước **chuẩn hóa Unicode (NFKC)** nên Tầng 4 chỉ chống được bộ lọc khớp chuỗi cơ bản, **không đảm bảo 100% qua mặt AI sâu**.
> 2. Chỉ áp dụng cho **1–3 từ khóa lõi** trong bài Organic. **Cấm** dùng cho câu đầu tiên (Hook), Hashtag, Ads và Email.

#### 4.1. Bảng ánh xạ chữ cái Latin (A–Z, a–z) & Chữ số (0–9)

Công cụ/AI tra cứu trực tiếp bảng dưới đây để chuyển đổi từng ký tự của bất kỳ từ nào sang 1 trong 3 bộ font chuẩn:
* **Kiểu A – Sans-Serif Normal (Thẳng không chân):** Gần giống font mặc định của Facebook/Instagram nhất, ít gây chú ý, tự nhiên nhất.
* **Kiểu B – Sans-Serif Italic (Nghiêng không chân):** Hiện đại, rõ nét, dễ đọc trên điện thoại.
* **Kiểu C – Serif Italic (Nghiêng có chân - Kiểu `𝑡𝑢̛̣ 𝑡𝑢̛̉`):** Tạo điểm nhấn thị giác rõ rệt.

| Gốc | Kiểu A (Sans Normal) | Kiểu B (Sans Italic) | Kiểu C (Serif Italic) | Gốc | Kiểu A (Sans Normal) | Kiểu B (Sans Italic) | Kiểu C (Serif Italic) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **a** | `𝖺` | `𝘢` | `𝑎` | **A** | `𝖠` | `𝘈` | `𝐴` |
| **b** | `𝖻` | `𝘣` | `𝑏` | **B** | `𝖡` | `𝘉` | `𝐵` |
| **c** | `𝖼` | `𝘤` | `𝑐` | **C** | `𝖢` | `𝘊` | `𝐶` |
| **d** | `𝖽` | `𝘥` | `𝑑` | **D** | `𝖣` | `𝘋` | `𝐷` |
| **e** | `𝖾` | `𝘦` | `𝑒` | **E** | `𝖤` | `𝘌` | `𝐸` |
| **f** | `𝖿` | `𝘧` | `𝑓` | **F** | `𝖥` | `𝘍` | `𝐹` |
| **g** | `𝗀` | `𝘨` | `𝑔` | **G** | `𝖦` | `𝘎` | `𝐺` |
| **h** | `𝗁` | `𝘩` | `ℎ` | **H** | `𝖧` | `𝘏` | `𝐻` |
| **i** | `𝗂` | `𝘪` | `𝑖` | **I** | `𝖨` | `𝘐` | `𝐼` |
| **j** | `𝗃` | `𝘫` | `𝑗` | **J** | `𝖩` | `𝘑` | `𝐽` |
| **k** | `𝗄` | `𝘬` | `𝑘` | **K** | `𝖪` | `𝘒` | `𝐾` |
| **l** | `𝗅` | `𝘭` | `𝑙` | **L** | `𝖫` | `𝘓` | `𝐿` |
| **m** | `𝗆` | `𝘮` | `𝑚` | **M** | `𝖬` | `𝘔` | `𝑀` |
| **n** | `𝗇` | `𝘯` | `𝑛` | **N** | `𝖭` | `𝘕` | `𝑁` |
| **o** | `𝗈` | `𝘰` | `𝑜` | **O** | `𝖮` | `𝘖` | `𝑂` |
| **p** | `𝗉` | `𝘱` | `𝑝` | **P** | `𝖯` | `𝘗` | `𝑃` |
| **q** | `𝗊` | `𝘲` | `𝑞` | **Q** | `𝖰` | `𝘘` | `𝑄` |
| **r** | `𝗋` | `𝘳` | `𝑟` | **R** | `𝖱` | `𝘙` | `𝑅` |
| **s** | `𝗌` | `𝘴` | `𝑠` | **S** | `𝖲` | `𝘚` | `𝑆` |
| **t** | `𝗍` | `𝘵` | `𝑡` | **T** | `𝖳` | `𝘛` | `𝑇` |
| **u** | `𝗎` | `𝘶` | `𝑢` | **U** | `𝖴` | `𝘜` | `𝑈` |
| **v** | `𝗏` | `𝘷` | `𝑣` | **V** | `𝖵` | `𝘝` | `𝑉` |
| **w** | `𝗐` | `𝘸` | `𝑤` | **W** | `𝖶` | `𝘞` | `𝑊` |
| **x** | `𝗑` | `𝘹` | `𝑥` | **X** | `𝖷` | `𝘟` | `𝑋` |
| **y** | `𝗒` | `𝘺` | `𝑦` | **Y** | `𝖸` | `𝘠` | `𝑌` |
| **z** | `𝗓` | `𝘻` | `𝑧` | **Z** | `𝖹` | `𝘡` | `𝑍` |

* **Chữ số (Sans-Serif):** `0`→`𝟢`, `1`→`𝟣`, `2`→`𝟤`, `3`→`𝟥`, `4`→`𝟦`, `5`→`𝟧`, `6`→`𝟨`, `7`→`𝟩`, `8`→`𝟪`, `9`→`𝟫`

#### 4.2. Quy tắc Xử lý Dấu Tiếng Việt khi Chuyển đổi Unicode

Vì bộ ký tự Toán học Unicode không có sẵn chữ cái tiếng Việt có dấu dựng sẵn (NFC), công cụ/AI phải chọn **1 trong 2 phương pháp** sau:

**Phương pháp 1: Ghép dấu tổ hợp (NFD Decomposition — Giống cơ chế YayText)**
Tách chữ tiếng Việt thành `[Chữ cái gốc đã đổi font ở Bảng 4.1] + [Dấu phụ chữ cái] + [Dấu thanh]`:
* **Mã dấu phụ chữ cái (Combining Diacritics):**
  * Mũ `^` (`â, ê, ô`): thêm `U+0302` → `𝖺̂`, `𝖾̂`, `𝗈̂` / `𝑎̂`, `𝑒̂`, `𝑜̂`
  * Trăng `˘` (`ă`): thêm `U+0306` → `𝖺̆` / `𝑎̆`
  * Móc `̛` (`ơ, ư`): thêm `U+031B` → `𝗈̛`, `𝗎̛` / `𝑜̛`, `𝑢̛`
  * Chữ `đ` / `Đ`: **Giữ nguyên** `đ` / `Đ` thường (tránh dùng gạch ngang tổ hợp vì rất dễ bị lỗi hiển thị trên iOS/Android).
* **Mã 5 dấu thanh (gắn ngay sau dấu phụ nếu có):**
  * Sắc (`́`): `U+0301` | Huyền (`̀`): `U+0300` | Hỏi (`̉`): `U+0309` | Ngã (`̃`): `U+0303` | Nặng (`̣`): `U+0323`
* *Ví dụ ghép hoàn chỉnh:*
  * `tự tử` → `t` + (`u`+`̛`+`̣`) + ` ` + `t` + (`u`+`̛`+`̉`) = `𝗍𝗎̛̣ 𝗍𝗎̛̉` (Kiểu A) hoặc `𝑡𝑢̛̣ 𝑡𝑢̛̉` (Kiểu C).
  * `bạo lực` → `𝖻𝖺̣𝗈 𝗅𝗎̛̣𝖼` (Kiểu A) hoặc `𝑏𝑎̣𝑜 𝑙𝑢̛̣𝑐` (Kiểu C).
  * `lừa đảo` → `𝗅𝗎̛̀𝖺 đ𝖺̉𝗈` (Kiểu A) hoặc `𝑙𝑢̛̀𝑎 đ𝑎̉𝑜` (Kiểu C).

**Phương pháp 2: Chuyển đổi Bán phần (Partial Unicode Swap — Khuyên dùng cho tiếng Việt)**
* **Nguyên tắc:** Chỉ đổi font **các phụ âm và nguyên âm không dấu** bằng Bảng 4.1 (ưu tiên Kiểu A – Sans Normal vì đồng nhất kiểu nét), **giữ nguyên hoàn toàn các chữ tiếng Việt có dấu** (`ă, â, đ, ê, ô, ơ, ư` và nguyên âm mang dấu thanh).
* **Ưu điểm vượt trội:** Vẫn phá vỡ bộ lọc khớp chuỗi từ khóa, nhưng **100% không bị lệch dấu, không bị vỡ ô vuông** trên mọi hệ điều hành và giữ độ dễ đọc tối đa.
* *Ví dụ:* `𝗍ự 𝗍ử`, `𝖻ạo 𝗅ực`, `𝖼hết`, `𝗅ừa đả𝗈`, `𝗆a 𝗍ú𝗒`, `𝗀iảm 𝖼ân`.

#### 4.3. Bảng Ký tự Đồng hình (Homoglyphs — Tham khảo kỹ thuật)
Thay một vài chữ cái Latin bằng ký tự Cyrillic/Greek có hình dạng y hệt (chỉ dùng cho các ký tự không dấu trong từ nhạy cảm):
* `a` → `а` (U+0430) | `c` → `с` (U+0441) | `e` → `е` (U+0435) | `i` → `і` (U+0456) | `o` → `о` (U+043E) | `p` → `р` (U+0440) | `x` → `х` (U+0445) | `y` → `у` (U+0443)
* `A` → `А` (U+0410) | `C` → `С` (U+0421) | `E` → `Е` (U+0415) | `H` → `Н` (U+041D) | `M` → `М` (U+041C) | `O` → `О` (U+041E) | `P` → `Р` (U+0420) | `T` → `Т` (U+0422)

---

## 4. Quy tắc Đóng khung Ngữ cảnh & Kiểm soát Đa phương thức

Biến đổi mặt chữ mới chỉ giải quyết được **50% bài toán**. Hệ thống AI của các nền tảng đánh giá đồng thời **Ngữ cảnh văn bản + Hình ảnh + Âm thanh + Bình luận**.

### 4.1. Công thức đóng khung ngữ cảnh 3 lớp (Context Framing)
Với các chủ đề nhạy cảm cao (cảnh báo tự hại, lừa đảo, bạo lực, y tế):
1. **Neo ngữ cảnh ngay 2 dòng đầu:** Mở đầu bằng nhãn rõ mục đích như `[GÓC CHIA SẺ]`, `[CẢNH BÁO AN TOÀN]`, `[HỖ TRỢ TÂM LÝ]`, *"...nhằm nâng cao nhận thức và bảo vệ cộng đồng"*.
2. **Tỷ lệ từ khóa tích cực/giáo dục > 80%:** Bao quanh từ nhạy cảm phải là hệ thống từ vựng mang tính xây dựng (*lắng nghe, thấu hiểu, phòng ngừa, đồng hành, chia sẻ, hỗ trợ, chuyên gia*).
3. **Bắt buộc có thông điệp hỗ trợ ở cuối bài (với chủ đề tâm lý/khủng hoảng):** Chèn lời khuyên kết nối với người thân, chuyên gia tâm lý hoặc đường dây nóng hỗ trợ. Đây là tín hiệu quan trọng để AI (và kiểm duyệt viên khi kháng nghị) xác nhận mục đích nhân văn.

### 4.2. Kiểm duyệt đồng bộ 4 lớp (Tránh "lách chữ nhưng lộ hình/tiếng")
* **Lớp 1 – Caption & Hashtag:** Không dùng hashtag chứa từ gốc nhạy cảm (`#tutu`, `#luadao`). Thay bằng hashtag chủ đề tích cực (`#suckhoetinhthan`, `#canhbaoantoan`, `#langnghe`).
* **Lớp 2 – Chữ trên ảnh / Thumbnail (OCR):** AI quét toàn bộ văn bản trên hình ảnh và bìa video. Từ nào đã chuyển đổi ở caption **bắt buộc phải chuyển đổi tương tự trên ảnh/thumbnail**.
* **Lớp 3 – Giọng nói & Phụ đề (ASR):** AI chuyển giọng nói tiếng Việt sang văn bản rất chính xác. Khi thu âm video, hãy đọc trực tiếp bằng **Tầng 1 (Uyển ngữ)** hoặc dùng hiệu ứng âm thanh che/ngắt đúng từ nhạy cảm.
* **Lớp 4 – Hình ảnh minh họa (Computer Vision):** Tuyệt đối tránh ảnh vật sắc nhọn, máu, vết thương, đứng trên cao/lan can, thuốc lá, kim tiêm, ảnh Before/After, phóng to khuyết điểm cơ thể. Thay bằng hình ảnh ẩn dụ đồng cảm hoặc minh họa sáng sủa.

---

## 5. Bảng Ví dụ Tham chiếu Nhanh (Minh họa áp dụng 4 Tầng)

| Nhóm chủ đề | Từ gốc | Tầng 1 (An toàn mọi kênh) | Tầng 2 (Algospeak Organic) | Tầng 3 (Tách chữ) | Tầng 4 (Unicode A / C) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Tâm lý / Tự hại** | Tự tử / Tự sát | Nghĩ quẩn, tự làm hại bản thân, rời bỏ cuộc sống | 44 (tư tư), tự kết thúc | `t.ự t.ử`, `t/ự s/át` | `𝗍𝗎̛̣ 𝗍𝗎̛̉` / `𝑡𝑢̛̣ 𝑡𝑢̛̉` |
| **Sinh mạng** | Chết / Tử vong | Qua đời, ra đi mãi mãi, không qua khỏi | Đăng xuất, bay màu | `ch.ết`, `t.ử v.ong` | `𝖼𝗁ế𝗍` / `𝑐ℎ𝑒̂́𝑡` |
| **Bạo lực** | Bạo lực / Đánh đập | Xô xát, tổn hại thể chất, gây thương tích | Tác động vật lý | `b.ạo l.ực` | `𝖻ạo 𝗅ực` / `𝑏𝑎̣𝑜 𝑙𝑢̛̣𝑐` |
| **Y tế / Làm đẹp** | Trị dứt điểm / Giảm cân | Hỗ trợ cải thiện / Kiểm soát vóc dáng | Đẩy lùi / Về dáng, siết eo | `g.iảm c.ân` | `𝗀iảm 𝖼ân` |
| **Tài chính** | Lừa đảo / Cờ bạc | Hành vi gian lận / Trò chơi may rủi trái phép | Lùa gà, úp bô / Đỏ đen | `l.ừa đ.ảo`, `c.ờ b.ạc` | `𝗅ừa đả𝗈` / `𝑙𝑢̛̀𝑎 đ𝑎̉𝑜` |
| **Pháp luật** | Ma túy / Vũ khí | Chất cấm / Hung khí, vật sắc nhọn | Hàng trắng / Hàng nóng | `m.a t.ú.y`, `v.ũ kh.í` | `𝗆a 𝗍ú𝗒` |
| **Bán hàng / Reach** | Giá / Link / Shopee | Chi phí / Đường dẫn bình luận / Sàn TMĐT | Mấy cành, củ / Sàn cam | `g.iá`, `l.ink` | `𝗀iá`, `𝗅𝗂𝗇𝗄` |

---

## 6. Giao thức Thực thi cho AI & Công cụ Tự động hóa (AI Execution Protocol)

Khi nạp tệp này cho AI (Gemini, ChatGPT, Claude) hoặc quy trình tự động hóa để kiểm duyệt và chuyển đổi văn bản đầu vào, hệ thống thực thi chính xác theo **5 bước** sau:

1. **Xác định Đầu vào (Input Parameters):**
   * `Kênh`: `[Organic_ChuyenNghiep | Organic_CongDong | Ads | Email]`
   * `Mức_chuyển_đổi`: Nếu không chỉ định, mặc định áp dụng `Tầng 1` cho `Ads/Email` và `Tầng 1 + Tầng 2/3/4 (khi cần)` cho `Organic`.
2. **Quét Toàn văn (Semantic Scan):**
   * Quét toàn bộ văn bản theo **7 Nhóm ngữ nghĩa** và **2 Mẫu cấu trúc câu** tại Mục 1.
   * Lập danh sách mọi từ/cụm từ rủi ro tìm thấy (không giới hạn ở bảng ví dụ Mục 5).
3. **Biến đổi theo Tầng (Apply Transformation):**
   * Nếu `Kênh` = `Ads` hoặc `Email`: **Chỉ áp dụng Tầng 1**. Tuyệt đối giữ văn bản chuẩn chính tả, không ký tự đặc biệt.
   * Nếu `Kênh` = `Organic`:
     * Ưu tiên chuyển sang **Tầng 1** hoặc **Tầng 2**.
     * Với từ khóa lõi bắt buộc phải giữ nguyên mặt nghĩa nhưng dễ bị quét nhầm: áp dụng **Tầng 3** (`Chữ đầu + . + Phần còn lại`) hoặc **Tầng 4** (tra trực tiếp **Bảng 4.1 + Quy tắc 4.2**).
     * Giới hạn mật độ: Tổng số từ dùng Tầng 3 hoặc Tầng 4 không vượt quá **3 từ/bài**; không đặt ở dòng Hook đầu tiên và Hashtag.
4. **Kiểm tra Ngữ cảnh & Đóng khung (Context Verification):**
   * Đảm bảo bài có tiêu đề neo tích cực (với bài cảnh báo) và tỷ lệ ngôn từ mang tính xây dựng chiếm ưu thế.
   * Gợi ý chỉnh sửa đồng bộ cho **Chữ trên ảnh (OCR)** và **Lời thoại video (ASR)** nếu phát hiện từ nhạy cảm.
5. **Xuất Kết quả (Output Format):**
   * Trả về **Bản văn đã tối ưu** (sẵn sàng đăng tải).
   * Kèm **Bảng đối chiếu ngắn gọn**: `[Từ gốc] -> [Từ sau chuyển đổi] -> [Tầng áp dụng & Lý do]`.