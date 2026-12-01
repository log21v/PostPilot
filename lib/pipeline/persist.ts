// Người giữ: Thùy (T3, T4). Lưu Source và Fact của bước 1 vào DB (bảng của C04, cột thêm ở migration 0004).
// Gọi SAU khi đã kiểm Membership (D33): mọi dòng ghi đều mang workspace_id của Membership, không lấy từ trình duyệt.
// Dùng client service role (`createAdminClient`, D17: RLS bật, không policy) do hàm gọi truyền vào.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Fact as FactRow, Membership, Source as SourceRow, SourceType } from "@/lib/types/db";
import type { Fact, FactFlag } from "./extractFacts";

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
