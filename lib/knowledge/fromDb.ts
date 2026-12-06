// Người giữ: Thùy (RAG-SQL, giấy 2.7). Lấy kho tri thức của workspace từ bảng knowledge_documents/knowledge_chunks (C04, Ngân seed C06).
// Gọi SAU khi đã kiểm Membership (D33, RAG-01): workspace_id lấy từ Membership, lọc ngay trong truy vấn.
// Dùng client service role do hàm gọi truyền vào (D17: RLS bật, không policy).
// Xếp hạng đoạn giữ ở code (`retrieveKnowledge`): so khớp bỏ dấu ("ky yeu" khớp "kỷ yếu"), điều mà tsv cấu hình
// `simple` không làm được. Kho mức 0 mỗi workspace chỉ vài chục đoạn nên đọc hết rồi xếp ở code là đủ nhanh.
// Bảng rỗng hoặc đọc lỗi → dùng bộ mẫu DEMO_KNOWLEDGE, đánh dấu `source: "demo"` để màn hình ghi "dữ liệu mẫu".
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Membership } from "@/lib/types/db";
import { DEMO_KNOWLEDGE } from "./demoChunks";
import {
  retrieveKnowledge,
  type KnowledgeChunkInput,
  type KnowledgeDocStatus,
  type KnowledgeDocType,
  type RetrievalResult,
} from "./retrieve";

/** Trần số đoạn đọc mỗi lần (an toàn; kho mức 0 nhỏ hơn nhiều). */
export const MAX_DB_CHUNKS = 500;

export type KnowledgeSource = "db" | "demo";

export interface LoadedKnowledge {
  result: RetrievalResult;
  source: KnowledgeSource;
}

interface DocRow {
  id: string;
  type: KnowledgeDocType;
  title: string;
  status: KnowledgeDocStatus;
  version: number;
  effective_from: string | null;
  effective_until: string | null;
  engagement_score: number | string | null;
}

export interface ChunkRow {
  id: string;
  document_id: string;
  workspace_id: string;
  section: string | null;
  text: string;
  knowledge_documents: DocRow | DocRow[] | null;
}

/** Ngày theo giờ Việt Nam (UTC+7), dạng YYYY-MM-DD. Mốc hiệu lực và "hôm nay" đều tính theo giờ VN. */
export function vnDate(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
}

/** Một hàng JOIN đoạn ↔ tài liệu → đầu vào của `retrieveKnowledge`. Hàng thiếu tài liệu thì bỏ. */
export function toChunkInput(row: ChunkRow): KnowledgeChunkInput | null {
  const doc = Array.isArray(row.knowledge_documents) ? row.knowledge_documents[0] : row.knowledge_documents;
  if (!doc || !row.text?.trim()) return null;
  const score = doc.engagement_score === null ? undefined : Number(doc.engagement_score);
  return {
    chunk_id: row.id,
    document_id: row.document_id,
    workspace_id: row.workspace_id,
    doc_type: doc.type,
    doc_title: doc.title,
    doc_version: doc.version,
    status: doc.status,
    ...(doc.effective_from ? { effective_from: vnDate(doc.effective_from) } : {}),
    ...(doc.effective_until ? { effective_until: vnDate(doc.effective_until) } : {}),
    // Seed C06 đặt section = tên tài liệu: bỏ để khối prompt không lặp tên.
    ...(row.section && row.section !== doc.title ? { section: row.section } : {}),
    text: row.text,
    ...(score !== undefined && Number.isFinite(score) ? { engagement_score: score } : {}),
  };
}

/**
 * Lấy tối đa 5 đoạn tri thức cho bước 3/4/AI sửa bài (luật lọc + xếp ở `retrieveKnowledge`: đúng workspace,
 * `approved`, còn hiệu lực, bài mẫu theo điểm tương tác D23). `workspaceSlug` chỉ dùng cho bộ mẫu dự phòng.
 * `db` có thể là hàm tạo client, để lỗi lúc tạo client cũng được bắt.
 */
export async function loadKnowledge(
  db: SupabaseClient | (() => SupabaseClient),
  membership: Pick<Membership, "workspace_id">,
  params: { workspaceSlug: string; query: string; now?: Date },
): Promise<LoadedKnowledge> {
  const today = vnDate(params.now ?? new Date());
  let inputs: KnowledgeChunkInput[] = [];
  try {
    const client = typeof db === "function" ? db() : db; // tạo client lỗi (thiếu biến môi trường) cũng rơi về bộ mẫu
    const { data, error } = await client
      .from("knowledge_chunks")
      .select(
        "id, document_id, workspace_id, section, text, knowledge_documents!inner(id, type, title, status, version, effective_from, effective_until, engagement_score)",
      )
      .eq("workspace_id", membership.workspace_id)
      .limit(MAX_DB_CHUNKS);
    if (error) throw new Error(error.message);
    inputs = ((data ?? []) as unknown as ChunkRow[])
      .map(toChunkInput)
      .filter((c): c is KnowledgeChunkInput => c !== null);
  } catch (err) {
    console.error("[knowledge] đọc kho tri thức lỗi, dùng dữ liệu mẫu", err instanceof Error ? err.message : err);
    inputs = [];
  }

  if (inputs.length > 0) {
    return {
      source: "db",
      result: retrieveKnowledge(inputs, { workspaceId: membership.workspace_id, query: params.query, today }),
    };
  }
  // QC 07/12: thương hiệu mới (không có trong bộ mẫu) không được gắn nhãn "dữ liệu mẫu"; trả kết quả rỗng từ DB.
  if (!DEMO_KNOWLEDGE.some((c) => c.workspace_id === params.workspaceSlug)) {
    return { source: "db", result: retrieveKnowledge([], { workspaceId: membership.workspace_id, query: params.query, today }) };
  }
  return {
    source: "demo",
    result: retrieveKnowledge(DEMO_KNOWLEDGE, { workspaceId: params.workspaceSlug, query: params.query, today }),
  };
}
