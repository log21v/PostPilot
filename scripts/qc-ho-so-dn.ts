// Người giữ: Thùy (QC Hồ sơ DN, Long 07/12/2026). Script chạy tay, KHÔNG nằm trong npm test.
// Chạy QC cho 3 doanh nghiệp GIẢ ĐỊNH (tên hư cấu, D18): nhập thông tin → AI (Hydrogen) lập hồ sơ → rút ý chính từ
// yêu cầu → viết bài FB, IG, TikTok, email → kiểm bằng code + bảng kiểm bám hồ sơ. Mỗi doanh nghiệp viết 2 lần:
// A = có văn phong 14 ngành (bộ dữ liệu Long gửi), B = không có, để so sánh. Không ghi DB, không in khóa.
//
// Chạy (từ thư mục repo):
//   npx tsx --conditions=react-server --env-file=.env.local scripts/qc-ho-so-dn.ts [đường-dẫn-file-kết-quả.md]
// Lưu hồ sơ vào thương hiệu thử (giống màn Cài đặt: lưu thông tin → AI lập hồ sơ → xác nhận, đứng tên qc-duyet):
//   QC_LUU=1 [QC_ONLY=thu-qc-2] npx tsx --conditions=react-server --env-file=.env.local scripts/qc-ho-so-dn.ts
// (ghi DB: chỉ dùng cho thương hiệu thử thu-qc-*).
import { writeFileSync } from "node:fs";
import { confirmBusinessProfile, generateAndSaveBusinessProfile, saveBusinessInput } from "@/lib/pipeline/businessProfileServer";
import { createAdminClient } from "@/lib/supabase/server";
import { codeChecks } from "@/lib/checks/draftChecks";
import { brandAllowedNumberTexts } from "@/lib/checks/reviewDrafts";
import type { CheckFlag } from "@/lib/checks/types";
import { retrieveKnowledge } from "@/lib/knowledge/retrieve";
import {
  BusinessInputSchema,
  generateBusinessProfile,
  normalizeAiProfile,
  profileToBrandDraft,
  profileToSegments,
  type BusinessInput,
} from "@/lib/pipeline/businessProfile";
import type { BrandProfileDraft } from "@/lib/pipeline/brand";
import { extractFacts } from "@/lib/pipeline/extractFacts";
import type { GeminiUsage } from "@/lib/pipeline/gemini";
import { generateVariants, type VariantDraft } from "@/lib/pipeline/generateVariants";
import { funnelForGoals, industryPlaybookFor } from "@/lib/pipeline/industryPlaybook";
import { collectAllowedNumbers } from "@/lib/pipeline/numbers";
import { stripPostFooter, withEmailSignature, withPostFooter, fixedTailFor } from "@/lib/pipeline/postFooter";
import { STEP1_THINKING_LEVEL, STEP3_THINKING_LEVEL } from "@/lib/pipeline/thinking";
import { buildVariantMatrix } from "@/lib/pipeline/variantMatrix";

interface Business {
  slug: string;
  input: Record<string, unknown>;
  brief: string;
}

