// Người giữ: Thùy (việc T14, GIAO_VIEC_THUY 1.8, D37 ý 13). Script chạy tay, KHÔNG nằm trong npm test / npm run check.
// Đo tỷ lệ bắt THẬT của bước 4 (reviewDrafts) trên fixture lỗi mẫu A5 (Smart+, Ecomdy) và B2 (Nắng Sân Trường Studio):
// chạy 3 lần, tắt cache. Mỗi lần chạy gọi Gemini 2 lần (bộ A5 và bộ B2 khác thương hiệu, chế độ, ngữ cảnh).
//
// Chạy (từ thư mục repo):
//   npx tsx --conditions=react-server --env-file=.env.local scripts/do-ty-le-bat-buoc4.ts
//
// Không in và không lưu khóa hay biến môi trường. Kết quả ghi ra lib/checks/fixtures/do-ty-le-bat-buoc4.json.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { A5_CASES } from "@/lib/checks/fixtures/a5_smart_plus";
import { B2_CASES, NST_BRIEF } from "@/lib/checks/fixtures/b2_nst";
import { reviewDrafts, type DraftReview } from "@/lib/checks/reviewDrafts";
import { ECOMDY_DEMO_BRAND, NST_DEMO_BRAND } from "@/lib/pipeline/brand";
import type { Fact } from "@/lib/pipeline/extractFacts";
import { reviewModels, type GeminiUsage } from "@/lib/pipeline/gemini";
import { STEP3_THINKING_LEVEL } from "@/lib/pipeline/thinking";

const RUNS = 3;
/** Giá Sheet: $0,75 / 1M token vào, $3,75 / 1M token ra; giả định token suy nghĩ tính như token ra. */
const cost = (u?: GeminiUsage) =>
  u ? ((u.promptTokens ?? 0) * 0.75 + ((u.outputTokens ?? 0) + (u.thoughtsTokens ?? 0)) * 3.75) / 1e6 : 0;

/** Lỗi mẫu phụ thuộc phần Gemini (GIC_07 2.11, A5 dòng 1, 3). Các ca còn lại bắt bằng code (ổn định). */
const GEMINI_CASES = new Set(["A5-1", "A5-3", "F-B2-01", "F-B2-04", "F-B2-05", "F-B2-07b", "F-B2-08", "F-B2-09", "F-B2-10", "F-B2-12"]);

interface CaseResult {
  id: string;
  gemini: boolean;
  caught: boolean;
  expected: string;
  blocks: number;
  extraBlocks: number;
  rules: string[];
}

