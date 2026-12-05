# Đối chiếu 5 tài liệu chính sách với code `lib/policy/data.ts`

- Người làm: Thùy · Ngày: 04/12/2026 (giờ VN) · Theo: tin nhắn Long 04/12 (đối chiếu từng dòng, hạn trước 05/12) và giấy 2.12 mục 8.
- Tài liệu: 5 file `docs/chinh-sach/` trên `main` 150236e (Long đẩy 04/12).
- Code: `lib/policy/data.ts`. Có xem thêm các luật dùng dữ liệu này: `lib/checks/content.ts`, `lib/checks/policyChecks.ts`, `lib/pipeline/analyzeImage.ts`, `lib/checks/platform.ts`.
- Cách đọc kết quả:
  - **Khớp:** code có đúng ý hoặc đúng từ của tài liệu.
  - **Suy ra:** code không chép nguyên văn, nhưng theo đúng công thức tài liệu cho phép.
  - **Thiếu:** tài liệu có, code không có.
  - **Thừa:** code có, tài liệu không có.
- Phạm vi: đây là đối chiếu **tài liệu ↔ code**. Việc đối chiếu chính tài liệu với trang Meta, FTC, Google từng dòng chưa làm lại; link và ngày xem đã có từ D56.

## 1. Tóm tắt

| Phần trong `data.ts` | Kết quả | Đã sửa trong PR này |
|---|---|---|
| `POLICY_SOURCES` (22 trích mục) | 21 khớp, 1 sai số mục (`fbCircumvention`) | Sửa nhãn mục (không đổi luật) |
| `CHANNEL_POLICY_SUMMARIES` (prompt bước 4) | Khớp; 1 ý của Facebook lấy từ file Instagram và file Algospeak | Không (chờ Long) |
| `SENSITIVE_TERM_GROUPS` (8 nhóm) | Từ trong code đều có trong tài liệu; **thiếu khá nhiều từ** | Không (thêm từ là đổi luật, chờ Long) |
| `FAKE_SCARCITY_AND_COMPETITOR_TERMS` | Khớp; thừa 3 cụm | Không |
| `EMAIL_SPAM_TRIGGER_TERMS` | Khớp đủ 22/22 | — |
| `CIRCUMVENTION_TARGET_TERMS` | Chú thích ghi nguồn chưa đủ | Sửa chú thích |
| `TIER1_EUPHEMISM_GROUPS` | Đúng 7 nhóm; nhiều cặp thay từ là **suy ra**, không có nguyên văn | Không (chờ Long) |
| `POLICY_OFFICIAL_SOURCES` | Đủ 4 tài liệu; file Algospeak không có trang chính thức (`null`) | — |

## 2. `POLICY_SOURCES` — tên mục ghi trong thẻ cảnh báo

| Mã | Ghi trong code | Tài liệu | Kết quả |
|---|---|---|---|
| fbCommunity | Mục 1 (Tiêu chuẩn Cộng đồng) | FB §1 | Khớp |
| fbAdsProhibited | Mục 2.1 (Nội dung bị cấm) | FB §2.1 | Khớp |
| fbCircumvention | ~~Mục 3 (Chống lách chính sách)~~ | FB §3 là "Lưu ý Vận hành & Xử lý Vi phạm"; ý lách chính sách nằm ở **§3 ý 3** (Quy trình Kháng nghị) | **Đã sửa** thành "Mục 3, ý 3 (Quy trình kháng nghị — Cố tình lách chính sách)" |
| igRecommendation | Mục 2 (Nguyên tắc Đề xuất) | IG §2 | Khớp |
| igLimits | Mục 3 (Giới hạn Hoạt động & Nội dung) | IG §3 | Khớp |
| igAds | Mục 4 (Chính sách Quảng cáo) | IG §4 | Khớp |
| emailUnsubscribe | Mục 2 & Mục 4 (Hủy đăng ký) | Email §2 (One-Click Unsubscribe), §4 (CAN-SPAM opt-out) | Khớp |
| emailSubjectFormat | Mục 3.1 | Email §3.1 | Khớp |
| emailAddress | Mục 4 (CAN-SPAM — Địa chỉ) | Email §4 ý 1 | Khớp |
| sensitiveCore | Nguyên tắc cốt lõi | Từ nhạy cảm, khung đầu | Khớp |
| sensitiveMedical … sensitiveImage (10 mã) | Mục 1–9 | Từ nhạy cảm §1–§9 | Khớp tên và số mục |
| algospeakTier1 | Mục 1, Mục 3 (Tầng 1), Mục 5 | Algospeak §1, §3 Tầng 1, §5 | Khớp |
| algospeakContextFraming | Mục 4.1 & 4.2 | Algospeak §4.1, §4.2 | Khớp |

## 3. `CHANNEL_POLICY_SUMMARIES` — tóm tắt đưa vào prompt bước 4

