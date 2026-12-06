// MT-P1: logic thuần cho hàng nút tab nền tảng ở khu bản nháp (Facebook, Instagram, Email).
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { VariantDraft } from "@/lib/pipeline/generateVariants";
import { summarizeDraftStatus, type DraftStatusSummary } from "./draftSummary";

const CHANNEL_ORDER: readonly VariantDraft["channel"][] = [
  "facebook",
  "instagram",
  "tiktok",
  "email",
  "message",
];

const TAB_LABELS: Record<VariantDraft["channel"], string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  email: "Email",
  message: "Tin nhắn",
};

export interface DraftPlatformTab {
  channel: VariantDraft["channel"];
  label: string;
  drafts: VariantDraft[];
  status: DraftStatusSummary;
}

function refOfDraft(v: Pick<VariantDraft, "channel" | "segment_id">): string {
  return `${v.channel}:${v.segment_id ?? "public"}`;
}

/** Gộp trạng thái kiểm tra của tất cả bản nháp thuộc cùng một nền tảng. */
function summarizePlatformStatus(
  drafts: readonly VariantDraft[],
  reviewByRef: ReadonlyMap<string, DraftReview>,
): DraftStatusSummary {
  if (drafts.length === 1) {
    return summarizeDraftStatus(reviewByRef.get(refOfDraft(drafts[0])));
  }

  let anyMissing = false;
  let totalCount = 0;
  let blocking = false;

  for (const draft of drafts) {
    const review = reviewByRef.get(refOfDraft(draft));
    if (!review) {
      anyMissing = true;
      continue;
    }
    const status = summarizeDraftStatus(review);
    totalCount += status.count;
    if (status.blocking) blocking = true;
  }

  if (anyMissing) {
    return { label: "Đang kiểm tra", tone: "draft", count: 0, blocking: false };
  }
  if (totalCount === 0) {
    return { label: "Đạt", tone: "ok", count: 0, blocking: false };
  }
  return {
    label: `Cần xem ${totalCount} chỗ`,
    tone: blocking ? "action" : "waiting",
    count: totalCount,
    blocking,
  };
}

/** Gom các bản nháp thành danh sách tab theo nền tảng (theo thứ tự Facebook, Instagram, Email, Tin nhắn). */
export function buildDraftPlatformTabs(
  drafts: readonly VariantDraft[],
  reviews?: readonly DraftReview[] | null,
): DraftPlatformTab[] {
  const byChannel = new Map<VariantDraft["channel"], VariantDraft[]>();
  for (const draft of drafts) {
    const list = byChannel.get(draft.channel) ?? [];
    list.push(draft);
    byChannel.set(draft.channel, list);
  }

  const reviewByRef = new Map((reviews ?? []).map((r) => [r.ref, r]));
  const tabs: DraftPlatformTab[] = [];

  for (const channel of CHANNEL_ORDER) {
    const list = byChannel.get(channel);
    if (!list || list.length === 0) continue;
    tabs.push({
      channel,
      label: TAB_LABELS[channel],
      drafts: list,
      status: summarizePlatformStatus(list, reviewByRef),
    });
  }

  return tabs;
}

/** Chỉ hiện hàng nút tab khi có hơn 1 nền tảng. */
export function shouldShowPlatformTabs(tabs: readonly DraftPlatformTab[]): boolean {
  return tabs.length > 1;
}

/** Giữ tab đang chọn nếu còn tồn tại, ngược lại quay về tab đầu tiên. */
export function resolveActivePlatformTab(
  tabs: readonly DraftPlatformTab[],
  activeChannel: VariantDraft["channel"] | null,
): VariantDraft["channel"] | null {
  if (tabs.length === 0) return null;
  if (activeChannel && tabs.some((t) => t.channel === activeChannel)) {
    return activeChannel;
  }
  return tabs[0].channel;
}
