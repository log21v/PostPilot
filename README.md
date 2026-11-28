# PostPilot

Công cụ điều phối nội dung đa kênh (chuyển thể, duyệt, lên lịch, đăng Facebook Page + Instagram) của đội Busi Buggers, Greenwich Industry Challenge 2026, đề 3 của Ecomdy.

## Chạy trên máy

Yêu cầu Node.js 20.9 trở lên.

```bash
npm install
copy .env.example .env.local   # Windows; macOS/Linux: cp .env.example .env.local
# điền giá trị vào .env.local (không commit file này)
npm run dev                    # http://localhost:3000
```

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm run dev` | chạy bản phát triển |
| `npm run check` | typecheck + lint + test |
| `npm run build` | build bản production |

## Tài liệu

- `docs/` bản sao GIC_01 (quyết định, phạm vi, kỹ thuật), GIC_02 (kịch bản, tiêu chí xong), GIC_03, GIC_04 (bảng việc), GIC_05 (cách giao việc cho Antigravity), `kien-truc/` (K0 kiến trúc D17, K1 RAG), `thiet-ke/` (GIC_11, tokens.css), `qa-qc/GIC_07`, RAG_GIAI_THICH_VA_RULES, FIX_RULE_META_CONTENT. Bản gốc nằm ở thư mục cha `D:\Greenwich Industry Challenge`; khi bản gốc đổi thì chép lại.
- `.agent/rules/postpilot.md` quy tắc cho agent Antigravity.
