# Giao thức Lập trình ↔ Antigravity

**Phiên bản:** 1.3 — 28/11/2026 · **Luồng soạn:** Lập trình · **Trạng thái:** Quản lý duyệt 28/11
**Đổi gì (1.1 → 1.2):** theo Long 28/11 17:04: máy có luồng Lập trình chỉ Long dùng; Thùy, Ngân làm trên máy riêng, đẩy GitHub cuối ngày; giấy giao việc riêng từng người; báo cáo tách theo người.
**Nằm ở repo:** `docs/lap-trinh/GIAO_THUC.md` (sau khi được duyệt)

## 1. Ai làm gì

| Bên | Làm | Không làm |
|---|---|---|
| **Luồng Lập trình** (Claude) | Soạn việc cần làm + cách làm; đọc báo cáo của agent; rà code (chỉ đọc); trả lời câu hỏi; cập nhật rules khi GIC_01 đổi | Không sửa code, không chạy lệnh trên máy đội |
| **Antigravity** (agent của Thùy, Ngân) | Code theo việc được giao; chạy kiểm tra; ghi báo cáo sau mỗi việc | Không sửa file của luồng Lập trình (mục 2); không tự thêm việc |
| **Thùy, Ngân** | Làm trên máy riêng; giao việc cho agent bằng `/giao-viec`, duyệt Implementation Plan, tự kiểm "Xong khi", mở PR, đẩy GitHub cuối ngày | |
| **Luồng Tổng quản lý** | Duyệt mọi thay đổi của luồng Lập trình trước khi vào repo, đối chiếu với các luồng khác | |
| **Long** | Quản lý tổng; gửi giấy giao việc cho Thùy, Ngân; gộp PR và kéo `main` về máy này cuối ngày; báo luồng Lập trình | |

## 2. File trao đổi (trong `docs/lap-trinh/` của repo)

| File | Ai viết | Ai đọc | Nội dung |
|---|---|---|---|
| `VIEC_CAN_LAM.md` | Chỉ luồng Lập trình | Long | Hiện trạng repo, việc của Long, tổng thể đợt, trả lời Q-AG |
| `GIAO_VIEC_THUY.md`, `GIAO_VIEC_NGAN.md` | Chỉ luồng Lập trình | Người đó + agent của họ | Việc đợt này theo thứ tự, cách làm từng việc, test QA phải qua. Có số phiên bản; Long gửi cho từng người |
| `BAO_CAO_THUY.md`, `BAO_CAO_NGAN.md` | Chỉ agent của người đó (thêm vào cuối, không sửa mục cũ) | Luồng Lập trình, Quản lý | Mỗi việc xong (hoặc kẹt) một mục theo mẫu mục 3. Tách theo người để không xung đột khi gộp |
| `GIAO_THUC.md` | Chỉ luồng Lập trình | Mọi bên | File này |

Rules của agent (`.agent/rules/postpilot.md`) vẫn là luật gốc. Các file trên không được trái rules; nếu trái thì rules thắng và agent ghi câu hỏi.

**Bản gốc của code là GitHub** (repo riêng tư). Thư mục `D:\Greenwich Industry Challenge\Web_Product_Pilot` trên máy Long chỉ là bản Long kéo về.

**Máy và quyền truy cập:** luồng Lập trình chỉ đọc được thư mục `D:\Greenwich Industry Challenge\Web_Product_Pilot` trên máy Long. Không thấy máy Thùy, Ngân. Vì vậy luồng Lập trình chỉ biết việc của họ khi Long đã gộp PR và kéo `main` về máy này.

## 3. Mẫu một mục trong `BAO_CAO_[TÊN].md`

