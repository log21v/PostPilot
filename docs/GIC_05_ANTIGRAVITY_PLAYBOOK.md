# PostPilot — Cách giao việc cho Google Antigravity

**Dùng cùng:** `GIC_04_TIEN_DO.md` (bảng việc), `GIC_01` (phạm vi, kỹ thuật), `GIC_02` (tiêu chí xong).
**Lưu ý:** tên menu và đường dẫn cấu hình dưới đây theo Antigravity bản phát hành cuối 2025. Nếu bản nhóm đang dùng khác, kiểm tra lại trong phần Settings/Customizations của Antigravity; nguyên tắc vẫn giữ.

---

## 1. Thiết lập một lần (Thùy, trong việc C03)

1. **Cài đặt an toàn cho agent**
   - Chế độ chạy lệnh terminal: chọn mức **cần hỏi trước** (không "luôn tự chạy"). Cho phép sẵn các lệnh an toàn: `npm run build`, `npm run lint`, `npm test`, `npx tsc --noEmit`.
   - Chế độ duyệt kế hoạch: **luôn yêu cầu review** với việc lớn (Planning mode), Fast mode chỉ cho sửa nhỏ.
   - Không để agent đăng nhập Facebook/Instagram bằng trình duyệt của nó. Phần đăng thật do người chạy (C15, C18).
2. **Bí mật:** `.env.local` nằm trong `.gitignore`; chỉ commit `.env.example` có tên biến, không có giá trị. Không dán khóa vào khung chat với agent.
3. **Đưa tài liệu vào repo** ở `docs/`: `GIC_01`, `GIC_02`, `GIC_04`, file này. Agent đọc được để bám phạm vi.
4. **File rules cho Antigravity:** bản gốc duy nhất là **`.agent/rules/postpilot.md` trong repo `Web_Product_Pilot`**. File này không chép lại nội dung rules để tránh lệch; muốn đổi luật thì sửa file trong repo (theo `quan-ly/GIC_09_QUY_TRINH_THAY_DOI.md`). Khi kiểm đầu ra của agent (mục 4), đối chiếu với file rules đó. Các ý bắt buộc phải có trong rules: không có đường đăng/gửi khi chưa duyệt (kiểm ở server); bí mật chỉ ở env phía server; structured output + validate; cache Gemini khi phát triển; kiểm quy cách nền tảng bằng code; kho media riêng tư theo workspace + URL ký tạm; không lệnh xóa dữ liệu/force push; chỉ làm việc có ID trong GIC_04.

5. **Workflow dùng lại** (tùy chọn, thường đặt ở `.agent/workflows/`, gọi bằng `/ten-workflow`): tạo `/kiem-tra` chạy typecheck + lint + test, và `/giao-viec` chứa mẫu ở mục 2.

---

## 2. Mẫu giao một việc (dán vào Agent Manager)

Một việc = một ID trong `GIC_04` = một nhánh git = một cuộc chat mới. Việc lớn hơn 1 ngày thì tách đôi.

```text
Việc: [ID] – [tên việc từ GIC_04]
Nhánh: feat/[id]-[ten-ngan]

Bối cảnh: đọc docs/GIC_01 mục [x] và docs/GIC_02 bước [A?/B?/E?].
Đã có sẵn: [bảng/route/component liên quan, ví dụ: bảng sources, lib/gemini.ts]

Làm:
1. ...
2. ...

Không làm:
- [phần thuộc việc khác, ví dụ: chưa làm UI duyệt (C13)]

Xong khi (tôi sẽ tự kiểm):
- [chép nguyên cột "Xong khi" của ID]
- npx tsc --noEmit và npm run lint không lỗi

Trước khi code: đưa Implementation Plan để tôi duyệt.
Sau khi code: walkthrough + ảnh chụp màn hình (nếu có UI) + lệnh để tôi tự chạy kiểm.
```

---

## 3. Gợi ý prompt cho các việc chính

Chỉ ghi phần "Làm" và "Xong khi" khác mẫu. Ghép vào mẫu ở mục 2.

**C04 – Schema DB**
> Tạo migration Supabase cho các bảng trong docs/GIC_01 mục 8 "Mô hình dữ liệu tối thiểu" và enum trạng thái ở mục "Trạng thái". Token Meta trong ChannelConnection lưu dạng mã hóa (khóa mã hóa đọc từ env). Bật RLS: người dùng chỉ thấy dữ liệu workspace mình là thành viên. Kho media **riêng tư** theo workspace: đường dẫn `{workspace_id}/...`, policy Storage chỉ cho thành viên workspace đọc/ghi. Thêm hàm server `getSignedMediaUrl(assetId, ttlSeconds)`. Viết file seed theo docs/GIC_02 mục 3–4.

**C08 – Gemini bước 1**
> Viết `lib/pipeline/extractFacts.ts`: nhận văn bản nguồn, gọi Gemini với JSON schema bước 1, validate zod. Sau đó **kiểm bằng code** mỗi `quote` có phải chuỗi con của nguồn (chuẩn hóa khoảng trắng, dấu nháy); cái nào không khớp gắn cờ. Prompt hệ thống: chỉ trích điều nguồn nói, giữ điều kiện đi kèm số liệu trong `qualifiers`, phát hiện mâu thuẫn trong nguồn. Thêm script `npm run try:extract -- fixtures/smartplus.txt` in kết quả.

