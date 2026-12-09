# lib/knowledge

Người giữ: **Thùy**. Nội dung: truy xuất kho tri thức, RAG mức 0 (C11).
Quy tắc: `.agent/rules/postpilot.md`.

- `retrieve.ts`: `retrieveKnowledge()` lọc đúng workspace, tài liệu `approved`, còn hiệu lực; tối đa 5 đoạn; bài mẫu xếp theo điểm tương tác (D23), chỉ làm mẫu giọng văn (RAG-04). Nhận danh sách đoạn trong bộ nhớ.
- `fromDb.ts`: `loadKnowledge()` đọc đoạn từ DB (lọc workspace của Membership) rồi gọi `retrieveKnowledge()`; kho rỗng/đọc lỗi thì dùng `demoChunks.ts` (đánh dấu dữ liệu mẫu).
