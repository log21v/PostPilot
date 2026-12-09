// Người giữ: Thùy. Script chạy tay, KHÔNG nằm trong npm test: thử 1 lần hàm Hydrogen tạo hồ sơ doanh nghiệp
// trên ví dụ ngành giáo dục (mentor nêu: người mua là phụ huynh). Không ghi DB, không in khóa.
//   npx tsx --conditions=react-server --env-file=.env.local scripts/thu-ho-so-dn.ts
import { BusinessInputSchema, generateBusinessProfile } from "@/lib/pipeline/businessProfile";
import type { GeminiUsage } from "@/lib/pipeline/gemini";

async function main() {
  const input = BusinessInputSchema.parse({
    brandName: "Trung tâm Ánh Dương",
    industry: "education",
    products: "Học thêm Toán, Văn, Anh và luyện thi vào lớp 10 cho học sinh THCS; lớp nhỏ 12 học sinh",
    region: "Đà Nẵng",
    goals: ["leads", "awareness"],
    voiceTraits: ["Tươi sáng", "Ấm áp", "Chuyên nghiệp"],
    selfName: "Ánh Dương",
    readerName: "quý phụ huynh",
    voiceNotes: "Gần gũi nhưng đáng tin, nói về sự tiến bộ của con.",
  });
  let usage: GeminiUsage | undefined;
  const t = performance.now();
  const res = await generateBusinessProfile(input, {}, { cache: false, onUsage: (u) => (usage = u) });
  console.log(JSON.stringify({ ms: Math.round(performance.now() - t), model: res.model, usedFallback: res.usedFallback, usage, profile: res.profile }, null, 2));
}

main().catch((err) => {
  console.error("Lỗi:", err instanceof Error ? err.message : err);
  process.exit(1);
});