```markdown
## [ID việc] — [tên ngắn] — [ngày giờ, giờ VN]
- Người giao: Thùy | Ngân · Nhánh: feat/... · PR: (link hoặc "chưa mở")
- Theo VIEC_CAN_LAM phiên bản: x.y
- Trạng thái: Xong chờ người kiểm | Kẹt | Làm một phần
- File đã thêm/sửa/xóa: ...
- Thay đổi "hợp đồng" (lib/types, schema DB, biến môi trường, route API): có/không — nếu có, ghi rõ
- Kết quả `npm run check` và `npm run build`: xanh | lỗi (dán lỗi, không dán giá trị bí mật)
- Cách tự kiểm theo cột "Xong khi": ...
- Lệch so với VIEC_CAN_LAM (làm khác, bỏ bớt, thêm): ... và lý do
- Câu hỏi cho luồng Lập trình: Q-AG-[số]: ... (không có thì ghi "không")
- Giờ push cuối cùng lên GitHub: [giờ VN] (người làm điền khi đẩy)
```

## 4. Vòng làm việc (theo ngày)

1. Luồng Lập trình soạn hoặc sửa các file ở `/mnt/project-files/lap-trinh/` → gửi luồng Tổng quản lý.
2. Quản lý đồng ý → luồng Lập trình chép vào repo trên máy Long (`docs/lap-trinh/`) và `D:\Greenwich Industry Challenge\lap-trinh\`. Long commit và đẩy lên GitHub; gửi giấy giao việc cho Thùy, Ngân.
3. Thùy/Ngân kéo `main`, giao từng việc cho agent bằng `/giao-viec`, ghi ID và phiên bản giấy giao việc.
4. Agent đọc rules + giấy giao việc → Implementation Plan → người duyệt → code → `npm run check` + `npm run build` → ghi một mục vào `BAO_CAO_[TÊN].md` → walkthrough.
5. Người làm tự kiểm "Xong khi", mở PR, đẩy lên GitHub cuối ngày (việc ghi "đẩy ngay" thì đẩy khi xong).
6. Cuối ngày Long gộp PR, kéo `main` về máy này, nhắn luồng Lập trình "đã kéo bản mới".
7. Luồng Lập trình đọc báo cáo + rà code (chỉ đọc) → cập nhật hiện trạng, trả lời Q-AG, viết giấy giao việc phiên bản mới → báo luồng QA việc cần kiểm (🔍) kèm ID và test phải qua → báo luồng Tổng quản lý khi báo cáo có lệch kế hoạch hoặc Q-AG đụng phạm vi (quy trình chung do luồng Tổng quản lý giữ; Long chuyển giúp) → quay về bước 1. Phát hiện lỗi thì ghi thành việc sửa có ID trong giấy giao việc, không tự sửa code.

Câu hỏi Q-AG cần trả lời trong ngày: người làm nhắn Long, Long chuyển luồng Lập trình (không chờ cuối ngày).

## 5. Khi nào phải dừng và hỏi

Agent dừng, ghi câu hỏi Q-AG vào báo cáo, không đoán, khi:
- Việc cần đổi `lib/types/`, schema DB hoặc biến môi trường mà `VIEC_CAN_LAM` không nói.
- Việc đụng thư mục của người kia (bảng người giữ trong rules).
- Tài liệu mâu thuẫn, hoặc `VIEC_CAN_LAM` trái rules.
- Cần thư viện mới, hoặc cần tắt một kiểm tra/RLS để chạy được.

Câu trả lời nằm ở mục "Trả lời câu hỏi" của `VIEC_CAN_LAM` và trong giấy giao việc phiên bản kế tiếp của người hỏi. Câu hỏi đổi phạm vi hoặc quyết định thì luồng Lập trình chuyển Quản lý/Long, không tự quyết.

## 6. Quy ước

- Giờ ghi theo giờ VN (UTC+7). ID việc theo `docs/GIC_04_TIEN_DO.md`; việc sửa lỗi phát sinh dùng `FX-[số]`.
- Không dán khóa, token, mật khẩu vào bất kỳ file nào ở đây.
- `docs/` (bản sao GIC_01…) chỉ luồng Lập trình chép lại; agent không sửa.
