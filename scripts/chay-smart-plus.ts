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
//   npx tsx --conditions=react-server --env-file=.env.local scripts/chay-smart-plus.ts --buoc3
//       → (T12) bước 3 Smart+ chế độ Cập nhật trên step1.json + bảng tệp đã xác nhận (A3), ghi step3.json
//   npx tsx --conditions=react-server --env-file=.env.local scripts/chay-smart-plus.ts --buoc3-nst
//       → (T12) bước 3 Nắng Sân Trường Studio chế độ Chiến dịch (brief B1), ghi fixtures/nst/step3.json
//
// Mỗi lần chạy tốn 1 lần gọi Gemini (khóa trả phí: chạy ít). Không in và không lưu khóa hay biến môi trường.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ThinkingLevel } from "@google/genai";
import { DEMO_KNOWLEDGE } from "@/lib/knowledge/demoChunks";
import { retrieveKnowledge } from "@/lib/knowledge/retrieve";
import { assessSegments, type SegmentAssessment } from "@/lib/pipeline/assessSegments";
import { ECOMDY_DEMO_BRAND, NST_DEMO_BRAND } from "@/lib/pipeline/brand";
import { generateVariants, type GenerateVariantsInput } from "@/lib/pipeline/generateVariants";
import { buildVariantMatrix } from "@/lib/pipeline/variantMatrix";
import { extractFacts, type Fact } from "@/lib/pipeline/extractFacts";
import type { GeminiUsage } from "@/lib/pipeline/gemini";
import { DEMO_SEGMENTS } from "@/lib/pipeline/segments";
import { STEP1_THINKING_LEVEL, STEP2_THINKING_LEVEL, STEP3_THINKING_LEVEL } from "@/lib/pipeline/thinking";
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

/** Góp ý chuyên môn của Huy (GIC_02 A3): quyết định quy trình, không phải dữ kiện sản phẩm. */
const EXPERT_NOTE =
  "Đội Support sẽ kiểm tra tài khoản của từng khách trước khi hướng dẫn bật. Trong tin nhắn chỉ mời khách liên hệ, không nêu thị trường áp dụng.";

async function runStep3(label: string, input: GenerateVariantsInput, outFile: string) {
  let usage: GeminiUsage | undefined;
  console.log(`Đang gọi Gemini bước 3 (${label}, mức ${STEP3_THINKING_LEVEL ?? "mặc định"}), ${input.matrix.slots.length} bản…`);
  const started = performance.now();
  const result = await generateVariants(input, { thinkingLevel: STEP3_THINKING_LEVEL }, { cache: false, onUsage: (u) => (usage = u) });
  const ms = Math.round(performance.now() - started);

  console.log(`\nThời gian: ${ms} ms`);
  printUsage(usage);
  console.log(`Cờ: ${result.flags.length ? result.flags.map((f) => `${f.variant_ref} ${f.code}`).join("; ") : "không có"}`);
  for (const v of result.variants) {
    console.log(`\n=== ${v.channel}:${v.segment_id ?? "public"} · dữ kiện ${v.fact_ids_used.join(", ") || "—"} · evidence ${v.evidence.length}`);
    if (v.subject) console.log(`Tiêu đề: ${v.subject}`);
    console.log(v.text);
    if (v.hashtags.length) console.log(v.hashtags.join(" "));
  }

  const fixture = {
    note: `Fixture T12: đầu ra THẬT của Gemini bước 3 (${label}). Không sửa tay.`,
    run_date: new Date().toISOString(),
    model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
    thinking_level: STEP3_THINKING_LEVEL ?? "default",
    duration_ms: ms,
    usage: usage ?? null,
    mode: input.mode,
    slots: input.matrix.slots,
    knowledge_chunk_ids: input.knowledge.selected_chunk_ids,
    output: { variants: result.variants },
    flags: result.flags,
  };
  await mkdir(path.dirname(outFile), { recursive: true });
  await writeFile(outFile, `${JSON.stringify(fixture, null, 2)}\n`, "utf8");
  console.log(`\nĐã ghi ${path.relative(process.cwd(), outFile)}`);
}

async function step3SmartPlus() {
  const f1 = JSON.parse(await readFile(path.join(FIXTURE_DIR, "step1.json"), "utf8")) as {
    source: { title: string; publisher: string; published_date: string; url: string; text: string };
    output: { facts: Fact[] };
  };
  const f2 = JSON.parse(await readFile(path.join(FIXTURE_DIR, "step2.json"), "utf8")) as {
    output: { segments: SegmentAssessment[] };
  };
  // Bảng tệp người dùng đã xác nhận (A3): Mai giữ S1–S4, để S5 "Chưa rõ" (Gemini T11 ra conditional, xem báo cáo).
  const segments = f2.output.segments.map((s) =>
    s.segment_id === "S5" ? { ...s, status: "unclear" as const, conditions: [] } : s,
  );
  const knowledge = retrieveKnowledge(DEMO_KNOWLEDGE, {
    workspaceId: ECOMDY_DEMO_BRAND.workspace_id,
    query: `${f1.source.title} Smart+ GMV Max TikTok`,
    today: new Date().toISOString().slice(0, 10),
  });
  await runStep3(
    "Smart+ chế độ Cập nhật",
    {
      mode: "update",
      brand: ECOMDY_DEMO_BRAND,
      source: { title: f1.source.title, publisher: "TikTok Newsroom", published_date: f1.source.published_date, url: f1.source.url },
      sourceText: f1.source.text,
      facts: f1.output.facts,
      segments,
      expertNote: EXPERT_NOTE,
      matrix: buildVariantMatrix(segments, ["facebook", "instagram"]),
      knowledge,
    },
    path.join(FIXTURE_DIR, "step3.json"),
  );
}

async function step3Nst() {
  const knowledge = retrieveKnowledge(DEMO_KNOWLEDGE, {
    workspaceId: NST_DEMO_BRAND.workspace_id,
    query: "Mở lịch chụp kỷ yếu mùa 2027 ưu đãi đặt cọc giảm video highlight",
    today: new Date().toISOString().slice(0, 10),
  });
  await runStep3(
    "Nắng Sân Trường Studio chế độ Chiến dịch",
    {
      mode: "campaign",
      brand: NST_DEMO_BRAND,
      facts: [],
      segments: [],
      matrix: buildVariantMatrix([], ["facebook", "instagram"]),
      knowledge,
    },
    path.join(process.cwd(), "lib", "pipeline", "fixtures", "nst", "step3.json"),
  );
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--buoc3")) await step3SmartPlus();
  else if (args.includes("--buoc3-nst")) await step3Nst();
  else if (args.includes("--buoc2")) await step2();
  else await step1(args.includes("--mac-dinh"));
}

main().catch((err) => {
  console.error("Lỗi:", err instanceof Error ? err.message : err);
  process.exit(1);
});