- **Chung:** 4/4 ý khớp (Từ nhạy cảm, khung đầu và §1–§7).
- **Facebook** (nguồn ghi FB §2.1):
  - "Không gọi thẳng đặc điểm cá nhân": FB §2.1 — Khớp.
  - "Không câu tương tác lộ liễu (tag N bạn, comment để nhận quà, like nếu)": **file Facebook không có**. Ý này nằm ở IG §2.3 và Algospeak §1.1 nhóm 7. FB §1.4 chỉ nói clickbait/spam. → **Q-AG-35a**.
  - "BĐS/Tuyển dụng/Tín dụng không phân biệt…": FB §2.2 nói về giới hạn nhắm đối tượng; câu chữ phân biệt đối xử nằm ở Từ nhạy cảm §3. Ý đúng, chỉ khác file.
  - "Y tế/tài chính không cam kết 100%; tôn trọng bản quyền": FB §2.2, §1.5 — Khớp.
- **Instagram:** 4/4 ý khớp (IG §1, §2, §3: caption 2.200 ký tự, tối đa 5 hashtag, ưu tiên 3–5; §2.6 Paid Partnership).
- **Email:** 4/4 ý khớp (Email §3.1, §3.2, §4; Từ nhạy cảm §8).

## 4. `SENSITIVE_TERM_GROUPS` — 8 nhóm từ nhạy cảm (Từ nhạy cảm §1–§7, FB §2.1)

Mọi từ đang có trong code đều có trong tài liệu (một vài từ viết gọn, ví dụ "hàng siêu cấp" từ "siêu cấp"; "tăng giá gấp đôi" từ "tăng giá gấp đôi sau 6 tháng"). Danh sách dưới đây là các từ **thiếu**. Thêm từ là đổi luật, nên Thùy **chưa thêm**, chờ Long chọn (**Q-AG-35b**).

| Nhóm (mục) | Thiếu trong code | Ghi chú |
|---|---|---|
| Y tế, làm đẹp (§1.1) | đánh bay; giảm X kg trong Y ngày; tăng kích thước vòng 1/vòng 3; hói đầu; rụng tóc từng mảng; nám chân sâu; mụn bọc/mụn viêm; sẹo lồi/lõm; lột xác; kháng sinh; cắt mí; nâng mũi; viêm xoang; trĩ; xương khớp; suy gan/thận; vảy nến; nấm; lang ben | "chữa khỏi" đã có ở `CLAIM_PATTERNS` (CNT-07). Từ ngắn như "trĩ", "nấm" dễ bắt nhầm (nấm ăn, …) |
| Tài chính (§2.1) | cầm đồ; NFT; sàn giao dịch; đánh bạc; cá độ; xổ số | "không rủi ro" đã có ở CNT-07; crypto, tiền ảo, cá cược, lô đề, cờ bạc đã có ở CNT-08. "đánh bạc", "cá độ" đáng thêm nhất |
| BĐS, tuyển dụng (§3.1) | tuổi từ 20–25; ngoại hình ưa nhìn; khu dân cư dành cho người trẻ/lớn tuổi; không tiếp người vùng X; cam kết sinh lời X%/năm | Các cụm có số (X, 20–25) cần viết bằng regex |
| TMĐT (§4.1) | giá rẻ bất ngờ cho hàng hiệu; mở khóa tài khoản TikTok; mua bán BM | |
| Giáo dục (§5.1) | cam kết IELTS 8.0 sau 1 tháng; lương nghìn đô | Có số, cần regex |
| Đặc điểm cá nhân (§6.1, FB §2.1) | bạn bị rụng tóc; dành cho người da đen/người khuyết tật; người độc thân theo đạo … | `checkPersonalAttributes` (regex) bắt được dạng "Bạn đang bị …" chung |
| Chính trị (§6.2) | bỏ phiếu; chính phủ; chiến tranh; khủng hoảng biên giới; biến đổi khí hậu (vận động chính sách) | Từ rất chung, dễ bắt nhầm bài tin tức |
| Cấm tuyệt đối (§7) | súng; đạn; bộ phận cơ thể người; động vật hoang dã quý hiếm | "thuốc lá, thuốc lá điện tử, vape, pod" đã có ở CNT-08/`index.ts`. "đạn" quá ngắn, dễ bắt nhầm |

Nhóm "Cấm tuyệt đối" ghi `severity: "block"`, `overridable: true`. Tài liệu §7 ghi "xóa nội dung ngay hoặc khóa tài khoản vĩnh viễn". Mức Chặn khớp; cho bỏ qua là theo D53/D58, không phải theo tài liệu.

## 5. Các danh sách khác

- **`FAKE_SCARCITY_AND_COMPETITOR_TERMS`** (§4.1):
  - 7 cụm khớp.
  - **Thừa 3 cụm** không có trong tài liệu: "chỉ còn 1 suất", "hơn hẳn đối thủ", "vượt trội hơn hãng". Cùng ý "tốt hơn hãng [đối thủ]"/"chỉ còn 1 suất cuối cùng", nên Thùy để nguyên.
