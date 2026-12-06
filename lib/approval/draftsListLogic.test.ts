import { afterEach, describe, expect, it, vi } from "vitest";
import {
  classifyDraftTab,
  computeDaysUntilAutoDelete,
  countDraftsByTab,
  filterAndSortDrafts,
  paginateDrafts,
  singleDraftStatusBadge,
  type DraftListItem,
} from "./draftsListLogic";

function makeItem(overrides: Partial<DraftListItem> & { id: string; status: string }): DraftListItem {
  const tab = classifyDraftTab(overrides.status) ?? "pending";
  return {
    title: `Bài ${overrides.id}`,
    tab,
    contentKind: "image",
    mediaCount: 1,
    thumbnailUrl: null,
    channels: ["facebook", "instagram"],
    authorId: "u-editor",
    authorName: "Mai",
    submittedAt: "2026-12-05T10:00:00.000Z",
    scheduledAt: null,
    scheduledAtLabel: null,
    canceledAt: null,
    cancelReason: null,
    canEdit: true,
    canCancel: true,
    canRestore: false,
    canDelete: false,
    ...overrides,
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("classifyDraftTab", () => {
  it("phân loại đúng trạng thái vào 3 tab và ẩn bài đã đăng/nháp", () => {
    expect(classifyDraftTab("pending_review")).toBe("pending");
    expect(classifyDraftTab("changes_requested")).toBe("pending");
    expect(classifyDraftTab("approved")).toBe("approved");
    expect(classifyDraftTab("scheduled")).toBe("approved");
    expect(classifyDraftTab("publishing")).toBe("approved");
    expect(classifyDraftTab("error")).toBe("approved");
    expect(classifyDraftTab("cancelled")).toBe("cancelled");
    expect(classifyDraftTab("published")).toBeNull();
    expect(classifyDraftTab("draft")).toBeNull();
  });
});

describe("filterAndSortDrafts, countDraftsByTab, paginateDrafts", () => {
  const now = new Date("2026-12-06T12:00:00.000Z");
  const dataset: DraftListItem[] = [
    makeItem({
      id: "1",
      title: "Khuyến mãi cuối năm",
      status: "pending_review",
      channels: ["facebook"],
      submittedAt: "2026-12-06T08:00:00.000Z",
    }),
    makeItem({
      id: "2",
      title: "Giới thiệu sản phẩm mới",
      status: "pending_review",
      channels: ["instagram", "tiktok"],
      submittedAt: "2026-11-20T08:00:00.000Z",
    }),
    makeItem({
      id: "3",
      title: "Bài đã duyệt sẵn sàng",
      status: "approved",
      channels: ["facebook", "instagram"],
      submittedAt: "2026-12-04T08:00:00.000Z",
    }),
    makeItem({
      id: "4",
      title: "Bài đã hẹn giờ đăng",
      status: "scheduled",
      channels: ["tiktok"],
      submittedAt: "2026-12-05T08:00:00.000Z",
      scheduledAtLabel: "09:00 08/12",
    }),
    makeItem({
      id: "5",
      title: "Bài bị hủy vì sai giá",
      status: "cancelled",
      channels: ["facebook"],
      canceledAt: "2026-12-01T08:00:00.000Z",
    }),
  ];

  it("đếm đúng số bài cho từng tab", () => {
    expect(countDraftsByTab(dataset)).toEqual({
      pending: 2,
      approved: 2,
      cancelled: 1,
    });
  });

  it("lọc theo tab, tiêu đề tiếng Việt, kênh, trạng thái, khoảng ngày và sắp xếp tăng/giảm", () => {
    const pendingDesc = filterAndSortDrafts(dataset, { tab: "pending", sortDir: "desc", now });
    expect(pendingDesc.map((i) => i.id)).toEqual(["1", "2"]);

    const pendingAsc = filterAndSortDrafts(dataset, { tab: "pending", sortDir: "asc", now });
    expect(pendingAsc.map((i) => i.id)).toEqual(["2", "1"]);

    const searchRes = filterAndSortDrafts(dataset, { tab: "pending", query: "KHUYẾN MÃI", now });
    expect(searchRes.map((i) => i.id)).toEqual(["1"]);

    const last7Days = filterAndSortDrafts(dataset, { tab: "pending", dateRange: "7", now });
    expect(last7Days.map((i) => i.id)).toEqual(["1"]);

    const tiktokApproved = filterAndSortDrafts(dataset, {
      tab: "approved",
      channel: "tiktok",
      statusFilter: "scheduled",
      now,
    });
    expect(tiktokApproved.map((i) => i.id)).toEqual(["4"]);
  });

  it("phân trang đúng 20 bài mỗi trang", () => {
    const many = Array.from({ length: 45 }, (_, idx) =>
      makeItem({ id: String(idx + 1), status: "pending_review" }),
    );
    const p1 = paginateDrafts(many, 1, 20);
    expect(p1.items).toHaveLength(20);
    expect(p1.totalPages).toBe(3);

    const p3 = paginateDrafts(many, 3, 20);
    expect(p3.items).toHaveLength(5);
    expect(p3.page).toBe(3);
  });

  it("hiển thị đúng MỘT nhãn trạng thái gọn gàng cho từng trạng thái", () => {
    expect(singleDraftStatusBadge({ status: "pending_review" }).label).toBe("Chờ duyệt");
    expect(singleDraftStatusBadge({ status: "approved" }).label).toBe("Đã duyệt");
    expect(
      singleDraftStatusBadge({ status: "scheduled", scheduledAtLabel: "09:00 08/12" }).label,
    ).toBe("Đã hẹn 09:00 08/12");
    expect(singleDraftStatusBadge({ status: "cancelled" }).label).toBe("Đã hủy");
  });
});

describe("computeDaysUntilAutoDelete (đồng hồ giả 20 ngày)", () => {
  it("tính đúng số ngày còn lại và về 0 khi đủ 20 ngày", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-06T00:00:00.000Z"));
    expect(computeDaysUntilAutoDelete("2026-12-06T00:00:00.000Z")).toBe(20);

    vi.setSystemTime(new Date("2026-12-21T00:00:00.000Z"));
    expect(computeDaysUntilAutoDelete("2026-12-06T00:00:00.000Z")).toBe(5);

    vi.setSystemTime(new Date("2026-12-26T00:00:00.000Z"));
    expect(computeDaysUntilAutoDelete("2026-12-06T00:00:00.000Z")).toBe(0);
  });
});