// 3 doanh nghiệp giả định (tên, địa chỉ, số điện thoại đều hư cấu).
const BUSINESSES: Business[] = [
  {
    slug: "thu-qc-1",
    input: {
      brandName: "Mộc Trà Quán",
      industry: "food_beverage",
      products: "Quán trà và cà phê nhỏ: trà ô long ủ lạnh, cà phê muối, bánh chuối nướng và bánh flan nhà làm; có góc ngồi làm việc yên tĩnh.",
      region: "Đà Nẵng",
      goals: ["sales", "community"],
      voiceTraits: ["Gần gũi", "Ấm áp"],
      selfName: "Quán",
      readerName: "bạn",
      voiceNotes: "Kể chuyện nhẹ nhàng như người quen, không phô trương.",
      postFooter: "Địa chỉ: 18 đường Hoa Sữa, Hải Châu, Đà Nẵng\nHotline: 0905 000 222",
      brandHashtag: "#MocTraQuan",
      campaignHashtag: "#TraChieuThu7",
      emailSignature: "Mộc Trà Quán\nĐịa chỉ: 18 đường Hoa Sữa, Hải Châu, Đà Nẵng\nĐiện thoại: 0905 000 222",
    },
    brief:
      "Ra mắt combo trà chiều thứ 7: 2 ly trà ô long ủ lạnh và 1 phần bánh chuối nướng, giá 89.000 đồng. Áp dụng từ 14 giờ đến 17 giờ thứ 7, từ ngày 14/12/2026 đến ngày 28/12/2026. Trà ủ lạnh 12 tiếng, bánh nướng mới mỗi buổi chiều.",
  },
  {
    slug: "thu-qc-2",
    input: {
      brandName: "Lá Sen Spa",
      industry: "beauty_spa",
      products: "Chăm sóc da mặt cơ bản, gội đầu dưỡng sinh, massage vai gáy; dùng sản phẩm có ghi rõ thành phần.",
      region: "TP. Hồ Chí Minh, Quận 3",
      goals: ["leads"],
      voiceTraits: ["Ấm áp", "Chuyên gia"],
      selfName: "Lá Sen",
      readerName: "chị",
      voiceNotes: "Nhẹ nhàng, tôn trọng, giải thích quy trình rõ ràng.",
      postFooter: "Địa chỉ: 42 đường Bông Súng, Quận 3, TP. Hồ Chí Minh\nHotline: 0909 000 333",
      brandHashtag: "#LaSenSpa",
      emailSignature: "Lá Sen Spa\nĐiện thoại: 0909 000 333",
    },
    brief:
      "Gói chăm sóc da cơ bản 60 phút cho da dầu: làm sạch sâu, xông hơi thảo mộc, đắp mặt nạ đất sét, giá 350.000 đồng. Khách mới đặt lịch trước ngày 31/12/2026 được giảm 20%. Chuyên viên soi da và tư vấn trước khi làm.",
  },
  {
    slug: "thu-qc-3",
    input: {
      brandName: "Sổ Kho Xanh",
      industry: "tech_software",
      products: "Phần mềm quản lý kho cho cửa hàng vật liệu xây dựng: nhập xuất kho, tồn kho theo lô, báo cáo công nợ.",
      region: "Online toàn quốc",
      goals: ["leads", "awareness"],
      voiceTraits: ["Chuyên gia", "Gần gũi"],
      selfName: "Sổ Kho Xanh",
      readerName: "anh chị chủ cửa hàng",
      voiceNotes: "Nói thẳng vào việc vận hành cửa hàng, ít thuật ngữ.",
      postFooter: "Hotline tư vấn: 0283 000 444",
      brandHashtag: "#SoKhoXanh",
      emailSignature: "Đội tư vấn Sổ Kho Xanh\nHotline: 0283 000 444",
    },
    brief:
      "Ra mắt tính năng mới: cảnh báo hàng sắp hết tồn, gửi tin nhắn cho chủ cửa hàng lúc 7 giờ sáng mỗi ngày, liệt kê mặt hàng dưới mức tồn tối thiểu đã cài. Cửa hàng đăng ký mới được dùng thử miễn phí 14 ngày.",
  },
];

const LEAK_WORDS = ["Ecomdy", "Nắng Sân Trường", "Smart+", "GMV Max", "Hạnh", "Mai "];
const PRICE = { flash: { in: 0.75, out: 3.75 }, hydrogen: { in: 1.5, out: 7.5 } };

type Usage = { model: string; in: number; out: number };
const usages: Usage[] = [];
function onUsage(model: string) {
  return (u: GeminiUsage) =>
    usages.push({ model, in: u.promptTokens ?? 0, out: (u.outputTokens ?? 0) + (u.thoughtsTokens ?? 0) });
}

function funnelOk(funnel: string | null, text: string): boolean {
  if (!funnel) return true;
  const t = text.toLowerCase();
  if (funnel === "bofu") return /đặt|giữ chỗ|mua|ghé/.test(t);
  if (funnel === "mofu") return /nhắn|tư vấn|báo giá|đăng ký|liên hệ/.test(t);
  return /lưu|chia sẻ|câu hỏi|theo dõi|kể/.test(t);
}

interface DraftScore {
  ref: string;
  pass: Record<string, boolean>;
  blockFlags: string[];
  infoFlags: string[];
  keywordHits: number;
}

