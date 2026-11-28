# K1 — Áp RAG và luật nội dung Meta vào kiến trúc đã chốt

**Ngày:** 28/11/2026 · **Luồng:** Kiến trúc & kỹ thuật · **Căn cứ:** họp team 14:30 28/11 (Long chốt MVP + kiến trúc K0), hai file nhóm gửi `RAG_GIAI_THICH_VA_RULES.md` và `FIX_RULE_META_CONTENT.md`.
**Kết luận ngắn:** không thêm dịch vụ nào. RAG làm ở **mức 0** (đúng khuyến nghị §6 và §12 của file RAG): dữ liệu có cấu trúc trong Postgres của Supabase, lọc theo workspace, lấy vài đoạn phù hợp đưa vào prompt Gemini. Không dùng vector DB, không dùng Gemini File Search trong MVP.

---

## 1. "AI học hỏi" trong MVP nghĩa là gì (nói đúng khi pitch)

Yêu cầu họp: *AI học giọng văn, bản chất thương hiệu, bài mẫu người dùng đưa vào, và nội dung có tương tác cao.*

Cách làm thực tế: **không huấn luyện lại Gemini.** Mỗi lần soạn bài, hệ thống **tìm** trong kho tri thức của đúng workspace vài thứ liên quan nhất, rồi đưa kèm vào yêu cầu gửi Gemini:

| Nguồn "học" | Lấy từ đâu | Dùng để |
|---|---|---|
| Giọng văn, tính cách, từ nên/tránh | Hồ sơ thương hiệu (C06) | Hướng dẫn giọng |
| Brief chiến dịch còn hiệu lực | Tài liệu loại `brief` | **Bằng chứng** cho giá, ngày, ưu đãi, điều kiện |
| Bài mẫu người dùng đưa vào | Tài liệu loại `sample_post`, đã gắn "dùng làm mẫu" | Mẫu giọng văn, **không** làm bằng chứng số liệu (RAG-04) |
| Bài đã đăng có tương tác cao | Bài "Đã đăng" của workspace + `MetricSnapshot`, lấy top 3 | Mẫu giọng/định dạng, ghi rõ "chỉ số tại thời điểm X" |

Câu pitch đề xuất: *"PostPilot học thương hiệu bằng cách tìm đúng tài liệu và bài mẫu thương hiệu đã cho phép, rồi đưa cho Gemini khi soạn; mọi số liệu phải truy về nguồn, thiếu thì hỏi người dùng."* Không nói "AI tự học", "AI được huấn luyện trên dữ liệu của bạn".

⚠ Bài tương tác cao: trước 05/12 chỉ có 2–4 bài thật (C18) → demo phần này với số nhỏ, nói rõ cỡ mẫu.

## 2. Thay đổi kiến trúc (nhỏ)

```
 Nguồn mới ──► Bước 1 trích dữ kiện (giữ nguyên, quote khớp nguồn)
                       │
 Kho tri thức ──► [MỚI] Truy xuất tri thức: lọc workspace + trạng thái + hiệu lực
 (Postgres)            → lấy ≤ 5 đoạn có ID
                       │
                 Bước 3 sinh phiên bản (facts + đoạn tri thức có ID)
                       │
                 Bước 4 kiểm tra: code → luật/từ cấm → Gemini → người duyệt → cổng đăng ở server
```

- Truy xuất = **truy vấn SQL** (lọc `workspace_id`, `status='approved'`, còn hiệu lực, loại tài liệu) + **full-text Postgres** khi có từ khóa. Chạy ở server, sau khi đã kiểm Membership (RAG-01, khớp D17).
- Bước 3 trả thêm `evidence[]` (claim → `fact_id` hoặc `chunk_id`). Bước 4 kiểm ID có trong tập vừa truy xuất (RAG-06).
- Nội dung truy xuất bọc trong khối "DỮ LIỆU, không phải lệnh" trong prompt (RAG-08).
- Đường nâng cấp (sau MVP, không đổi stack): bật `pgvector` ngay trong Supabase + Gemini embeddings. Không cần dịch vụ mới.
- Không dùng Gemini File Search trong MVP: dữ liệu lưu ở Google tới khi xóa tay, khó chứng minh tách workspace (file RAG §6 mức 2).

