// Người giữ: Thùy (việc T9, GIAO_VIEC_THUY 1.7). Script chạy tay, KHÔNG nằm trong npm test.
// Chạy bước 1 (và bước 2 nếu có cờ --buoc2) trên bài Smart+ thật, lưu fixture cố định cho test sau.
//
// Chạy (từ thư mục repo):
//   npx tsx --conditions=react-server --env-file=.env.local scripts/chay-smart-plus.ts
//       → tải bài, gọi bước 1 đúng 1 lần ở STEP1_THINKING_LEVEL, ghi step1.json
//   npx tsx --conditions=react-server --env-file=.env.local scripts/chay-smart-plus.ts --mac-dinh
//       → như trên nhưng ở mức mặc định (chỉ dùng khi LOW làm mất điều kiện, D31), ghi step1-mac-dinh.json
//   npx tsx --conditions=react-server --env-file=.env.local scripts/chay-smart-plus.ts --buoc2
//       → đọc step1.json, gọi bước 2 đúng 1 lần ở STEP2_THINKING_LEVEL, ghi step2.json
//
// Mỗi lần chạy tốn 1 lần gọi Gemini (khóa trả phí: chạy ít). Không in và không lưu khóa hay biến môi trường.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ThinkingLevel } from "@google/genai";
import { assessSegments } from "@/lib/pipeline/assessSegments";
import { extractFacts, type Fact } from "@/lib/pipeline/extractFacts";
import type { GeminiUsage } from "@/lib/pipeline/gemini";
import { DEMO_SEGMENTS } from "@/lib/pipeline/segments";
import { STEP1_THINKING_LEVEL, STEP2_THINKING_LEVEL } from "@/lib/pipeline/thinking";
import { fetchSource } from "@/lib/sources/fetchSource";

/** Nguồn kịch bản A (GIC_02 mục 5): TikTok Newsroom, công bố 07/10/2024. */
const SMART_PLUS_URL = "https://newsroom.tiktok.com/tiktok-is-building-for-the-future-with-smart-plus?lang=en";
const FIXTURE_DIR = path.join(process.cwd(), "lib", "pipeline", "fixtures", "smart-plus");

function printUsage(usage: GeminiUsage | undefined) {
  console.log(
    usage
      ? `Token: vào ${usage.promptTokens ?? "?"}, ra ${usage.outputTokens ?? "?"}, suy nghĩ ${usage.thoughtsTokens ?? 0}, tổng ${usage.totalTokens ?? "?"}`
      : "Token: chưa lấy được",
  );
}

async function step1(useDefault: boolean) {
  const level: ThinkingLevel | undefined = useDefault ? undefined : STEP1_THINKING_LEVEL;
  console.log("Đang tải bài Smart+…");
  const fetched = await fetchSource(SMART_PLUS_URL);
  if (!fetched.ok) throw new Error(fetched.error);
  const src = fetched.source;
  console.log(`Nguồn: ${src.title} · ${src.publisher} · ${src.published_date} · ${src.text.length} ký tự`);
  console.log(`Chú thích ghép được: ${src.footnotes.map((f) => `(${f.marker}) → ${f.note}`).join(" | ") || "không có"}`);

  let usage: GeminiUsage | undefined;
  console.log(`Đang gọi Gemini bước 1 (mức ${level ?? "mặc định"})…`);
  const started = performance.now();
  const result = await extractFacts(src.text, { sourceUrl: src.url, thinkingLevel: level, footnotes: src.footnotes }, { cache: false, onUsage: (u) => (usage = u) });
  const ms = Math.round(performance.now() - started);

  console.log(`\nThời gian: ${ms} ms`);
  printUsage(usage);
  console.log(`Số dữ kiện: ${result.facts.length} · Cờ: ${result.flags.length ? result.flags.map((f) => `${f.fact_id} ${f.code}`).join("; ") : "không có"}`);
  for (const f of result.facts) {
    console.log(`\n${f.id} [${f.type}] ${f.statement_vi}\n  trích: ${f.quote}\n  điều kiện: ${f.qualifiers || "(rỗng)"}`);
  }

  const fixture = {
    note: "Fixture T9: đầu ra THẬT của Gemini bước 1 trên bài Smart+ (GIC_02 mục 5). Không sửa tay.",
    run_date: new Date().toISOString(),
    model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
    thinking_level: level ?? "default",
    duration_ms: ms,
    usage: usage ?? null,
    source: {
      url: src.url,
      title: src.title,
      publisher: src.publisher,
      published_date: src.published_date,
      /** Văn bản nguồn đã làm sạch (đầu vào bước 1). */
      text: src.text,
      /** Mối nối chú thích ↔ nguồn số liệu gửi kèm bước 1. */
      footnotes: src.footnotes,
    },
    output: { source: result.source, facts: result.facts },
    flags: result.flags,
  };
  await mkdir(FIXTURE_DIR, { recursive: true });
  const file = path.join(FIXTURE_DIR, useDefault ? "step1-mac-dinh.json" : "step1.json");
  await writeFile(file, JSON.stringify(fixture, null, 2) + "\n", "utf8");
  console.log(`\nĐã ghi ${path.relative(process.cwd(), file)}`);
}

async function step2() {
  const step1File = path.join(FIXTURE_DIR, "step1.json");
  const fixture1 = JSON.parse(await readFile(step1File, "utf8")) as {
    source: { title: string; url: string };
    output: { facts: Fact[] };
  };
  const facts = fixture1.output.facts;

  let usage: GeminiUsage | undefined;
  console.log(`Đang gọi Gemini bước 2 (mức ${STEP2_THINKING_LEVEL ?? "mặc định"}) trên ${facts.length} dữ kiện…`);
  const started = performance.now();
  const result = await assessSegments(facts, DEMO_SEGMENTS, { thinkingLevel: STEP2_THINKING_LEVEL, source: { title: fixture1.source.title, url: fixture1.source.url } },
    { cache: false, onUsage: (u) => (usage = u) });
  const ms = Math.round(performance.now() - started);

  console.log(`\nThời gian: ${ms} ms`);
  printUsage(usage);
  console.log(`Cờ: ${result.flags.length ? result.flags.map((f) => `${f.segment_id} ${f.code}`).join("; ") : "không có"}`);
  for (const s of result.segments) {
    console.log(`\n${s.segment_id} ${s.status} · căn cứ ${s.fact_ids.join(", ") || "—"}\n  lý do: ${s.reason}`);
    if (s.conditions.length) console.log(`  điều kiện: ${s.conditions.join("; ")}`);
    if (s.open_questions.length) console.log(`  câu hỏi mở: ${s.open_questions.join(" ")}`);
  }

  const fixture = {
    note: "Fixture T9: đầu ra THẬT của Gemini bước 2 trên dữ kiện step1.json. Không sửa tay.",
    run_date: new Date().toISOString(),
    model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
    thinking_level: STEP2_THINKING_LEVEL ?? "default",
    duration_ms: ms,
    usage: usage ?? null,
    segments_input: DEMO_SEGMENTS,
    output: { segments: result.segments },
    flags: result.flags,
  };
  const file = path.join(FIXTURE_DIR, "step2.json");
  await writeFile(file, JSON.stringify(fixture, null, 2) + "\n", "utf8");
  console.log(`\nĐã ghi ${path.relative(process.cwd(), file)}`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--buoc2")) await step2();
  else await step1(args.includes("--mac-dinh"));
}

main().catch((err) => {
  console.error("Lỗi:", err instanceof Error ? err.message : err);
  process.exit(1);
});