function scoreDraft(
  d: VariantDraft,
  brand: BrandProfileDraft,
  input: BusinessInput,
  readerName: string,
  allowedNumbers: ReadonlySet<string>,
): DraftScore {
  const tail = fixedTailFor(d.channel, { postFooter: brand.post_footer, emailSignature: brand.email_signature });
  const body = stripPostFooter(d.text, tail);
  const flags: CheckFlag[] = codeChecks(
    {
      ref: `${d.channel}:${d.segment_id ?? "public"}`,
      channel: d.channel,
      segment_id: d.segment_id,
      subject: d.subject,
      text: body,
      hashtags: d.hashtags,
      publishText: d.text,
      ...(tail && d.channel !== "email" ? { postFooter: tail } : {}),
    },
    { brand, mode: "campaign", allowedNumbers, inputMode: "source_text" },
  );
  const ids = new Set(flags.map((f) => f.rule_id));
  const social = d.channel !== "email" && d.channel !== "message";
  const tags = d.hashtags.map((h) => h.toLowerCase());
  const nTags = d.hashtags.length;
  const kw = (industryPlaybookFor(input.industry)?.keywords ?? [])
    .join(",")
    .split(/[,;]/)
    .map((s) => s.replace(/\[[^\]]*\]/g, "").trim().toLowerCase())
    .filter((s) => s.length >= 4);
  const lower = body.toLowerCase();
  const pass: Record<string, boolean> = {
    "Không có cờ Phải sửa": !flags.some((f) => f.severity === "block"),
    "Không giọng AI": !ids.has("VOICE_AI_TONE"),
    "Không emoji/link/nền tảng khác/kéo tương tác": !["VOICE_EMOJI", "POST_LINK", "IG_LINK_IN_CAPTION", "FOOTER_LINK", "POL_OTHER_PLATFORM_MENTION", "POL_OFFPLATFORM_REDIRECT", "POL_ENGAGEMENT_BAIT"].some((r) => ids.has(r)),
    "Ít gạch đầu dòng": !ids.has("LAYOUT_BULLET_LIST"),
    "Xưng hô đúng hồ sơ": !readerName || lower.includes(readerName.toLowerCase()),
    "Không lẫn thương hiệu khác": !LEAK_WORDS.some((w) => d.text.includes(w)),
    "Chân bài / chữ ký đúng": tail ? d.text.replace(/\s+$/u, "").endsWith(tail.trim().split("\n").pop()!.trim()) : true,
    "Lời kêu gọi đúng mục tiêu": funnelOk(funnelForGoals(input.goals), `${body} ${d.cta}`),
  };
  if (social) {
    pass["Có hashtag thương hiệu"] = !input.brandHashtag || tags.includes(input.brandHashtag.toLowerCase());
    pass["Số hashtag đúng kênh"] =
      d.channel === "facebook" ? nTags >= 1 && nTags <= 3 : d.channel === "instagram" ? nTags === 5 : nTags >= 3 && nTags <= 5;
  }
  return {
    ref: `${d.channel}${d.segment_id ? `:${d.segment_id}` : ""}`,
    pass,
    blockFlags: flags.filter((f) => f.severity === "block").map((f) => `${f.rule_id} ${f.evidence}`.slice(0, 90)),
    infoFlags: flags.filter((f) => f.severity !== "block").map((f) => f.rule_id),
    keywordHits: kw.filter((k) => lower.includes(k)).length,
  };
}

async function saveProfiles() {
  const db = createAdminClient();
  const { data: users } = await db.auth.admin.listUsers({ page: 1, perPage: 200 });
  const reviewer = users?.users.find((u) => u.email === "qc-duyet@postpilot.example.com");
  if (!reviewer) throw new Error("Chưa có tài khoản qc-duyet (chạy scripts/tao-tai-khoan-qc.ts trước).");
  const only = process.env.QC_ONLY;
  for (const biz of BUSINESSES.filter((b) => !only || b.slug === only)) {
    if (!biz.slug.startsWith("thu-qc-")) continue;
    const { data: ws } = await db.from("workspaces").select("id").eq("slug", biz.slug).single();
    if (!ws) throw new Error(`Không thấy thương hiệu ${biz.slug}.`);
    const input = await saveBusinessInput(db, ws.id, biz.input);
    const gen = await generateAndSaveBusinessProfile(db, ws.id, input, { cache: false, onUsage: onUsage("hydrogen") });
    await confirmBusinessProfile(db, ws.id, reviewer.id, gen.input, gen.profile);
    console.log(`Đã lưu và xác nhận hồ sơ ${input.brandName} vào ${biz.slug} (${gen.model}).`);
  }
  console.log(`Gemini: ${usages.length} lượt.`);
}