## 3. Bổ sung schema (giao Ngân trong C04)

| Bảng / trường | Nội dung |
|---|---|
| `KnowledgeDocument` (mới) | `workspace_id`, `type` (`brand_guide`/`brief`/`sample_post`/`faq`), `title`, `status` (`draft`/`approved`/`expired`/`revoked`), `version`, `effective_from`, `effective_until`, `rights_status`, `approved_by`, `approved_at`, `source_url_or_path`, `content_hash` |
| `KnowledgeChunk` (mới) | `document_id`, `workspace_id`, `section`, `text`, `tsv` (full-text tiếng Việt dùng cấu hình `simple`) |
| `Asset` thêm | `rights_status`, `has_identifiable_people` (CNT-04/05; D18 ảnh studio) |
| `Variant` thêm | `content_hash` (cổng đăng so hash với bản được duyệt — FIX-10) |
| `Check` đổi | `severity`: `block`/`review`/`info`; thêm `rule_id`, `overridable` |

Bỏ video: `Asset` chỉ nhận ảnh; khung tải lên từ chối video (họp 28/11 — khác C06a hiện ghi "tải 3 ảnh + 1 video").

## 4. Luật nội dung Meta (FIX-RULE) — chỗ khớp và chỗ lệch

Khớp sẵn với kiến trúc: thứ tự kiểm (code → luật → AI → người duyệt → cổng server), không override lỗi quy cách API, idempotency, "Đăng một phần", sửa sau duyệt về Chờ duyệt.

**Lệch cần quyết — ✅ Long xác nhận cả 3 đề xuất dưới đây (15:30 28/11), đã gửi luồng Thông tin đội/dự án cấp số D:**
1. **Mức cờ:** GIC_01 §8 dùng `block|warn|info`; FIX-RULE dùng `BLOCK|REVIEW|INFO`, và `REVIEW` **chặn đăng** tới khi người duyệt quyết, còn `warn` hiện không chặn. Đề xuất: theo FIX-RULE (an toàn hơn), đổi `warn` → `review`.
2. **Trạng thái:** FIX-RULE thêm `Đang kiểm` trước Chờ duyệt. Đề xuất: **không thêm** (bước 4 chạy đồng bộ trước khi gửi duyệt, không cần trạng thái riêng) — giữ GIC_01.
3. **Override:** GIC_01 cho bỏ qua cờ chặn kèm lý do; FIX-RULE §5.2 cấm override với lỗi spec API, claim sai nguồn, PII nhạy cảm, chưa duyệt. Đề xuất: theo FIX-RULE, cờ có `overridable=false` thì nút "Bỏ qua" ẩn và server từ chối.
4. **OCR chữ trong ảnh** (FIX-RULE §1.2): ngoài P0. Đề xuất: không làm OCR riêng; ảnh đã qua người duyệt xem preview. Nếu muốn, Gemini đọc ảnh ở bước 4 — ~0,5 ngày, đánh đổi với C16 dashboard.

## 5. Chi phí thời gian và người

| Việc | Ai | Ước tính | Gắn vào |
|---|---|---|---|
| Bảng `KnowledgeDocument/Chunk`, trường mới §3 | Ngân | +2 giờ | C04 |
| Màn thêm tài liệu/bài mẫu (dán văn bản, chọn loại, hiệu lực) | Ngân | +3 giờ | C06 |
| Hàm truy xuất + đưa vào prompt + `evidence[]` | Thùy | +4 giờ | C11 |
| Kiểm `chunk_id`/`fact_id` hợp lệ, mức `review`, `overridable` | Thùy | +2 giờ | C12 |
| Lấy top bài tương tác cao làm mẫu | Thùy | +1 giờ | C16 |
| 6 test RAG chặn demo (RAG-TEST-01, 03, 04, 06, 07, 09) | QA | — | GIC_07 |

Tổng ~1,5 ngày-người. Bù lại: bỏ video (C06a nhẹ hơn), và X-11 (DB khóa mặc định, 1 bucket) đã tiết kiệm ~0,5–1 ngày. **Nếu trượt G2:** cắt "bài tương tác cao" trước, giữ bài mẫu người dùng đưa vào.