**C10 – Gemini bước 2**
> Đầu vào: facts đã lưu + danh sách AudienceSegment của workspace. Trạng thái `applies|conditional|not_applicable|other_product|unclear`. Prompt: không đoán; nếu nguồn không nói thì `unclear` kèm `open_questions`; suy luận phải ghi rõ là suy luận trong `reason`. UI bảng tệp cho sửa trạng thái và nhập input chuyên môn (lưu user + thời điểm).

**C11 – Gemini bước 3**
> Chỉ dùng facts + hồ sơ thương hiệu + quy cách kênh + bảng tệp **đã người dùng xác nhận**. Ma trận: FB 1, IG 1 (chung); email/tin nhắn chỉ cho tệp `applies|conditional|other_product`. Giữ nguyên biến `[Tên khách]`. Chế độ Chiến dịch dùng giọng văn + bài mẫu, không cần tệp.

**C12 – Kiểm tra**
> Hai phần: (1) `lib/checks/platform.ts` thuần code: caption IG ≤ 2.200, hashtag ≤ 30, @tag ≤ 20, ảnh IG JPEG/tỷ lệ 0,8–1,91/rộng 320–1440/≤ 8 MB, từ cấm của thương hiệu (so khớp không dấu và có dấu). Viết unit test cho từng luật. (2) Gemini bước 4 cho bám nguồn, khái quát hóa, nhạy cảm. Cờ `block` còn mở thì API gửi duyệt trả lỗi 409.

**C09 – Ảnh**
> `lib/image/adapt.ts` dùng sharp: đọc kích thước/định dạng, trả danh sách vi phạm IG; tạo 1080×1350 theo `crop` (giữa) hoặc `pad` (nền màu thương hiệu), xuất JPEG sRGB chất lượng 85–90, giữ file gốc, lưu bản đã chỉnh vào kho riêng của workspace. Unit test với ảnh 1080×1920 PNG tạo bằng sharp trong test.

**C13 – Duyệt**
> State machine theo docs/GIC_01 mục "Trạng thái", viết thành 1 hàm thuần có test cho mọi chuyển trạng thái hợp lệ/không hợp lệ. Sửa nội dung bản Đã duyệt → về Chờ duyệt. Chỉ role Người duyệt gọi được API duyệt (kiểm ở server).

**C15 – Đăng thật** (agent viết code, **người chạy thử**)
> `lib/publish/facebook.ts` và `instagram.ts` theo ràng buộc docs/GIC_01 mục 8 (Graph API v27.0). Trước khi đăng kiểm lại: đã duyệt, không sửa sau duyệt; tạo URL ký mới (TTL ≥ 1 giờ vì container IG cần tải ảnh) và kiểm URL trả 200. Mỗi PublishRecord có `idempotency_key`; thử lại thì kiểm trạng thái trước. Một kênh lỗi không chặn kênh khác. **Không chạy thử đăng thật**; viết test với mock HTTP, tôi sẽ tự chạy với Page test.

**C16 – Số liệu**
> Trước khi code, mở tài liệu Insights hiện hành (Page và IG Media, v27.0) và liệt kê tên metric định dùng kèm link để tôi duyệt. Không đoán tên metric.

---

## 4. Kiểm đầu ra của agent (người làm, mỗi việc ~10 phút)

Trước khi đổi trạng thái 🔍 → ✅ trong `GIC_04`:

- [ ] Đọc **diff**, không chỉ đọc walkthrough. File lạ, thư viện mới không cần thiết → hỏi lại.
- [ ] Tự chạy đúng cột "Xong khi". Agent nói "đã kiểm" chưa tính là xong.
- [ ] Tìm bí mật: `git diff | grep -iE "key|token|secret|AIza|EAA"` không ra giá trị thật.
- [ ] Bản chưa duyệt không có đường đăng: thử gọi thẳng API đăng/duyệt bằng tài khoản Biên tập viên → phải bị từ chối.
- [ ] Không có tính năng ngoài phạm vi chui vào.
- [ ] `npm run build` xanh, rồi mới merge vào `main` và deploy.
- [ ] Ghi 1 dòng vào nhật ký mục 5 của `GIC_04`.

**Dấu hiệu nên dừng agent và giao lại:** sửa 3 lần cùng một lỗi chưa xong; tự đổi schema DB của việc khác; đề xuất "tạm tắt" kiểm tra/RLS để chạy được; gọi API Meta/Gemini liên tục. Khi đó: mở chat mới, giao việc nhỏ hơn, dán thông báo lỗi cụ thể.

---

## 5. Phối hợp Thùy và Ngân khi dùng agent song song

- Chia theo vùng file: Thùy giữ `lib/pipeline/`, `lib/checks/`; Ngân giữ `lib/publish/`, `lib/image/`, `app/(app)/review`, `app/(app)/calendar`. Schema DB chỉ Ngân sửa (C04), Thùy cần cột mới thì nhắn.
- Merge vào `main` ít nhất 1 lần/ngày trước họp 21:00; không để nhánh sống quá 2 ngày.
- Mỗi tối trong họp: mở `GIC_04`, đổi trạng thái, ghi nhật ký, đối chiếu cổng G gần nhất.

## 6. Ghi cho AI Usage Declaration

Ghi lại trong quá trình làm (B11 cần): bản Antigravity, các model đã chọn trong Antigravity, việc nào chủ yếu do agent viết, người nào kiểm. Nhóm vẫn chịu trách nhiệm toàn bộ code và nội dung (quy tắc brief).
