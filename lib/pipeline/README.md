# lib/pipeline

Người giữ: **Thùy**. Nội dung: 4 bước Gemini + schema JSON (C08, C10, C11).
Quy tắc: `.agent/rules/postpilot.md`.

- Gọi Gemini qua `callGeminiJson()` (`gemini.ts`): mỗi lần gọi tối đa 45 giây; 429/503 thử lại tới 4 lần gọi, 504 thử lại đúng 1 lần (D32); lỗi khác không thử lại.
- Mức suy nghĩ từng bước đặt ở `thinking.ts` (D31: bước 1, bước 2 là `LOW`).