async function main() {
  if (process.env.QC_LUU === "1") return saveProfiles();
  const out: string[] = ["# QC Hồ sơ DN — 3 doanh nghiệp giả định", "", `Chạy lúc ${new Date().toISOString()}.`, ""];
  const summary: string[] = ["| Doanh nghiệp | Bản | Đạt / tổng tiêu chí | Cờ Phải sửa | Từ ngữ ngành (số cụm) |", "|---|---|---|---|---|"];

  // Tùy chọn: chạy riêng 1 doanh nghiệp (vd QC_ONLY=thu-qc-2).
  const only = process.env.QC_ONLY;
  for (const biz of BUSINESSES.filter((b) => !only || b.slug === only)) {
    const input = BusinessInputSchema.parse(biz.input);
    console.log(`\n=== ${input.brandName}: lập hồ sơ`);
    const prof = await generateBusinessProfile(input, {}, { cache: false, onUsage: onUsage("hydrogen") });
    const ai = normalizeAiProfile(prof.profile);
    const brand = profileToBrandDraft(biz.slug, input, ai);
    const segments = profileToSegments(ai);
    out.push(`## ${input.brandName} (${input.industry})`, "", "**Hồ sơ AI lập:**", "```json", JSON.stringify(ai, null, 2), "```", "");

    const extracted = await extractFacts(biz.brief, { thinkingLevel: STEP1_THINKING_LEVEL }, { cache: false, onUsage: onUsage("flash") });
    const facts = extracted.facts;
    const segAssess = segments.slice(0, 1).map((s) => ({
      segment_id: s.id,
      status: "applies" as const,
      reason: "QC: chọn nhóm đầu để có bản email",
      fact_ids: facts.map((f) => f.id),
      conditions: [],
      open_questions: [],
    }));
    const raw = buildVariantMatrix(segAssess, ["facebook", "instagram", "tiktok"]);
    const matrix = { ...raw, slots: raw.slots.filter((s) => s.channel !== "message") };
    const allowedNumbers = collectAllowedNumbers([
      ...facts.map((f) => `${f.statement_vi} ${f.quote} ${f.qualifiers}`),
      biz.brief,
      ...brandAllowedNumberTexts(brand),
    ]);

    for (const variant of ["A", "B"] as const) {
      const b: BrandProfileDraft = variant === "A" ? brand : { ...brand, industry: undefined, goals: undefined };
      console.log(`--- ${input.brandName}: viết bài bản ${variant}`);
      const res = await generateVariants(
        {
          mode: "campaign",
          brand: b,
          sourceText: biz.brief,
          facts,
          segments: segAssess,
          inputMode: "source_text",
          matrix,
          knowledge: retrieveKnowledge([], { workspaceId: biz.slug, query: input.brandName, today: "2026-12-07" }),
        },
        { thinkingLevel: STEP3_THINKING_LEVEL },
        { cache: false, onUsage: onUsage("flash") },
      );
      const drafts = withEmailSignature(withPostFooter(res.variants, brand.post_footer), brand.email_signature);
      const scores = drafts.map((d) => scoreDraft(d, brand, input, ai.voice.readerName, allowedNumbers));
      const all = scores.flatMap((s) => Object.values(s.pass));
      const passed = all.filter(Boolean).length;
      summary.push(
        `| ${input.brandName} | ${variant === "A" ? "A (có văn phong ngành)" : "B (không)"} | ${passed}/${all.length} | ${scores.reduce((n, s) => n + s.blockFlags.length, 0)} | ${scores.reduce((n, s) => n + s.keywordHits, 0)} |`,
      );
      out.push(`### Bản ${variant} ${variant === "A" ? "(có văn phong ngành)" : "(không có văn phong ngành)"}`, "");
      drafts.forEach((d, i) => {
        const s = scores[i];
        out.push(
          `#### ${s.ref}`,
          "```",
          `${d.subject ? `Tiêu đề: ${d.subject}\n` : ""}${d.text}\n${d.hashtags.join(" ")}`,
          "```",
          ...Object.entries(s.pass).map(([k, v]) => `- ${v ? "✓" : "✗"} ${k}`),
          `- Từ ngữ ngành xuất hiện: ${s.keywordHits} cụm`,
          ...(s.blockFlags.length ? [`- Cờ Phải sửa: ${s.blockFlags.join("; ")}`] : []),
          ...(s.infoFlags.length ? [`- Cờ khác: ${[...new Set(s.infoFlags)].join(", ")}`] : []),
          "",
        );
      });
    }
  }

  const cost = usages.reduce((sum, u) => {
    const p = u.model === "hydrogen" ? PRICE.hydrogen : PRICE.flash;
    return sum + (u.in * p.in + u.out * p.out) / 1_000_000;
  }, 0);
  const head = [
    "## Tóm tắt",
    "",
    ...summary,
    "",
    `Gemini: ${usages.length} lượt gọi (${usages.filter((u) => u.model === "hydrogen").length} Hydrogen, ${usages.filter((u) => u.model === "flash").length} Flash), ước ${cost.toFixed(3)} USD.`,
    "",
  ];
  const text = [...out.slice(0, 4), ...head, ...out.slice(4)].join("\n");
  const file = process.argv[2] ?? "qc-ho-so-dn-ket-qua.md";
  writeFileSync(file, text, "utf8");
  console.log(`\n${head.join("\n")}\nĐã ghi ${file}`);
}

main().catch((err) => {
  console.error("Lỗi:", err instanceof Error ? err.message : err);
  process.exit(1);
});
