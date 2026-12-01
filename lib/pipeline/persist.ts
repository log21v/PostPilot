// Người giữ: Thùy (T3, T4, T6, T7). Lưu Source, Fact (bước 1), ContentItem + Variant (bước 3), Check (bước 4) vào DB (bảng của C04, cột thêm ở migration 0004).
// Gọi SAU khi đã kiểm Membership (D33): mọi dòng ghi đều mang workspace_id của Membership, không lấy từ trình duyệt.
// Dùng client service role (`createAdminClient`, D17: RLS bật, không policy) do hàm gọi truyền vào.
import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CheckFlag } from "@/lib/checks/types";
import type {
  Check as CheckRow,
  Fact as FactRow,
  Membership,
  Source as SourceRow,
  SourceType,
  Variant as VariantRow,
} from "@/lib/types/db";
import type { Fact, FactFlag } from "./extractFacts";
import type { VariantDraft } from "./generateVariants";

export interface SourceInput {
  /** Văn bản đã làm sạch đưa vào bước 1. */
  text: string;
  /** Link bài gốc; rỗng là người dùng dán văn bản. */
  url: string;
  /** Thông tin nguồn Gemini đọc được ở bước 1. */
  title: string;
  publisher: string;
  published_date: string;
}

type SourceInsert = Pick<
  SourceRow,
  "workspace_id" | "type" | "url" | "raw_text" | "cleaned_text" | "title" | "publisher" | "published_date" | "created_by"
>;
type FactInsert = Pick<
  FactRow,
  "workspace_id" | "source_id" | "fact_code" | "claim" | "quote" | "type" | "qualifiers" | "confidence"
>;

/** Cột `published_date` kiểu `date`: chỉ nhận YYYY-MM-DD là ngày có thật, còn lại để null (không đoán). */
export function toDateOrNull(value: string): string | null {
  const v = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? v : null;
}

export function toSourceRow(membership: Membership, input: SourceInput): SourceInsert {
  const url = input.url.trim();
  const type: SourceType = url ? "url" : "text";
  return {
    workspace_id: membership.workspace_id,
    type,
    url: url || null,
    // Bước 1 chỉ nhận văn bản đã làm sạch (fetchSource bỏ thẻ HTML); giữ cả hai cột bằng cùng nội dung.
    raw_text: input.text,
    cleaned_text: input.text,
    title: input.title.trim().slice(0, 500),
    publisher: input.publisher.trim().slice(0, 200),
    published_date: toDateOrNull(input.published_date),
    created_by: membership.user_id,
  };
}

/**
 * Q-AG-5: `FactFlag` không có bảng riêng ở C04. Dữ kiện bị cờ (trích dẫn không có trong nguồn, trống, trùng ID)
 * lưu `confidence = 'low'`, còn lại `'high'`; danh sách cờ vẫn trả về màn hình như cũ.
 */
export function toFactRows(
  membership: Membership,
  sourceId: string,
  facts: readonly Fact[],
  flags: readonly FactFlag[],
): FactInsert[] {
  const flagged = new Set(flags.map((f) => f.fact_id));
  return facts.map((f) => ({
    workspace_id: membership.workspace_id,
    source_id: sourceId,
    fact_code: f.id,
    claim: f.statement_vi,
    quote: f.quote,
    type: f.type,
    qualifiers: f.qualifiers,
    confidence: flagged.has(f.id) ? "low" : "high",
  }));
}

/**
 * Lưu 1 Source và các Fact của nó. Trả id của Source. Lỗi ghi Fact thì xóa Source vừa tạo
 * (bảng facts xóa theo, ON DELETE CASCADE) để không để lại nguồn thiếu dữ kiện.
 */
