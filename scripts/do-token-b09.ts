// Người giữ: Thùy (B09, GIAO_VIEC_THUY 2.7). Script chạy tay, KHÔNG nằm trong npm test.
// Chạy bước 1 → 4 MỘT lần trên bài Smart+ thật (giống luồng màn hình: mức suy nghĩ, model từng bước như actions.ts)
// và in số token thật từng bước để Long tính chi phí B09. Bước 4 dùng model rà soát (Hydrogen, D47).
//
// Chạy (từ thư mục repo):
//   npx tsx --conditions=react-server --env-file=.env.local scripts/do-token-b09.ts
//
// Tốn 4 lần gọi Gemini (bước 1, 2, 3, 4). Không in và không lưu khóa hay biến môi trường, không ghi DB.
import { reviewDraftsDetailed } from "@/lib/checks/reviewDrafts";
import { DEMO_KNOWLEDGE } from "@/lib/knowledge/demoChunks";
import { retrieveKnowledge } from "@/lib/knowledge/retrieve";
import { assessSegments } from "@/lib/pipeline/assessSegments";
import { ECOMDY_DEMO_BRAND } from "@/lib/pipeline/brand";
import { extractFacts } from "@/lib/pipeline/extractFacts";
import { generateVariants } from "@/lib/pipeline/generateVariants";
import { createTimeBudget, reviewModels, type GeminiUsage } from "@/lib/pipeline/gemini";
import { DEMO_SEGMENTS } from "@/lib/pipeline/segments";
import {
  STEP1_THINKING_LEVEL,
  STEP2_THINKING_LEVEL,
  STEP3_THINKING_LEVEL,
} from "@/lib/pipeline/thinking";
import { buildVariantMatrix, slotRef } from "@/lib/pipeline/variantMatrix";
import { fetchSource } from "@/lib/sources/fetchSource";

const SMART_PLUS_URL = "https://newsroom.tiktok.com/tiktok-is-building-for-the-future-with-smart-plus?lang=en";

/** Giá USD mỗi 1M token (vào, ra). Token suy nghĩ tính như token ra. */
const PRICE: Record<string, { in: number; out: number }> = {
  "gemini-3.8-flash": { in: 0.75, out: 3.75 },
  "gemini-4-hydrogen": { in: 1.5, out: 7.5 },
};

interface Row {
  step: string;
  model: string;
  ms: number;
  usage?: GeminiUsage;
  note: string;
}

function cost(r: Row): number | undefined {
  const p = PRICE[r.model];
  if (!p || !r.usage) return undefined;
  const out = (r.usage.outputTokens ?? 0) + (r.usage.thoughtsTokens ?? 0);
  return ((r.usage.promptTokens ?? 0) * p.in + out * p.out) / 1e6;
}

async function timed<T>(fn: (onUsage: (u: GeminiUsage) => void) => Promise<T>): Promise<{ value: T; ms: number; usage?: GeminiUsage }> {
  let usage: GeminiUsage | undefined;
  const t = performance.now();
  const value = await fn((u) => (usage = u));
  return { value, ms: Math.round(performance.now() - t), usage };
}

async function main() {
  const flash = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  const rows: Row[] = [];

  console.log("Đang tải bài Smart+…");
  const fetched = await fetchSource(SMART_PLUS_URL);
  if (!fetched.ok) throw new Error(fetched.error);
  const src = fetched.source;
  console.log(`Nguồn: ${src.text.length} ký tự`);

  const s1 = await timed((onUsage) =>
    extractFacts(
      src.text,
      { sourceUrl: src.url, thinkingLevel: STEP1_THINKING_LEVEL, footnotes: src.footnotes },
      { cache: false, onUsage, budget: createTimeBudget() },
    ),
  );
  const facts = s1.value.facts;
  rows.push({ step: "Bước 1 (trích dữ kiện)", model: flash, ms: s1.ms, usage: s1.usage, note: `${facts.length} dữ kiện` });

  const s2 = await timed((onUsage) =>
    assessSegments(
      facts,
      DEMO_SEGMENTS,
      { thinkingLevel: STEP2_THINKING_LEVEL, source: { title: src.title, url: src.url } },
      { cache: false, onUsage, budget: createTimeBudget() },
    ),
  );
  const segments = s2.value.segments;
  rows.push({ step: "Bước 2 (chấm nhóm khách)", model: flash, ms: s2.ms, usage: s2.usage, note: `${segments.length} nhóm` });

  const knowledge = retrieveKnowledge(DEMO_KNOWLEDGE, {
    workspaceId: ECOMDY_DEMO_BRAND.workspace_id,
    query: src.title,
    today: new Date().toISOString().slice(0, 10),
  });
  const source = { title: src.title, publisher: src.publisher, published_date: src.published_date, url: src.url };
  const matrix = buildVariantMatrix(segments, ["facebook", "instagram"]);
  const s3 = await timed((onUsage) =>
    generateVariants(
      { mode: "update", brand: ECOMDY_DEMO_BRAND, source, sourceText: src.text, facts, segments, matrix, knowledge },
      { thinkingLevel: STEP3_THINKING_LEVEL },
      { cache: false, onUsage, budget: createTimeBudget() },
    ),
  );
  const variants = s3.value.variants;
  rows.push({ step: "Bước 3 (viết bài)", model: flash, ms: s3.ms, usage: s3.usage, note: `${variants.length} bản nháp` });

  const s4 = await timed((onUsage) =>
    reviewDraftsDetailed(
      {
        drafts: variants.map((v) => ({
          ref: slotRef(v),
          channel: v.channel,
          segment_id: v.segment_id,
          subject: v.subject,
          text: v.text,
          hashtags: v.hashtags,
        })),
        brand: ECOMDY_DEMO_BRAND,
        mode: "update",
        source,
        sourceText: src.text,
        facts,
        chunks: knowledge.chunks,
        variantFlags: s3.value.flags,
      },
      { thinkingLevel: STEP3_THINKING_LEVEL },
      { cache: false, onUsage, budget: createTimeBudget() },
    ),
  );
  const flagCount = s4.value.reviews.reduce((n, r) => n + r.flags.length, 0);
  rows.push({
    step: "Bước 4 (kiểm bài)",
    model: s4.value.model ?? reviewModels().primary,
    ms: s4.ms,
    usage: s4.usage,
    note: `${flagCount} cờ${s4.value.usedFallback ? ", DỰ PHÒNG" : ""}`,
  });

  console.log("\n| Bước | Model | Thời gian | Vào | Ra | Suy nghĩ | Tổng | Chi phí ước (USD) | Ghi chú |");
  console.log("|---|---|---|---|---|---|---|---|---|");
  let total = 0;
  for (const r of rows) {
    const c = cost(r);
    total += c ?? 0;
    const u = r.usage;
    console.log(
      `| ${r.step} | ${r.model} | ${(r.ms / 1000).toFixed(1)} s | ${u?.promptTokens ?? "?"} | ${u?.outputTokens ?? "?"} | ${u?.thoughtsTokens ?? 0} | ${u?.totalTokens ?? "?"} | ${c?.toFixed(4) ?? "?"} | ${r.note} |`,
    );
  }
  console.log(`\nTổng chi phí ước 1 lượt bước 1–4: ~${total.toFixed(4)} USD`);
}

main().catch((err) => {
  console.error("Lỗi:", err instanceof Error ? err.message : err);
  process.exit(1);
});
