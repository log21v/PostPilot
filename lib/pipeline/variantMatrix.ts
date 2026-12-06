// Người giữ: Thùy (C11). Dựng ma trận tệp × kênh bằng code TRƯỚC khi gọi Gemini bước 3 (D25).
// Gemini không được tự quyết tệp nào có bản nháp.
import type { SegmentStatus } from "./assessSegments";

export const CHANNELS = ["facebook", "instagram", "tiktok", "email", "message"] as const;
export type Channel = (typeof CHANNELS)[number];
export type PublicChannel = Extract<Channel, "facebook" | "instagram" | "tiktok">;

/** Một ô cần sinh: kênh công khai có `segment_id` null; email/tin nhắn gắn với một tệp. */
export interface VariantSlot {
  channel: Channel;
  segment_id: string | null;
}

/** D25: tệp ở các trạng thái này nhận email + tin nhắn. Chưa rõ / Không áp dụng thì không có bản nháp. */
export const PRIVATE_DRAFT_STATUSES: ReadonlySet<SegmentStatus> = new Set(["applies", "conditional", "other_product"]);

export interface VariantMatrix {
  slots: VariantSlot[];
  /** E3 / TC-SEG-06: có tệp Chưa rõ mà không tệp nào nhận bản riêng → nhắc cần góp ý chuyên môn. */
  needs_expert_input: boolean;
  /** Tệp không có bản nháp và lý do, để màn hình giải thích. */
  skipped_segments: { segment_id: string; status: SegmentStatus }[];
}

export function slotRef(slot: VariantSlot): string {
  return `${slot.channel}:${slot.segment_id ?? "public"}`;
}

/**
 * Ví dụ Smart+ (A3 đã xác nhận: S1–S4 nhận bản, S5 Chưa rõ) với Facebook + Instagram:
 * 1 Facebook, 1 Instagram, 4 email (S1–S4), 4 tin nhắn (S1–S4).
 */
export function buildVariantMatrix(
  segments: readonly { segment_id: string; status: SegmentStatus }[],
  publicChannels: readonly PublicChannel[],
): VariantMatrix {
  const slots: VariantSlot[] = [...new Set(publicChannels)].map((channel) => ({ channel, segment_id: null }));
  const skipped_segments: VariantMatrix["skipped_segments"] = [];
  const privateSegments: string[] = [];

  for (const s of segments) {
    if (PRIVATE_DRAFT_STATUSES.has(s.status)) privateSegments.push(s.segment_id);
    else skipped_segments.push({ segment_id: s.segment_id, status: s.status });
  }
  for (const channel of ["email", "message"] as const) {
    for (const segment_id of privateSegments) slots.push({ channel, segment_id });
  }

  return {
    slots,
    needs_expert_input: privateSegments.length === 0 && segments.some((s) => s.status === "unclear"),
    skipped_segments,
  };
}
