// Người giữ: Thùy (C19/B10, giấy 2.17 việc 5). Script chạy tay, KHÔNG nằm trong npm test.
// Đo M1 trên bộ nhỏ B04 (3 thông báo × 5 tệp = 15 ô): chạy bước 1 → 2 MỘT lần mỗi thông báo,
// so với TỪNG bản chấm độc lập (B06 Long, B06 Thùy; không làm bảng thống nhất, Long chốt 01/12 19:15).
// Báo theo B04 mục 2 + GIC_07 TC-MEAS-03: tỷ lệ đúng 15 ô và 10 ô (bỏ Smart+), số tệp bị sót,
// số ô công cụ nói Chưa rõ, recall theo tệp, độ đồng thuận 2 người chấm (trùng thô + Cohen's kappa).
//
// Chạy (từ thư mục repo):
//   npx tsx --conditions=react-server --env-file=.env.local scripts/do-m1.ts
//
// Tốn 6 lần gọi Gemini (bước 1 và 2 cho mỗi thông báo). Không in khóa, không ghi DB.
import { assessSegments, type SegmentStatus } from "@/lib/pipeline/assessSegments";
import { extractFacts } from "@/lib/pipeline/extractFacts";
import { createTimeBudget, type GeminiUsage } from "@/lib/pipeline/gemini";
import { DEMO_SEGMENTS } from "@/lib/pipeline/segments";
import { STEP1_THINKING_LEVEL, STEP2_THINKING_LEVEL } from "@/lib/pipeline/thinking";
import { fetchSource } from "@/lib/sources/fetchSource";

const SEG_IDS = ["S1", "S2", "S3", "S4", "S5"] as const;

const ANNOUNCEMENTS = [
  { id: 1, name: "Smart+", url: "https://newsroom.tiktok.com/tiktok-is-building-for-the-future-with-smart-plus?lang=en" },
  { id: 2, name: "GMV Max UK", url: "https://newsroom.tiktok.com/en-gb/gmvmax" },
  { id: 3, name: "TikTok Ad Network (US)", url: "https://ads.tiktok.com/business/en-US/blog/tiktok-ad-network" },
] as const;

/** Chép nguyên văn bảng chấm (không sửa). Long: nhánh cham/b06-long 3ecf14b (01/12 02:43). Thùy: docs/noi-dung/B06_CHAM_THUY.md. */
const KEYS: Record<"Long" | "Thùy", SegmentStatus[][]> = {
  Long: [
    ["applies", "applies", "applies", "applies", "applies"],
    ["unclear", "conditional", "unclear", "unclear", "unclear"],
    ["unclear", "not_applicable", "conditional", "unclear", "unclear"],
  ],
  Thùy: [
    ["applies", "other_product", "applies", "applies", "unclear"],
    ["not_applicable", "conditional", "not_applicable", "not_applicable", "unclear"],
    ["unclear", "unclear", "conditional", "unclear", "unclear"],
  ],
};

const VI: Record<SegmentStatus, string> = {
  applies: "Áp dụng",
  conditional: "Có điều kiện",
  not_applicable: "Không áp dụng",
  other_product: "Áp dụng sản phẩm khác",
  unclear: "Chưa rõ",
};

const PRICE_FLASH = { in: 0.75, out: 3.75 };

function cost(u?: GeminiUsage): number {
  if (!u) return 0;
  return ((u.promptTokens ?? 0) * PRICE_FLASH.in + ((u.outputTokens ?? 0) + (u.thoughtsTokens ?? 0)) * PRICE_FLASH.out) / 1e6;
}

const positive = (s: SegmentStatus) => s === "applies" || s === "conditional";

function score(tool: SegmentStatus[][], key: SegmentStatus[][], rows: number[]) {
  let correct = 0;
  let total = 0;
  let missed = 0;
  let unclear = 0;
  const recall: Record<string, { hit: number; n: number }> = {};
  for (const r of rows) {
    SEG_IDS.forEach((seg, c) => {
      const t = tool[r][c];
      const k = key[r][c];
      total++;
      if (t === k) correct++;
      if (positive(k) && t === "not_applicable") missed++;
      if (t === "unclear") unclear++;
      recall[seg] ??= { hit: 0, n: 0 };
      if (positive(k)) {
        recall[seg].n++;
        if (positive(t)) recall[seg].hit++;
      }
    });
  }
  return { correct, total, missed, unclear, recall };
}

function kappa(a: SegmentStatus[][], b: SegmentStatus[][]) {
  const pairs = a.flatMap((row, r) => row.map((x, c) => [x, b[r][c]] as const));
  const n = pairs.length;
  const po = pairs.filter(([x, y]) => x === y).length / n;
  const cats = ["applies", "conditional", "not_applicable", "other_product", "unclear"] as const;
  const pe = cats.reduce((s, cat) => {
    const pa = pairs.filter(([x]) => x === cat).length / n;
    const pb = pairs.filter(([, y]) => y === cat).length / n;
    return s + pa * pb;
  }, 0);
  return { agree: pairs.filter(([x, y]) => x === y).length, n, po, kappa: pe === 1 ? 1 : (po - pe) / (1 - pe) };
}

