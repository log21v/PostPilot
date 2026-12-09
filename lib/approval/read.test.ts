import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  getSignedMediaUrls: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock("@/lib/media/signed", () => ({ getSignedMediaUrls: mocks.getSignedMediaUrls }));

import type { Membership } from "@/lib/types/db";
import { DEMO_ITEM_ID, ReadReviewError, readReview } from "./read";

const MEMBER: Membership = {
  id: "m1",
  user_id: "u-tuan",
  workspace_id: "ws-ecomdy",
  role: "reviewer",
  created_at: "",
};

const NEW_ITEM_ID = "11111111-1111-4111-8111-111111111111";
const V1 = "22222222-2222-4222-8222-222222222222";

function makeFakeDb(opts: {
  listItems: {
    id: string;
    title: string;
    status: string;
    created_by: string | null;
    canceled_at?: string | null;
    cancel_reason?: string | null;
  }[];
  singleItem?: {
    id: string;
    title: string;
    status: string;
    created_by: string | null;
    canceled_at?: string | null;
    cancel_reason?: string | null;
  } | null;
  variants?: {
    id: string;
    channel: string;
    body: string;
    status: string;
    content_hash: string;
    asset_ids: string[] | null;
    hashtags: string[] | null;
  }[];
  checks?: {
    id: string;
    variant_id: string;
    rule_id?: string | null;
    severity: string;
    evidence: string;
    explanation: string;
    overridable: boolean;
    overridden_by: string | null;
    overridden_at: string | null;
    override_reason: string | null;
  }[];
  history?: { id: string; actor_id: string; variant_id: string | null; created_at: string; action: string }[];
  users?: Record<string, string>;
  rejectMigration0016?: boolean;
  variantsError?: { message: string };
  failGetUserById?: boolean;
  onContentItemsSelect?: (cols: string) => void;
}) {
  const from = (table: string) => ({
    select(cols = "") {
      if (table === "content_items") opts.onContentItemsSelect?.(cols);
      const filters: Record<string, unknown> = {};
      const resolveList = () => {
        if (table === "content_items") {
          const inStatuses = Array.isArray(filters.status) ? filters.status : [];
          if (
            opts.rejectMigration0016 &&
            (cols.includes("canceled_at") || inStatuses.includes("cancelled"))
          ) {
            return {
              data: null,
              error: {
                code: "22P02",
                message: 'invalid input value for enum content_status: "cancelled"',
              },
            };
          }
          return { data: opts.listItems, error: null };
        }
        if (table === "variants") {
          if (opts.variantsError) return { data: null, error: opts.variantsError };
          return { data: opts.variants ?? [], error: null };
        }
        if (table === "approval_events") return { data: opts.history ?? [], error: null };
        if (table === "publish_records") return { data: [], error: null };
        if (table === "checks") return { data: opts.checks ?? [], error: null };
        if (table === "assets") return { data: [], error: null };
        return { data: [], error: null };
      };
      const chain = {
        eq(col: string, val: unknown) {
          filters[col] = val;
          return chain;
        },
        in(col: string, val: unknown) {
          filters[col] = val;
          return chain;
        },
        order() {
          return chain;
        },
        limit() {
          return chain;
        },
        maybeSingle: async () => {
          if (table === "content_items") {
            const match =
              opts.singleItem !== undefined
                ? opts.singleItem
                : opts.listItems.find((i) => i.id === filters.id) ?? null;
            return { data: match, error: null };
          }
          return { data: null, error: null };
        },
        then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
          Promise.resolve(resolveList()).then(res, rej),
      };
      return chain;
    },
  });

  return {
    from,
    auth: {
      admin: {
        getUserById: vi.fn(async (id: string) => {
          if (opts.failGetUserById) throw new Error("user not found");
          return {
            data: { user: { user_metadata: { name: opts.users?.[id] ?? "Thành viên" } } },
          };
        }),
      },
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("readReview (C13 bổ sung)", () => {
  it("ưu tiên bài pending_review mới nhất khi không truyền itemId và đọc cảnh báo đã bỏ qua từ checks", async () => {
    const db = makeFakeDb({
      listItems: [
        { id: DEMO_ITEM_ID, title: "Bài demo đã duyệt", status: "approved", created_by: "u-mai" },
        { id: NEW_ITEM_ID, title: "Bài mới gửi duyệt", status: "pending_review", created_by: "u-mai" },
      ],
      variants: [
        {
          id: V1,
          channel: "facebook",
          body: "Nội dung Facebook",
          status: "pending_review",
          content_hash: "a".repeat(64),
          asset_ids: [],
          hashtags: ["#Ecomdy"],
        },
      ],
      checks: [
        {
          id: "c1",
          variant_id: V1,
          severity: "review",
          evidence: "đoạn mở đầu",
          explanation: "Nên mở đầu gần gũi hơn",
          overridable: true,
          overridden_by: "u-mai",
          overridden_at: "2026-12-03T05:30:00.000Z",
          override_reason: "Người viết bỏ qua khi gửi duyệt",
        },
        {
          id: "c2",
          variant_id: V1,
          severity: "info",
          evidence: "",
          explanation: "Gợi ý chưa bỏ qua",
          overridable: true,
          overridden_by: null,
          overridden_at: null,
          override_reason: null,
        },
      ],
      users: { "u-mai": "Mai" },
    });
    mocks.createAdminClient.mockReturnValue(db);

    const review = await readReview(MEMBER);
    expect(review).not.toBeNull();
    expect(review?.id).toBe(NEW_ITEM_ID);
    expect(review?.author).toBe("Mai");
    expect(review?.items).toHaveLength(2);
    expect(review?.dismissedCount).toBe(1);
    expect(review?.dismissedChecks).toEqual([
      expect.objectContaining({
        id: "c1",
        variantId: V1,
        channel: "facebook",
        severity: "review",
        evidence: "đoạn mở đầu",
        explanation: "Nên mở đầu gần gũi hơn",
        actor: "Mai",
        reason: "Người viết bỏ qua khi gửi duyệt",
      }),
    ]);
  });

  it("đọc đúng bài theo itemId được yêu cầu và trả null nếu itemId sai định dạng hoặc không thuộc workspace", async () => {
    const db = makeFakeDb({
      listItems: [{ id: NEW_ITEM_ID, title: "Bài mới", status: "pending_review", created_by: "u-mai" }],
      singleItem: null,
      variants: [],
    });
    mocks.createAdminClient.mockReturnValue(db);

    expect(await readReview(MEMBER, "not-a-uuid")).toBeNull();
    expect(await readReview(MEMBER, "99999999-9999-4999-8999-999999999999")).toBeNull();

    const found = await readReview(MEMBER, NEW_ITEM_ID);
    expect(found?.id).toBe(NEW_ITEM_ID);
  });

  it("tương thích ngược: fallback về demoItemId nếu chưa có bài reviewable nào", async () => {
    const db = makeFakeDb({
      listItems: [],
      singleItem: { id: DEMO_ITEM_ID, title: "Bài demo C13", status: "draft", created_by: "u-mai" },
      variants: [],
    });
    mocks.createAdminClient.mockReturnValue(db);

    const review = await readReview(MEMBER);
    expect(review?.id).toBe(DEMO_ITEM_ID);
    expect(review?.dismissedCount).toBe(0);
    expect(review?.dismissedChecks).toEqual([]);
    expect(review?.openReviewChecks).toEqual([]);
  });

  it("trả danh sách openReviewChecks chỉ gồm cờ review chưa xác nhận và bỏ qua được", async () => {
    const db = makeFakeDb({
      listItems: [{ id: NEW_ITEM_ID, title: "Bài có cờ review", status: "pending_review", created_by: "u-mai" }],
      variants: [
        {
          id: V1,
          channel: "instagram",
          body: "Nội dung Instagram",
          status: "pending_review",
          content_hash: "b".repeat(64),
          asset_ids: [],
          hashtags: ["#a", "#b", "#c", "#d", "#e", "#f"],
        },
      ],
      checks: [
        {
          id: "r1",
          variant_id: V1,
          rule_id: "IG_HASHTAG_COUNT",
          severity: "review",
          evidence: "#a #b #c #d #e #f",
          explanation: "Bài đang có 6 hashtag, nên giữ từ 3–5 hashtag để gọn hơn.",
          overridable: true,
          overridden_by: null,
          overridden_at: null,
          override_reason: null,
        },
        {
          id: "r2",
          variant_id: V1,
          rule_id: "TONE_CHECK",
          severity: "review",
          evidence: "   ",
          explanation: "   ",
          overridable: true,
          overridden_by: null,
          overridden_at: null,
          override_reason: null,
        },
        {
          id: "r-done",
          variant_id: V1,
          rule_id: "OLD_REVIEW",
          severity: "review",
          evidence: "câu cũ",
          explanation: "Đã bỏ qua từ trước",
          overridable: true,
          overridden_by: "u-mai",
          overridden_at: "2026-12-03T05:30:00.000Z",
          override_reason: "Người viết bỏ qua khi gửi duyệt",
        },
        {
          id: "r-hard",
          variant_id: V1,
          rule_id: "IMG_RATIO",
          severity: "review",
          evidence: "",
          explanation: "Không cho bỏ qua",
          overridable: false,
          overridden_by: null,
          overridden_at: null,
          override_reason: null,
        },
        {
          id: "b1",
          variant_id: V1,
          rule_id: "BLOCK_RULE",
          severity: "block",
          evidence: "câu chặn",
          explanation: "Cờ chặn",
          overridable: false,
          overridden_by: null,
          overridden_at: null,
          override_reason: null,
        },
        {
          id: "i1",
          variant_id: V1,
          rule_id: "INFO_RULE",
          severity: "info",
          evidence: "",
          explanation: "Chỉ gợi ý",
          overridable: true,
          overridden_by: null,
          overridden_at: null,
          override_reason: null,
        },
      ],
      users: { "u-mai": "Mai" },
    });
    mocks.createAdminClient.mockReturnValue(db);

    const review = await readReview(MEMBER, NEW_ITEM_ID);
    expect(review?.openReviewChecks).toEqual([
      {
        id: "r1",
        variantId: V1,
        channel: "instagram",
        ruleId: "IG_HASHTAG_COUNT",
        message: "Bài đang có 6 hashtag, nên giữ từ 3–5 hashtag để gọn hơn.",
        evidence: "#a #b #c #d #e #f",
      },
      {
        id: "r2",
        variantId: V1,
        channel: "instagram",
        ruleId: "TONE_CHECK",
        message: "Điểm cần người duyệt xem lại trước khi duyệt.",
        evidence: null,
      },
    ]);
  });

  it("lấy signed URL hàng loạt một lần cho toàn bộ ảnh của các phiên bản", async () => {
    const db = makeFakeDb({
      listItems: [{ id: NEW_ITEM_ID, title: "Bài có ảnh", status: "pending_review", created_by: "u-mai" }],
      variants: [
        {
          id: V1,
          channel: "instagram",
          body: "Nội dung kèm ảnh",
          status: "pending_review",
          content_hash: "c".repeat(64),
          asset_ids: ["asset-1", "asset-2"],
          hashtags: [],
        },
      ],
      users: { "u-mai": "Mai" },
    });
    mocks.createAdminClient.mockReturnValue(db);
    mocks.getSignedMediaUrls.mockResolvedValue(
      new Map([
        ["asset-1", "https://example.supabase.co/sign/1"],
        ["asset-2", "https://example.supabase.co/sign/2"],
      ]),
    );

    const review = await readReview(MEMBER, NEW_ITEM_ID);
    expect(mocks.getSignedMediaUrls).toHaveBeenCalledTimes(1);
    expect(mocks.getSignedMediaUrls).toHaveBeenCalledWith("u-tuan", "ws-ecomdy", ["asset-1", "asset-2"]);
    expect(review?.variants[0]?.images).toEqual([
      "https://example.supabase.co/sign/1",
      "https://example.supabase.co/sign/2",
    ]);
  });

  it("tự fallback khi DB chưa chạy migration 0016 và đọc được bài cũ kênh tin nhắn không ảnh", async () => {
    const selects: string[] = [];
    const db = makeFakeDb({
      rejectMigration0016: true,
      onContentItemsSelect: (cols) => selects.push(cols),
      listItems: [
        { id: NEW_ITEM_ID, title: "Bài cũ 03/12", status: "pending_review", created_by: "u-lan" },
      ],
      variants: [
        {
          id: V1,
          channel: "message",
          body: "Tin nhắn chăm sóc khách hàng",
          status: "pending_review",
          content_hash: "d".repeat(64),
          asset_ids: null,
          hashtags: null,
        },
      ],
      users: { "u-lan": "Lan" },
    });
    mocks.createAdminClient.mockReturnValue(db);

    const review = await readReview(MEMBER, NEW_ITEM_ID);
    expect(review?.id).toBe(NEW_ITEM_ID);
    expect(review?.author).toBe("Lan");
    expect(review?.canceledAt).toBeNull();
    expect(review?.variants[0]).toMatchObject({
      channel: "message",
      images: [],
      hashtags: [],
      video: null,
    });
    expect(selects).toEqual([
      "id,title,status,created_by,canceled_at,cancel_reason",
      "id,title,status,created_by",
    ]);
  });

  it("không sập khi getUserById lỗi hoặc getSignedMediaUrls lỗi, vẫn trả canceledAt/cancelReason", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    mocks.getSignedMediaUrls.mockRejectedValue(new Error("storage timeout"));
    const db = makeFakeDb({
      failGetUserById: true,
      listItems: [
        {
          id: NEW_ITEM_ID,
          title: "Bài đã hủy",
          status: "cancelled",
          created_by: "u-deleted",
          canceled_at: "2026-12-05T10:00:00Z",
          cancel_reason: "Đổi chiến dịch",
        },
      ],
      variants: [
        {
          id: V1,
          channel: "facebook",
          body: "Nội dung FB",
          status: "cancelled",
          content_hash: "e".repeat(64),
          asset_ids: ["asset-1"],
          hashtags: ["#test"],
        },
      ],
    });
    mocks.createAdminClient.mockReturnValue(db);

    const review = await readReview(MEMBER, NEW_ITEM_ID);
    expect(review?.author).toBe("Thành viên");
    expect(review?.canceledAt).toBe("2026-12-05T10:00:00Z");
    expect(review?.cancelReason).toBe("Đổi chiến dịch");
    expect(review?.variants[0]?.images).toEqual([]);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("ném ReadReviewError có mã lỗi rõ ràng khi truy vấn variants thất bại", async () => {
    const db = makeFakeDb({
      listItems: [{ id: NEW_ITEM_ID, title: "Bài lỗi", status: "pending_review", created_by: null }],
      variantsError: { message: "connection lost" },
    });
    mocks.createAdminClient.mockReturnValue(db);

    await expect(readReview(MEMBER, NEW_ITEM_ID)).rejects.toMatchObject({
      name: "ReadReviewError",
      code: "DETAIL_VARIANTS_QUERY_FAILED",
    });
    await expect(readReview(MEMBER, NEW_ITEM_ID)).rejects.toBeInstanceOf(ReadReviewError);
  });
});