export async function saveSourceAndFacts(
  db: SupabaseClient,
  membership: Membership,
  source: SourceInput,
  facts: readonly Fact[],
  flags: readonly FactFlag[],
): Promise<string> {
  const { data, error } = await db.from("sources").insert(toSourceRow(membership, source)).select("id").single();
  if (error || !data) throw new Error(`Không lưu được nguồn: ${error?.message ?? "không có id"}`);
  const sourceId = (data as { id: string }).id;

  if (facts.length === 0) return sourceId;
  const { error: factError } = await db.from("facts").insert(toFactRows(membership, sourceId, facts, flags));
  if (factError) {
    await db.from("sources").delete().eq("id", sourceId).eq("workspace_id", membership.workspace_id);
    throw new Error(`Không lưu được dữ kiện: ${factError.message}`);
  }
  return sourceId;
}

// ---------------------------------------------------------------------------------------------------------------
// T6 (phần lưu Variant) + T7 (lưu Check).

/**
 * Khớp `contentHash()` của C13 (lib/approval/hash.ts, Ngân) và hàm SQL `approval_hash` (migration 0005):
 * sha256 của JSON [body, asset_ids, hashtags]. Duyệt (RPC `approve_content_item`) so cột này với hash tính lại,
 * nên phải tính đúng công thức này khi tạo Variant.
 */
export function variantContentHash(body: string, assetIds: readonly string[], hashtags: readonly string[]): string {
  return createHash("sha256").update(JSON.stringify([body, assetIds, hashtags]), "utf8").digest("hex");
}

export interface DraftItemInput {
  /** Source của bước 1 (T3); chỉ gắn nếu thuộc đúng workspace. */
  sourceId: string | null;
  title: string;
}

type VariantInsert = Pick<
  VariantRow,
  | "workspace_id"
  | "content_item_id"
  | "channel"
  | "segment_id"
  | "body"
  | "subject"
  | "cta"
  | "fact_ids_used"
  | "hashtags"
  | "asset_ids"
  | "evidence"
  | "content_hash"
  | "status"
>;

/**
 * Map bản nháp bước 3 thành dòng `variants`. `segment_id` của DB là uuid của `audience_segments`; bản nháp dùng mã
 * S1…S5 → tra theo `code` của workspace (bảng đang trống tới khi có C06 thì để null).
 */
export function toVariantRows(
  membership: Membership,
  contentItemId: string,
  variants: readonly VariantDraft[],
  segmentIdByCode: ReadonlyMap<string, string>,
): VariantInsert[] {
  return variants.map((v) => ({
    workspace_id: membership.workspace_id,
    content_item_id: contentItemId,
    channel: v.channel,
    segment_id: v.segment_id ? (segmentIdByCode.get(v.segment_id) ?? null) : null,
    body: v.text,
    subject: v.subject,
    cta: v.cta,
    fact_ids_used: v.fact_ids_used,
    hashtags: v.hashtags,
    asset_ids: [],
    // Kiểu DB (`lib/types/db.ts`) dùng trường tùy chọn thay cho null: bỏ trường null, không sửa kiểu dùng chung.
    evidence: v.evidence.map((e) => ({
      claim: e.claim,
      ...(e.fact_id ? { fact_id: e.fact_id } : {}),
      ...(e.chunk_id ? { chunk_id: e.chunk_id } : {}),
    })),
    content_hash: variantContentHash(v.text, [], v.hashtags),
    status: "draft",
  }));
}

/**
 * Tạo 1 ContentItem (trạng thái draft) và các Variant của lần viết bài này. Trả id theo đúng thứ tự `variants`.
 * Ghi Variant lỗi thì xóa ContentItem vừa tạo (variants xóa theo, ON DELETE CASCADE).
 */