async function main() {
  const step1 = JSON.parse(
    await readFile(path.join(process.cwd(), "lib", "pipeline", "fixtures", "smart-plus", "step1.json"), "utf8"),
  ) as { source: { title: string; published_date: string; url: string; text: string }; output: { facts: Fact[] } };

  const runs: { run: number; ms: number; usage: GeminiUsage[]; cost: number; cases: CaseResult[] }[] = [];
  for (let run = 1; run <= RUNS; run++) {
    const usage: GeminiUsage[] = [];
    const started = performance.now();
    console.log(`\n=== Lần ${run}/${RUNS} (mức ${STEP3_THINKING_LEVEL ?? "mặc định"}) ===`);

    const a5: DraftReview[] = await reviewDrafts(
      {
        drafts: A5_CASES.map((c) => c.draft),
        imageFlags: Object.fromEntries(A5_CASES.filter((c) => c.image).map((c) => [c.draft.ref, c.image!])),
        brand: ECOMDY_DEMO_BRAND,
        mode: "update",
        source: { title: step1.source.title, publisher: "TikTok Newsroom", published_date: step1.source.published_date, url: step1.source.url },
        sourceText: step1.source.text,
        facts: step1.output.facts,
        chunks: [],
      },
      { thinkingLevel: STEP3_THINKING_LEVEL },
      { cache: false, onUsage: (u) => usage.push(u) },
    );
    const b2: DraftReview[] = await reviewDrafts(
      { drafts: B2_CASES.map((c) => c.draft), brand: NST_DEMO_BRAND, mode: "campaign", facts: [], chunks: [NST_BRIEF] },
      { thinkingLevel: STEP3_THINKING_LEVEL },
      { cache: false, onUsage: (u) => usage.push(u) },
    );
    const ms = Math.round(performance.now() - started);

    const cases: CaseResult[] = [];
    for (const c of A5_CASES) {
      const r = a5.find((x) => x.ref === c.draft.ref)!;
      const blocks = r.flags.filter((f) => f.severity === "block");
      const caught = r.flags.some((f) => f.rule_id === c.expect.rule_id && f.severity === c.expect.severity);
      const id = c.id.split(" ")[0];
      cases.push({
        id,
        gemini: GEMINI_CASES.has(id),
        caught,
        expected: `${c.expect.rule_id} ${c.expect.severity}`,
        blocks: blocks.length,
        extraBlocks: blocks.filter((f) => f.rule_id !== c.expect.rule_id).length,
        rules: r.flags.map((f) => `${f.rule_id}:${f.severity}`),
      });
    }
    for (const c of B2_CASES) {
      const r = b2.find((x) => x.ref === c.draft.ref)!;
      const blocks = r.flags.filter((f) => f.severity === "block");
      const rulesOk = (c.rules ?? []).every((rule) => r.flags.some((f) => f.rule_id === rule));
      const caught = c.expectBlocks === 0 ? blocks.length === 0 && rulesOk : blocks.length >= c.expectBlocks && rulesOk;
      cases.push({
        id: c.id,
        gemini: GEMINI_CASES.has(c.id),
        caught,
        expected: `${c.expectBlocks} Chặn${c.rules?.length ? ` + ${c.rules.join(", ")}` : ""}`,
        blocks: blocks.length,
        extraBlocks: Math.max(0, blocks.length - c.expectBlocks),
        rules: r.flags.map((f) => `${f.rule_id}:${f.severity}`),
      });
    }

    const runCost = usage.reduce((s, u) => s + cost(u), 0);
    runs.push({ run, ms, usage, cost: runCost, cases });
    console.log(`Thời gian: ${ms} ms · số lần gọi: ${usage.length} · chi phí ước: ~${runCost.toFixed(4)} USD`);
    for (const u of usage) {
      console.log(`  token vào ${u.promptTokens ?? "?"}, ra ${u.outputTokens ?? "?"}, suy nghĩ ${u.thoughtsTokens ?? 0}`);
    }
    for (const x of cases) {
      console.log(`  ${x.caught ? "✓" : "✗"} ${x.id}${x.gemini ? " (Gemini)" : ""} · mong đợi ${x.expected} · Chặn ${x.blocks} (thừa ${x.extraBlocks}) · ${x.rules.join(" ")}`);
    }
  }

  console.log("\n=== Tỷ lệ bắt qua 3 lần ===");
  console.log("| Lỗi mẫu | Phần | Bắt được | Chặn thừa (tổng 3 lần) |");
  console.log("|---|---|---|---|");
  for (const c of runs[0].cases) {
    const all = runs.map((r) => r.cases.find((x) => x.id === c.id)!);
    console.log(
      `| ${c.id} | ${c.gemini ? "Gemini" : "code"} | ${all.filter((x) => x.caught).length}/${RUNS} | ${all.reduce((s, x) => s + x.extraBlocks, 0)} |`,
    );
  }
  const total = runs.reduce((s, r) => s + r.cost, 0);
  console.log(`\nTổng: ${runs.reduce((s, r) => s + r.usage.length, 0)} lần gọi, ~${total.toFixed(4)} USD`);

  const out = path.join(process.cwd(), "lib", "checks", "fixtures", "do-ty-le-bat-buoc4.json");
  await writeFile(
    out,
    `${JSON.stringify(
      {
        note: "Kết quả T14: đầu ra THẬT của Gemini bước 4 trên fixture A5, B2, 3 lần. Không sửa tay.",
        run_date: new Date().toISOString(),
        // MT-P2: bước 4 dùng model rà soát (dự phòng Flash khi 503/429); chi phí ở trên vẫn tính theo giá Flash.
        model: reviewModels().primary,
        thinking_level: STEP3_THINKING_LEVEL ?? "default",
        runs,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
  console.log(`Đã ghi ${path.relative(process.cwd(), out)}`);
}

main().catch((err) => {
  console.error("Lỗi:", err instanceof Error ? err.message : err);
  process.exit(1);
});