async function main() {
  const tool: SegmentStatus[][] = [];
  let calls = 0;
  let usd = 0;
  const log: string[] = [];

  for (const a of ANNOUNCEMENTS) {
    console.log(`\n[${a.id}] Đang tải ${a.name}…`);
    const fetched = await fetchSource(a.url);
    if (!fetched.ok) throw new Error(`Không tải được thông báo ${a.id}: ${fetched.error}`);
    const src = fetched.source;
    let u1: GeminiUsage | undefined;
    let u2: GeminiUsage | undefined;
    const t1 = performance.now();
    const s1 = await extractFacts(
      src.text,
      { sourceUrl: src.url, thinkingLevel: STEP1_THINKING_LEVEL, footnotes: src.footnotes },
      { cache: false, onUsage: (u) => (u1 = u), budget: createTimeBudget() },
    );
    const t2 = performance.now();
    const s2 = await assessSegments(
      s1.facts,
      DEMO_SEGMENTS,
      { thinkingLevel: STEP2_THINKING_LEVEL, source: { title: src.title, url: src.url, inputMode: "source_text" } },
      { cache: false, onUsage: (u) => (u2 = u), budget: createTimeBudget() },
    );
    const t3 = performance.now();
    calls += 2;
    usd += cost(u1) + cost(u2);
    const byId = new Map(s2.segments.map((s) => [s.segment_id, s]));
    tool.push(SEG_IDS.map((id) => byId.get(id)?.status ?? "unclear"));
    log.push(
      `- [${a.id}] ${a.name}: ${src.text.length} ký tự, ${s1.facts.length} dữ kiện; bước 1 ${((t2 - t1) / 1000).toFixed(1)} s, bước 2 ${((t3 - t2) / 1000).toFixed(1)} s.`,
    );
    for (const id of SEG_IDS) {
      const s = byId.get(id);
      log.push(`  - ${a.id}-${id}: ${s ? VI[s.status] : "(thiếu, tính Chưa rõ)"} — ${s?.reason.replace(/\s+/g, " ").slice(0, 160) ?? ""}`);
    }
  }

  console.log("\n## Kết quả công cụ (1 lần chạy)\n");
  console.log("| # | Thông báo | S1 | S2 | S3 | S4 | S5 |\n|---|---|---|---|---|---|---|");
  ANNOUNCEMENTS.forEach((a, r) => console.log(`| ${a.id} | ${a.name} | ${tool[r].map((s) => VI[s]).join(" | ")} |`));
  console.log("\n" + log.join("\n"));

  console.log("\n## M1 theo từng bản chấm\n");
  console.log("| Bản chấm | Đúng 15 ô | Đúng 10 ô (bỏ Smart+) | Tệp bị sót (15 ô) | Công cụ nói Chưa rõ (15 ô) | Recall S1–S5 (15 ô) |");
  console.log("|---|---|---|---|---|---|");
  for (const [who, key] of Object.entries(KEYS)) {
    const all = score(tool, key, [0, 1, 2]);
    const ten = score(tool, key, [1, 2]);
    const rec = SEG_IDS.map((s) => {
      const x = all.recall[s];
      return x.n === 0 ? `${s} không đủ mẫu` : `${s} ${x.hit}/${x.n}`;
    }).join("; ");
    console.log(
      `| ${who} | ${all.correct}/15 (${Math.round((all.correct / 15) * 100)}%) | ${ten.correct}/10 (${Math.round((ten.correct / 10) * 100)}%) | ${all.missed} | ${all.unclear} | ${rec} |`,
    );
  }

  const k = kappa(KEYS.Long, KEYS.Thùy);
  console.log(
    `\nĐồng thuận 2 người chấm (trước khi so công cụ, không thống nhất): trùng ${k.agree}/${k.n} ô (${Math.round(k.po * 100)}%), Cohen's kappa ${k.kappa.toFixed(2)}.`,
  );
  console.log(`\nGọi Gemini: ${calls} lần (Flash), chi phí ước ~${usd.toFixed(4)} USD (giá hiện tại $0,75 / $3,75 mỗi 1M token).`);
  console.log(
    "\nCâu bắt buộc (TC-MEAS-03 d): Đo trên 3 thông báo công khai × 5 tệp = 15 ô; đáp án do 2 thành viên đội gán, không phải nhân viên Ecomdy; cỡ mẫu nhỏ, chỉ mang tính chỉ báo.",
  );
}

main().catch((err) => {
  console.error("Lỗi:", err instanceof Error ? err.message : err);
  process.exit(1);
});