export async function saveDraftItem(
  db: SupabaseClient,
  membership: Membership,
  item: DraftItemInput,
  variants: readonly VariantDraft[],
): Promise<{ contentItemId: string; variantIds: string[] }> {
  const ws = membership.workspace_id;

  let sourceId: string | null = null;
  if (item.sourceId) {
    const { data } = await db.from("sources").select("id").eq("id", item.sourceId).eq("workspace_id", ws).maybeSingle();
    sourceId = data ? item.sourceId : null;
  }

  const codes = [...new Set(variants.map((v) => v.segment_id).filter((c): c is string => !!c))];
  const segmentIdByCode = new Map<string, string>();
  if (codes.length) {
    const { data } = await db.from("audience_segments").select("id, code").eq("workspace_id", ws).in("code", codes);
    for (const row of (data ?? []) as { id: string; code: string }[]) segmentIdByCode.set(row.code, row.id);
  }

  const { data: created, error } = await db
    .from("content_items")
    .insert({ workspace_id: ws, source_id: sourceId, mode: "update", title: item.title.trim().slice(0, 500), status: "draft", created_by: membership.user_id })
    .select("id")
    .single();
  if (error || !created) throw new Error(`Không lưu được bài: ${error?.message ?? "không có id"}`);
  const contentItemId = (created as { id: string }).id;

  if (variants.length === 0) return { contentItemId, variantIds: [] };
  const rows = toVariantRows(membership, contentItemId, variants, segmentIdByCode);
  // RETURNING của một lệnh INSERT nhiều dòng trả theo thứ tự VALUES; vẫn kiểm số dòng để chắc.
  const { data: inserted, error: vErr } = await db.from("variants").insert(rows).select("id");
  const ids = ((inserted ?? []) as { id: string }[]).map((r) => r.id);
  if (vErr || ids.length !== rows.length) {
    await db.from("content_items").delete().eq("id", contentItemId).eq("workspace_id", ws);
    throw new Error(`Không lưu được bản nháp: ${vErr?.message ?? "thiếu dòng"}`);
  }
  return { contentItemId, variantIds: ids };
}

type CheckInsert = Pick<
  CheckRow,
  "workspace_id" | "variant_id" | "rule_id" | "category" | "detected_by" | "severity" | "evidence" | "explanation" | "suggestion" | "overridable"
>;

export function toCheckRows(membership: Membership, variantId: string, flags: readonly CheckFlag[]): CheckInsert[] {
  return flags.map((f) => ({
    workspace_id: membership.workspace_id,
    variant_id: variantId,
    rule_id: f.rule_id,
    category: f.category,
    detected_by: f.detected_by ?? "code",
    severity: f.severity,
    evidence: f.evidence,
    explanation: f.explanation,
    suggestion: f.suggestion,
    overridable: f.overridable,
  }));
}

/**
 * T7: lưu cờ bước 4 cho các Variant đã lưu. Chỉ nhận Variant thuộc đúng workspace (id gửi từ trình duyệt không tin).
 * Kiểm lại cùng bản → thay toàn bộ cờ cũ của các Variant đó (chưa có bỏ qua cờ nào để giữ: nút bỏ qua thuộc C13).
 * Trả số cờ đã lưu.
 */
export async function saveChecks(
  db: SupabaseClient,
  membership: Membership,
  items: readonly { variantId: string; flags: readonly CheckFlag[] }[],
): Promise<number> {
  const ws = membership.workspace_id;
  const ids = items.map((i) => i.variantId);
  if (ids.length === 0) return 0;
  const { data, error } = await db.from("variants").select("id").eq("workspace_id", ws).in("id", ids);
  if (error) throw new Error(`Không đọc được bản nháp: ${error.message}`);
  const owned = new Set(((data ?? []) as { id: string }[]).map((r) => r.id));
  if (ids.some((id) => !owned.has(id))) throw new Error("Bản nháp không thuộc thương hiệu này.");

  const { error: delErr } = await db.from("checks").delete().eq("workspace_id", ws).in("variant_id", ids);
  if (delErr) throw new Error(`Không xóa được cờ cũ: ${delErr.message}`);
  const rows = items.flatMap((i) => toCheckRows(membership, i.variantId, i.flags));
  if (rows.length === 0) return 0;
  const { error: insErr } = await db.from("checks").insert(rows);
  if (insErr) throw new Error(`Không lưu được cờ: ${insErr.message}`);
  return rows.length;
}