- **`EMAIL_SPAM_TRIGGER_TERMS`** (§8): khớp đủ 22/22 cụm của 3 hàng chữ. Hàng "Ký tự & Định dạng" được kiểm bằng luật riêng (`EMAIL_SUBJECT_CAPS`, `EMAIL_PUNCT_ABUSE`, giả Re:/Fwd:).
- **`CIRCUMVENTION_TARGET_TERMS`:**
  - Chú thích cũ ghi nguồn là "Nguyên tắc 3", nhưng mục đó chỉ nêu 4 ví dụ (giảm cân, trị mụn, vay tiền, sex).
  - Các từ còn lại lấy từ §1–§7 và Algospeak §5.
  - **Đã sửa chú thích** cho đúng (không đổi danh sách).
- **Luật viết bằng regex/AI có đủ ý tài liệu:**
  - Câu tương tác: IG §2.3 → `POL_ENGAGEMENT_BAIT`.
  - Đặc điểm cá nhân: §6.1, Algospeak §1.2.
  - Khan hiếm giả.
  - Email:
    - hủy đăng ký và địa chỉ: Email §2, §4;
    - tiêu đề viết hoa, `!!!`, giả Re:/Fwd: (§3.1).
  - Đóng khung ngữ cảnh: Algospeak §4.1, §4.2 lớp 1.
  - Ảnh: Từ nhạy cảm §9 ý 1–6 → 9 loại lỗi ở `analyzeImage.ts`. Ý 7 (âm thanh) không áp dụng vì app chưa có video.

## 6. `TIER1_EUPHEMISM_GROUPS` — cặp thay từ (Algospeak §3 Tầng 1, §5)

- Đúng 7 nhóm của §1.1. Code **không** có Tầng 2–4 (đúng chú thích và D57).
- Cặp có **nguyên văn** ở §5: tự tử/tự sát → nghĩ quẩn, tự làm hại bản thân, rời bỏ cuộc sống; chết/tử vong → qua đời, ra đi mãi mãi, không qua khỏi; bạo lực/đánh đập → xô xát, tổn hại thể chất, gây thương tích; trị dứt điểm → hỗ trợ cải thiện; giảm cân → kiểm soát vóc dáng; lừa đảo → hành vi gian lận; cờ bạc → trò chơi may rủi trái phép; ma túy → chất cấm; vũ khí → hung khí, vật sắc nhọn; giá → chi phí, mức đầu tư; link → đường dẫn bình luận; shopee → sàn TMĐT.
- Cặp **suy ra** theo 5 công thức Tầng 1 (§3), không có nguyên văn:
  - rạch tay, trầm cảm, giết, máu me, tra tấn;
  - cần sa, thuốc lá, vape, thuốc kê đơn;
  - chữa khỏi, chữa tận gốc, đặc trị;
  - cá cược, vay nóng, làm giàu nhanh;
  - khiêu dâm, kích dục, khỏa thân, bạo loạn;
  - tiktok, youtube, zalo;
  - và các từ thay thêm trong cặp nguyên văn (ví dụ "chiếm đoạt tài sản trái phép", "liên kết tham khảo", "gian hàng trực tuyến").
- **Q-AG-35c:** nhóm 7 "Tín hiệu bóp tương tác" (giá, link, shopee, tiktok, youtube, zalo).
  - Tài liệu xếp nhóm này là "không vi phạm nhưng bị giảm phân phối".
  - Đổi tên nền tảng ("tiktok" → "nền tảng video ngắn") để tránh giảm phân phối gần với tinh thần "lách" mà D57/D58 đã bỏ ở lời giải thích.
  - Long xem giữ hay bỏ nhóm này khỏi gợi ý thay từ.

## 7. Câu hỏi cho Long

- **Q-AG-35a:** ý "không câu tương tác" trong tóm tắt Facebook lấy từ file Instagram/Algospeak. Giữ (vì Meta áp dụng chung) và đổi nguồn ghi thành IG §2.3, hay bỏ khỏi tóm tắt Facebook?
- **Q-AG-35b:** có thêm các từ "Thiếu" ở mục 4 không? Thùy đề xuất:
  - thêm các cụm nhiều chữ, ít bắt nhầm: đánh bạc, cá độ, xổ số, cầm đồ, đánh bay, lột xác, nâng mũi, cắt mí, rụng tóc từng mảng, mua bán BM, bộ phận cơ thể người, động vật hoang dã;
  - **không** thêm từ ngắn, chung chung: trĩ, nấm, đạn, súng, chính phủ, chiến tranh;
  - các cụm có số (tuổi 20–25, IELTS 8.0, sinh lời X%) để bước 4 (AI) bắt theo ngữ cảnh.
- **Q-AG-35c:** nhóm thay từ "Tín hiệu bóp tương tác": giữ hay bỏ?
