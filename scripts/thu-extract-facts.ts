// Người giữ: Thùy (việc T1, GIAO_VIEC_THUY 1.6). Script chạy tay, KHÔNG nằm trong npm test.
// Gọi Gemini thật 2 lần (mức suy nghĩ mặc định và LOW) để so kết quả, thời gian, token (Q-AG-4).
//
// Chạy (từ thư mục repo):
//   npx tsx --conditions=react-server --env-file=.env.local scripts/thu-extract-facts.ts
//
// Không in khóa, không in biến môi trường. Mỗi lần chạy tốn 2 lần gọi Gemini (khóa trả phí: chạy ít).
import { ThinkingLevel } from "@google/genai";
import type { GeminiUsage } from "@/lib/pipeline/gemini";
import { extractFacts } from "@/lib/pipeline/extractFacts";

// Nguồn mẫu HƯ CẤU (không phải dữ liệu khách, không tên studio thật).
const SOURCE = `Thông báo từ Công ty Phần mềm Mây Xanh — đăng ngày 15/11/2026

Mây Xanh ra mắt tính năng "Lịch Đăng Thông Minh" cho gói Doanh nghiệp, áp dụng từ 01/12/2026.
Tính năng tự gợi ý khung giờ đăng bài dựa trên lịch sử tương tác 90 ngày gần nhất của từng trang.

Trong đợt thử nghiệm kín từ tháng 8 đến tháng 10/2026 với 120 cửa hàng thời trang tại TP.HCM,
nhóm dùng tính năng có lượt tiếp cận trung bình cao hơn 18% so với nhóm tự chọn giờ.
Kết quả chỉ áp dụng cho trang có ít nhất 2.000 người theo dõi; trang nhỏ hơn chưa đủ dữ liệu để đánh giá.

Gói Doanh nghiệp có giá 1.490.000 đồng mỗi tháng. Khách hàng đang dùng gói Cơ bản sẽ chưa có tính năng này
trong năm 2026. Tính năng hỗ trợ Facebook và Instagram; TikTok dự kiến bổ sung vào quý 2/2027.`;

async function runOnce(label: string, thinkingLevel?: ThinkingLevel) {
  let usage: GeminiUsage | undefined;
  console.log(`Đang gọi Gemini: ${label}…`);
  const started = performance.now();
  const result = await extractFacts(SOURCE, { thinkingLevel }, { cache: false, onUsage: (u) => (usage = u) });
  const ms = Math.round(performance.now() - started);

  console.log(`\n=== ${label} ===`);
  console.log(`Thời gian: ${ms} ms`);
  console.log(`Số dữ kiện: ${result.facts.length} · ID: ${result.facts.map((f) => f.id).join(", ")}`);
  console.log(
    `Cờ: ${result.flags.length ? result.flags.map((f) => `${f.fact_id} ${f.code}`).join("; ") : "không có"}`,
  );
  console.log(
    usage
      ? `Token: vào ${usage.promptTokens ?? "?"}, ra ${usage.outputTokens ?? "?"}, suy nghĩ ${usage.thoughtsTokens ?? 0}, tổng ${usage.totalTokens ?? "?"}`
      : "Token: chưa lấy được",
  );
  for (const f of result.facts) {
    console.log(`  ${f.id} [${f.type}] ${f.statement_vi}${f.qualifiers ? ` (điều kiện: ${f.qualifiers})` : ""}`);
  }
  return { label, ms, facts: result.facts.length, flags: result.flags.length, usage };
}

async function main() {
  const rows = [await runOnce("Mặc định (không truyền thinkingLevel)"), await runOnce("LOW", ThinkingLevel.LOW)];
  console.log("\n=== Bảng tóm tắt ===");
  console.log("| Mức | Dữ kiện | Cờ | Thời gian (ms) | Token vào | Token ra | Token suy nghĩ | Tổng |");
  console.log("|---|---|---|---|---|---|---|---|");
  for (const r of rows) {
    const u = r.usage;
    console.log(
      `| ${r.label} | ${r.facts} | ${r.flags} | ${r.ms} | ${u?.promptTokens ?? "?"} | ${u?.outputTokens ?? "?"} | ${u?.thoughtsTokens ?? 0} | ${u?.totalTokens ?? "?"} |`,
    );
  }
}

main().catch((err) => {
  // Chỉ in thông báo lỗi, không in biến môi trường.
  console.error("Lỗi:", err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
