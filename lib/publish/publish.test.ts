// Test lõi đăng bài (C15/N4): DB giả + connector Meta giả, không gọi Supabase/Meta thật.
// Ảnh chỉ là bytes tổng hợp (xem image.test.ts); token trong test là chuỗi giả.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { contentHash } from "@/lib/approval/hash";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: () => ({ META_GRAPH_VERSION: "v27.0" }) }));

const mockRequireMembership = vi.fn();
vi.mock("@/lib/auth/membership", () => {
  class ForbiddenError extends Error {
    readonly status = 403;
    constructor(message = "Bạn không có quyền truy cập thương hiệu này") {
      super(message);
      this.name = "ForbiddenError";
    }
  }
  return {
    ForbiddenError,
    requireMembership: (...args: unknown[]) => mockRequireMembership(...args),
  };
});

const mockDecryptToken = vi.fn();
vi.mock("@/lib/supabase/crypto", () => ({
  decryptToken: (value: string) => mockDecryptToken(value),
}));

const mockValidateInstagramImage = vi.fn();
const mockSignedImageForPublish = vi.fn();
const mockSignedMediaForPublish = vi.fn();
vi.mock("./image", () => {
  class PublishImageError extends Error {
    readonly overridable = false;
    constructor(message: string) {
      super(message);
      this.name = "PublishImageError";
    }
  }
  return {
    PublishImageError,
    validateInstagramImage: (...args: unknown[]) => mockValidateInstagramImage(...args),
    signedImageForPublish: (...args: unknown[]) => mockSignedImageForPublish(...args),
    signedMediaForPublish: (...args: unknown[]) => mockSignedMediaForPublish(...args),
  };
});

const mockPublishFacebookPhoto = vi.fn();
const mockPublishFacebookMultiPhoto = vi.fn();
const mockPublishFacebookVideo = vi.fn();
const mockPublishInstagramPhoto = vi.fn();
const mockPublishInstagramCarousel = vi.fn();
const mockPublishInstagramReel = vi.fn();
vi.mock("./facebook", () => {
  class MetaInputError extends Error {
    readonly channel: string;
    constructor(channel: string, message: string) {
      super(message);
      this.name = "MetaInputError";
      this.channel = channel;
    }
  }
  class MetaRejectionError extends Error {
    readonly channel: string;
    readonly status: number;
    constructor(channel: string, status: number, message: string) {
      super(message);
      this.name = "MetaRejectionError";
      this.channel = channel;
      this.status = status;
    }
  }
  class MetaUnknownError extends Error {
    readonly channel: string;
    constructor(channel: string, message: string) {
      super(message);
      this.name = "MetaUnknownError";
      this.channel = channel;
    }
  }
  return {
    MetaInputError,
    MetaRejectionError,
    MetaUnknownError,
    publishFacebookPhoto: (...args: unknown[]) => mockPublishFacebookPhoto(...args),
    publishFacebookMultiPhoto: (...args: unknown[]) => mockPublishFacebookMultiPhoto(...args),
    publishFacebookVideo: (...args: unknown[]) => mockPublishFacebookVideo(...args),
  };
});
vi.mock("./instagram", () => ({
  publishInstagramPhoto: (...args: unknown[]) => mockPublishInstagramPhoto(...args),
  publishInstagramCarousel: (...args: unknown[]) => mockPublishInstagramCarousel(...args),
  publishInstagramReel: (...args: unknown[]) => mockPublishInstagramReel(...args),
}));

const mockPublishTikTokVideo = vi.fn();
const mockPublishTikTokPhotos = vi.fn();
vi.mock("./tiktok", () => {
  class TikTokInputError extends Error {
    readonly channel = "tiktok";
    constructor(message: string) {
      super(message);
      this.name = "TikTokInputError";
    }
  }
  class TikTokRejectionError extends Error {
    readonly channel = "tiktok";
    constructor(
      readonly status: number,
      message: string,
      readonly apiErrorCode?: string,
    ) {
      super(message);
      this.name = "TikTokRejectionError";
    }
  }
  class TikTokUnknownError extends Error {
    readonly channel = "tiktok";
    constructor(message: string) {
      super(message);
      this.name = "TikTokUnknownError";
    }
  }
  return {
    TikTokInputError,
    TikTokRejectionError,
    TikTokUnknownError,
    publishTikTokVideo: (...args: unknown[]) => mockPublishTikTokVideo(...args),
    publishTikTokPhotos: (...args: unknown[]) => mockPublishTikTokPhotos(...args),
  };
});

const mockSignTikTokMediaToken = vi.fn((...args: unknown[]) => {
  void args;
  return "signed-tok.sig";
});
const mockBuildTikTokMediaProxyUrl = vi.fn(
  (token: string, index: number) =>
    `https://post-pilot-azure-ten.vercel.app/api/tiktok-media/${token}/${index}`,
);
vi.mock("./tiktokMediaToken", () => ({
  signTikTokMediaToken: (...args: unknown[]) => mockSignTikTokMediaToken(...args),
  buildTikTokMediaProxyUrl: (token: string, index: number) =>
    mockBuildTikTokMediaProxyUrl(token, index),
}));

const mockEnsureValidTikTokAccessToken = vi.fn();
vi.mock("./tiktokOAuth", () => {
  class TikTokOAuthError extends Error {
    constructor(
      message: string,
      readonly code: string = "expired",
      readonly apiErrorCode?: string,
    ) {
      super(message);
      this.name = "TikTokOAuthError";
    }
  }
  return {
    TikTokOAuthError,
    ensureValidTikTokAccessToken: (...args: unknown[]) => mockEnsureValidTikTokAccessToken(...args),
  };
});

const db = {
  from: (table: string) => createQuery(table),
  rpc: (name: string, args: Row) => {
    if (name !== "claim_publish") return Promise.resolve({ data: null, error: null });
    scenario.claimArgs.push(args);
    return Promise.resolve(scenario.claim());
  },
};

vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db }));

import { ForbiddenError } from "@/lib/auth/membership";
import { MetaRejectionError, MetaUnknownError } from "./facebook";
import { PublishImageError } from "./image";
import { PublishGateError, publishApprovedItem } from "./publish";

type Row = Record<string, unknown>;
type Channel = "facebook" | "instagram" | "tiktok";

interface DbResult {
  data: unknown;
  error: unknown;
}
type QueryKind = "maybeSingle" | "single" | "in" | "then";

interface Query {
  select: () => Query;
  eq: (column: string, value: unknown) => Query;
  in: (column: string, values: unknown[]) => Promise<DbResult>;
  order: () => Query;
  limit: () => Query;
  update: (payload: Row) => Query;
  maybeSingle: () => Promise<DbResult>;
  single: () => Promise<DbResult>;
  then: (
    onFulfilled: (value: DbResult) => unknown,
    onRejected?: (reason: unknown) => unknown
  ) => Promise<unknown>;
}

const WORKSPACE = "w-1";
const ITEM = "item-1";
const ACTOR = "u-reviewer";
const SIGNED_IMAGE_URL = "https://media.example.test/w-1/anh.jpg?token=chu-ky";

const scenario = {
  item: null as Row | null,
  variants: [] as Row[],
  approvals: {} as Record<string, Row | null>,
  connections: {} as Record<string, Row | null>,
  assets: {} as Record<string, Row | null>,
  reverseAssetsQueryOrder: false,
  claim: (): DbResult => ({
    data: [{ claim: "claimed", record_id: "rec-1", previous_post_id: null }],
    error: null,
  }),
  save: { data: { id: "rec-1" }, error: null } as DbResult,
  updates: [] as { payload: Row; filters: Row }[],
  itemUpdates: [] as { payload: Row; filters: Row }[],
  variantUpdates: [] as { payload: Row; filters: Row }[],
  queries: [] as string[],
  claimArgs: [] as Row[],
};

/** Trả kết quả theo bảng, giống các terminal của Supabase; update publish_records/content_items/variants thì ghi lại. */
function resolveTable(
  table: string,
  filters: Row,
  kind: QueryKind,
  payload: Row | null
): DbResult {
  scenario.queries.push(table);
  if (table === "content_items") {
    if (payload) {
      scenario.itemUpdates.push({ payload, filters: { ...filters } });
      return { data: null, error: null };
    }
    return { data: scenario.item, error: null };
  }
  if (table === "variants") {
    if (payload) {
      scenario.variantUpdates.push({ payload, filters: { ...filters } });
      return { data: null, error: null };
    }
    return { data: scenario.variants, error: null };
  }
  if (table === "approval_events") {
    return { data: scenario.approvals[String(filters.variant_id)] ?? null, error: null };
  }
  if (table === "channel_connections") {
    return { data: scenario.connections[String(filters.channel)] ?? null, error: null };
  }
  if (table === "assets") {
    if (kind === "in" && Array.isArray(filters.id)) {
      const rows = (filters.id as string[])
        .map((id): Row | null => {
          const row = scenario.assets[id];
          return row ? { id, ...row } : null;
        })
        .filter((row): row is Row => row !== null);
      return { data: scenario.reverseAssetsQueryOrder ? [...rows].reverse() : rows, error: null };
    }
    return { data: scenario.assets[String(filters.id)] ?? null, error: null };
  }
  if (table === "publish_records" && payload) {
    scenario.updates.push({ payload, filters: { ...filters } });
    return kind === "single" ? scenario.save : { data: null, error: null };
  }
  return { data: null, error: null };
}

/** Chain giả được cả await trực tiếp (then) lẫn .maybeSingle()/.single(). */
function createQuery(table: string): Query {
  const filters: Row = {};
  let payload: Row | null = null;
  const query: Query = {
    select: () => query,
    eq: (column, value) => {
      filters[column] = value;
      return query;
    },
    in: (column, values) => {
      filters[column] = values;
      return Promise.resolve(resolveTable(table, filters, "in", payload));
    },
    order: () => query,
    limit: () => query,
    update: (value) => {
      payload = value;
      return query;
    },
    maybeSingle: () => Promise.resolve(resolveTable(table, filters, "maybeSingle", payload)),
    single: () => Promise.resolve(resolveTable(table, filters, "single", payload)),
    then: (onFulfilled, onRejected) =>
      Promise.resolve(resolveTable(table, filters, "then", payload)).then(onFulfilled, onRejected),
  };
  return query;
}

function makeVariant(
  channel: Channel,
  options: { body?: string; hash?: string; status?: string; assetIds?: string[]; id?: string } = {}
): Row {
  const body = options.body ?? `Bài ${channel} của thương hiệu\n#mẫu`;
  const assetIds = options.assetIds ?? [`asset-${channel}`];
  const hashtags = ["#mẫu"];
  return {
    id: options.id ?? `var-${channel}`,
    workspace_id: WORKSPACE,
    content_item_id: ITEM,
    channel,
    status: options.status ?? "approved",
    content_hash: options.hash ?? contentHash(body, assetIds, hashtags),
    body,
    asset_ids: assetIds,
    hashtags,
  };
}

function setupApproved(variants: Row[]): Row[] {
  scenario.item = { id: ITEM, status: "approved" };
  scenario.variants = variants;
  scenario.approvals = Object.fromEntries(
    variants.map((variant): [string, Row] => [
      String(variant.id),
      { content_hash_snapshot: String(variant.content_hash) },
    ])
  );
  scenario.connections = {
    facebook: {
      page_id: "1010",
      ig_id: null,
      token_encrypted: "fb-enc",
      token_expires_at: null,
      status: "active",
    },
    instagram: {
      page_id: null,
      ig_id: "1784",
      token_encrypted: "ig-enc",
      token_expires_at: null,
      status: "active",
    },
  };
  scenario.assets = Object.fromEntries(
    variants.flatMap((variant) =>
      (variant.asset_ids as string[]).map((assetId): [string, Row] => [
        assetId,
        { storage_path: `${WORKSPACE}/${assetId}.jpg` },
      ])
    )
  );
  return variants;
}

beforeEach(() => {
  mockRequireMembership.mockReset();
  mockRequireMembership.mockResolvedValue({ role: "admin" });
  mockDecryptToken.mockReset();
  mockDecryptToken.mockImplementation((value: string) => `token-${value}`);
  mockValidateInstagramImage.mockReset();
  mockValidateInstagramImage.mockResolvedValue(undefined);
  mockSignedImageForPublish.mockReset();
  mockSignedImageForPublish.mockResolvedValue(SIGNED_IMAGE_URL);
  mockPublishFacebookPhoto.mockReset();
  mockPublishFacebookPhoto.mockResolvedValue({ platformPostId: "fb_post_1", photoId: "photo_1" });
  mockPublishFacebookMultiPhoto.mockReset();
  mockPublishFacebookMultiPhoto.mockResolvedValue({
    platformPostId: "fb_multi_1",
    photoIds: ["p1", "p2"],
  });
  mockPublishInstagramPhoto.mockReset();
  mockPublishInstagramPhoto.mockResolvedValue({
    platformPostId: "ig_media_1",
    containerId: "container_1",
  });
  mockPublishInstagramCarousel.mockReset();
  mockPublishInstagramCarousel.mockResolvedValue({
    platformPostId: "ig_carousel_1",
    containerId: "parent_1",
    childContainerIds: ["c1", "c2"],
  });

  scenario.item = null;
  scenario.variants = [];
  scenario.approvals = {};
  scenario.connections = {};
  scenario.assets = {};
  scenario.reverseAssetsQueryOrder = false;
  scenario.claim = () => ({
    data: [{ claim: "claimed", record_id: "rec-1", previous_post_id: null }],
    error: null,
  });
  scenario.save = { data: { id: "rec-1" }, error: null };
  scenario.updates = [];
  scenario.itemUpdates = [];
  scenario.variantUpdates = [];
  scenario.queries = [];
  scenario.claimArgs = [];
});

describe("publishApprovedItem — quyền và cổng chặn", () => {
  it("chặn người không đủ quyền trước khi đọc DB hay gọi Meta", async () => {
    setupApproved([makeVariant("facebook")]);
    mockRequireMembership.mockRejectedValueOnce(
      new ForbiddenError("Vai trò của bạn không đủ quyền thực hiện thao tác này")
    );

    await expect(publishApprovedItem(WORKSPACE, ITEM, "u-editor")).rejects.toThrow(
      "không đủ quyền"
    );

    expect(mockRequireMembership).toHaveBeenCalledWith("u-editor", WORKSPACE, ["admin"]);
    expect(scenario.queries).toEqual([]);
    expect(scenario.claimArgs).toEqual([]);
    expect(mockPublishFacebookPhoto).not.toHaveBeenCalled();
    expect(mockPublishInstagramPhoto).not.toHaveBeenCalled();
  });

  it("chặn khi bài chưa được duyệt", async () => {
    setupApproved([makeVariant("facebook")]);
    scenario.item = { id: ITEM, status: "draft" };

    await expect(publishApprovedItem(WORKSPACE, ITEM, ACTOR)).rejects.toBeInstanceOf(
      PublishGateError
    );
    expect(scenario.queries).toEqual(["content_items"]);
    expect(scenario.claimArgs).toEqual([]);
    expect(mockPublishFacebookPhoto).not.toHaveBeenCalled();
  });

  it("chặn khi nội dung đã đổi sau khi duyệt (content_hash không khớp)", async () => {
    const variant = makeVariant("facebook");
    setupApproved([variant]);
    variant.body = `${String(variant.body)} (sửa sau khi duyệt)`;

    await expect(publishApprovedItem(WORKSPACE, ITEM, ACTOR)).rejects.toBeInstanceOf(
      PublishGateError
    );
    expect(scenario.claimArgs).toEqual([]);
    expect(mockPublishFacebookPhoto).not.toHaveBeenCalled();
  });

  it("chặn khi bản ghi duyệt có hash khác bản đang đăng", async () => {
    const [variant] = setupApproved([makeVariant("facebook")]);
    scenario.approvals[String(variant.id)] = { content_hash_snapshot: "hash-cua-ban-khac" };

    await expect(publishApprovedItem(WORKSPACE, ITEM, ACTOR)).rejects.toBeInstanceOf(
      PublishGateError
    );
    expect(scenario.claimArgs).toEqual([]);
  });

  it("claim bị từ chối vì chưa duyệt (40001) và chưa kênh nào đăng thì ném cổng 409, không gọi Meta", async () => {
    setupApproved([makeVariant("facebook")]);
    scenario.claim = () => ({ data: null, error: { code: "40001", message: "not approved" } });

    await expect(publishApprovedItem(WORKSPACE, ITEM, ACTOR)).rejects.toBeInstanceOf(
      PublishGateError
    );

    expect(mockPublishFacebookPhoto).not.toHaveBeenCalled();
    expect(scenario.updates).toEqual([]);
  });

  it("claim bị từ chối vì unresolved checks (40001) thì báo đúng nguyên nhân cần duyệt lại", async () => {
    setupApproved([makeVariant("facebook")]);
    scenario.claim = () => ({ data: null, error: { code: "40001", message: "unresolved checks" } });

    await expect(publishApprovedItem(WORKSPACE, ITEM, ACTOR)).rejects.toThrow(
      "Bài còn điểm cần xem chưa được xác nhận. Hãy duyệt lại bài."
    );

    expect(mockPublishFacebookPhoto).not.toHaveBeenCalled();
    expect(scenario.updates).toEqual([]);
  });

  it("Facebook đã đăng xong rồi IG bị unresolved checks (40001) thì trả thông báo riêng ở kênh IG", async () => {
    setupApproved([makeVariant("facebook"), makeVariant("instagram")]);
    const claims: DbResult[] = [
      { data: [{ claim: "claimed", record_id: "rec-fb", previous_post_id: null }], error: null },
      { data: null, error: { code: "40001", message: "unresolved checks" } },
    ];
    scenario.claim = () => claims.shift() ?? { data: null, error: null };

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("partial");
    const instagram = result.channels.find((c) => c.channel === "instagram");
    expect(instagram?.status).toBe("failed");
    expect(instagram?.message).toBe("Bài còn điểm cần xem chưa được xác nhận. Hãy duyệt lại bài.");
    expect(mockPublishInstagramPhoto).not.toHaveBeenCalled();
  });

  it("Facebook đã đăng xong rồi IG bị cổng chặn (40001) thì trả Đăng một phần", async () => {
    setupApproved([makeVariant("facebook"), makeVariant("instagram")]);
    const claims: DbResult[] = [
      { data: [{ claim: "claimed", record_id: "rec-fb", previous_post_id: null }], error: null },
      { data: null, error: { code: "40001", message: "not approved" } },
    ];
    scenario.claim = () => claims.shift() ?? { data: null, error: null };

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("partial");
    expect(result.channels.find((c) => c.channel === "facebook")?.status).toBe("success");
    const instagram = result.channels.find((c) => c.channel === "instagram");
    expect(instagram?.status).toBe("failed");
    expect(instagram?.message).toMatch(/duyệt|thay đổi/i);
    expect(mockPublishFacebookPhoto).toHaveBeenCalledTimes(1);
    expect(mockPublishInstagramPhoto).not.toHaveBeenCalled();
  });

  it("đang có lượt đăng khác (race) thì báo bận, không gọi Meta", async () => {
    setupApproved([makeVariant("facebook")]);
    scenario.claim = () => ({
      data: [{ claim: "busy", record_id: "rec-1", previous_post_id: null }],
      error: null,
    });

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("failed");
    expect(result.channels[0].status).toBe("busy");
    expect(mockPublishFacebookPhoto).not.toHaveBeenCalled();
    expect(scenario.updates).toEqual([]);
  });
});

describe("publishApprovedItem — đăng thật qua connector giả", () => {
  it("đăng thành công cả Facebook và Instagram, lưu ID bài", async () => {
    const [fb, ig] = setupApproved([makeVariant("facebook"), makeVariant("instagram")]);

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("success");
    expect(result.channels.map((c) => [c.channel, c.status, c.postId])).toEqual([
      ["facebook", "success", "fb_post_1"],
      ["instagram", "success", "ig_media_1"],
    ]);
    expect(mockRequireMembership).toHaveBeenCalledWith(ACTOR, WORKSPACE, ["admin"]);
    expect(mockPublishFacebookPhoto).toHaveBeenCalledWith(
      expect.objectContaining({
        pageId: "1010",
        accessToken: "token-fb-enc",
        imageUrl: SIGNED_IMAGE_URL,
        caption: String(fb.body),
        version: "v27.0",
      })
    );
    expect(mockPublishInstagramPhoto).toHaveBeenCalledWith(
      expect.objectContaining({
        igId: "1784",
        accessToken: "token-ig-enc",
        imageUrl: SIGNED_IMAGE_URL,
        caption: String(ig.body),
        version: "v27.0",
      })
    );

    const saved = scenario.updates.filter((update) => update.payload.status === "success");
    expect(saved.map((update) => update.payload.platform_post_id)).toEqual([
      "fb_post_1",
      "ig_media_1",
    ]);
    // Khoá idempotency phải đúng công thức của claim_publish (migration 0006), nếu lệch là 22023.
    const expectedKey = createHash("sha256")
      .update(`${String(fb.id)}:${String(fb.content_hash)}:facebook`, "utf8")
      .digest("hex");
    expect(scenario.claimArgs[0]?.p_key).toBe(expectedKey);
  });

  it("thử lại bài đã đăng thì trả kết quả cũ, không gọi Meta lần hai", async () => {
    setupApproved([makeVariant("facebook"), makeVariant("instagram")]);
    scenario.claim = () => ({
      data: [{ claim: "success", record_id: "rec-old", previous_post_id: "fb_old_1" }],
      error: null,
    });

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("success");
    expect(result.channels.every((c) => c.postId === "fb_old_1")).toBe(true);
    expect(mockPublishFacebookPhoto).not.toHaveBeenCalled();
    expect(mockPublishInstagramPhoto).not.toHaveBeenCalled();
    expect(mockSignedImageForPublish).not.toHaveBeenCalled();
    expect(scenario.queries).not.toContain("channel_connections");
    expect(scenario.updates).toEqual([]);
  });

  it("một kênh bị Meta từ chối thì kênh kia vẫn đăng (Đăng một phần)", async () => {
    setupApproved([makeVariant("facebook"), makeVariant("instagram")]);
    const rejection = new MetaRejectionError(
      "instagram",
      400,
      "Instagram không nhận nội dung khi đăng bài (mã 400). Kiểm tra lại ảnh và nội dung bài."
    );
    mockPublishInstagramPhoto.mockRejectedValueOnce(rejection);

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("partial");
    expect(result.channels.find((c) => c.channel === "facebook")?.status).toBe("success");
    const instagram = result.channels.find((c) => c.channel === "instagram");
    expect(instagram?.status).toBe("failed");
    expect(instagram?.message).toBe(rejection.message);
    // Meta trả lời rõ thì ghi lỗi thật (không phải "unknown") để được phép thử lại.
    const failed = scenario.updates.find((update) => update.payload.status === "failed");
    expect(failed?.payload.error).toBe(rejection.message);
  });

  it("token hỏng thì kênh đó 'Lỗi – cần xử lý' và không gọi Meta", async () => {
    setupApproved([makeVariant("facebook"), makeVariant("instagram")]);
    scenario.connections.instagram = {
      page_id: null,
      ig_id: "1784",
      token_encrypted: "token-hong",
      token_expires_at: null,
      status: "active",
    };
    mockDecryptToken.mockImplementation((value: string) => {
      if (value === "token-hong") throw new Error("Unsupported state or unable to authenticate data");
      return `token-${value}`;
    });

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("partial");
    const instagram = result.channels.find((c) => c.channel === "instagram");
    expect(instagram?.status).toBe("failed");
    expect(instagram?.message).toMatch(/^Lỗi – cần xử lý: /);
    expect(mockPublishInstagramPhoto).not.toHaveBeenCalled();
    expect(scenario.updates.some((update) => update.payload.error === "unknown")).toBe(false);
  });

  it("ảnh Instagram sai quy cách bị chặn trước khi tạo container", async () => {
    setupApproved([makeVariant("instagram")]);
    mockValidateInstagramImage.mockRejectedValueOnce(
      new PublishImageError("Ảnh Instagram cần ở định dạng JPEG.")
    );

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("failed");
    expect(result.channels[0].message).toBe("Ảnh Instagram cần ở định dạng JPEG.");
    expect(mockValidateInstagramImage).toHaveBeenCalledWith(
      `${WORKSPACE}/asset-instagram.jpg`,
      WORKSPACE
    );
    expect(mockSignedImageForPublish).not.toHaveBeenCalled();
    expect(mockPublishInstagramPhoto).not.toHaveBeenCalled();
    const failed = scenario.updates.find((update) => update.payload.status === "failed");
    expect(failed?.payload.error).toBe("Ảnh Instagram cần ở định dạng JPEG.");
  });

  it("URL ký chưa mở được (HEAD khác 200) thì dừng trước Meta", async () => {
    setupApproved([makeVariant("facebook")]);
    mockSignedImageForPublish.mockRejectedValueOnce(
      new PublishImageError("Liên kết ảnh chưa mở được (cần HTTP 200).")
    );

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("failed");
    expect(result.channels[0].message).toBe("Liên kết ảnh chưa mở được (cần HTTP 200).");
    expect(mockPublishFacebookPhoto).not.toHaveBeenCalled();
  });

  it("Meta không trả lời rõ thì giữ 'unknown', lần sau không đăng lại", async () => {
    setupApproved([makeVariant("facebook")]);
    mockPublishFacebookPhoto.mockRejectedValueOnce(
      new MetaUnknownError(
        "facebook",
        "Chưa rõ Facebook đã đăng ảnh lên Page xong hay chưa (mất kết nối hoặc phản hồi không đọc được). Kiểm tra trên Facebook trước khi thử lại để tránh đăng trùng."
      )
    );
    const claims: DbResult[] = [
      { data: [{ claim: "claimed", record_id: "rec-1", previous_post_id: null }], error: null },
      // Lần sau DB trả "busy" vì bản ghi còn error = 'unknown' (migration 0006).
      { data: [{ claim: "busy", record_id: "rec-1", previous_post_id: null }], error: null },
    ];
    scenario.claim = () => claims.shift() ?? { data: null, error: null };

    const first = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(first.status).toBe("failed");
    expect(first.channels[0].status).toBe("failed");
    expect(first.channels[0].message).toBe(
      "Không rõ Meta đã nhận bài chưa. Cần đối soát trước khi thử lại."
    );
    const failed = scenario.updates.filter((update) => update.payload.status === "failed");
    expect(failed).toHaveLength(1);
    expect(failed[0]?.payload.error).toBe("unknown");
    expect(mockPublishFacebookPhoto).toHaveBeenCalledTimes(1);

    const second = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(second.status).toBe("failed");
    expect(second.channels[0].status).toBe("busy");
    expect(second.channels[0].message).toMatch(/đối soát/);
    expect(mockPublishFacebookPhoto).toHaveBeenCalledTimes(1);
    expect(scenario.updates).toHaveLength(1);
  });
});

describe("publishApprovedItem — nhiều ảnh (Facebook multi-photo & Instagram carousel)", () => {
  it("sắp lại ảnh đúng thứ tự variant.asset_ids dù SQL .in trả ngược thứ tự và gọi đúng adapter đa ảnh", async () => {
    const fbIds = ["fb-a", "fb-b", "fb-c"];
    const igIds = ["ig-1", "ig-2"];
    setupApproved([
      makeVariant("facebook", { assetIds: fbIds }),
      makeVariant("instagram", { assetIds: igIds }),
    ]);
    scenario.reverseAssetsQueryOrder = true;
    mockSignedImageForPublish.mockImplementation(async (storagePath: string) => `https://signed.test/${storagePath}`);

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("success");
    expect(result.channels.map((c) => [c.channel, c.status, c.postId])).toEqual([
      ["facebook", "success", "fb_multi_1"],
      ["instagram", "success", "ig_carousel_1"],
    ]);
    expect(mockPublishFacebookPhoto).not.toHaveBeenCalled();
    expect(mockPublishInstagramPhoto).not.toHaveBeenCalled();
    expect(mockPublishFacebookMultiPhoto).toHaveBeenCalledWith(
      expect.objectContaining({
        pageId: "1010",
        imageUrls: [
          `https://signed.test/${WORKSPACE}/fb-a.jpg`,
          `https://signed.test/${WORKSPACE}/fb-b.jpg`,
          `https://signed.test/${WORKSPACE}/fb-c.jpg`,
        ],
        onFinalPublishStart: expect.any(Function),
      }),
    );
    expect(mockPublishInstagramCarousel).toHaveBeenCalledWith(
      expect.objectContaining({
        igId: "1784",
        imageUrls: [
          `https://signed.test/${WORKSPACE}/ig-1.jpg`,
          `https://signed.test/${WORKSPACE}/ig-2.jpg`,
        ],
        onFinalPublishStart: expect.any(Function),
      }),
    );
    expect(mockValidateInstagramImage).toHaveBeenNthCalledWith(1, `${WORKSPACE}/ig-1.jpg`, WORKSPACE);
    expect(mockValidateInstagramImage).toHaveBeenNthCalledWith(2, `${WORKSPACE}/ig-2.jpg`, WORKSPACE);
  });

  it("ảnh Instagram thứ 3 sai quy cách → báo lỗi kèm 'Ảnh 3: ...' và không ký URL hay gọi Meta", async () => {
    setupApproved([makeVariant("instagram", { assetIds: ["ig-1", "ig-2", "ig-3"] })]);
    mockValidateInstagramImage
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new PublishImageError("Ảnh Instagram cần ở định dạng JPEG."));

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("failed");
    expect(result.channels[0].message).toBe("Ảnh 3: Ảnh Instagram cần ở định dạng JPEG.");
    expect(mockSignedImageForPublish).not.toHaveBeenCalled();
    expect(mockPublishInstagramCarousel).not.toHaveBeenCalled();
  });

  it("lỗi giữa chừng TRƯỚC onFinalPublishStart (bài chưa công khai) → KHÔNG ghi 'unknown' để thử lại ngay", async () => {
    setupApproved([makeVariant("facebook", { assetIds: ["fb-1", "fb-2"] })]);
    mockPublishFacebookMultiPhoto.mockRejectedValueOnce(
      new MetaUnknownError("facebook", "Mất mạng khi tải ảnh 2"),
    );

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("failed");
    const failed = scenario.updates.find((u) => u.payload.status === "failed");
    expect(failed?.payload.error).not.toBe("unknown");
    expect(failed?.payload.error).toBe("Không đăng được lên kênh. Kiểm tra kết nối và thử lại.");
  });

  it("lỗi mạng/parse SAU onFinalPublishStart (đúng bước /feed hoặc /media_publish) → ghi 'unknown' chặn đăng trùng", async () => {
    setupApproved([makeVariant("instagram", { assetIds: ["ig-1", "ig-2"] })]);
    mockPublishInstagramCarousel.mockImplementationOnce(
      async (input: { onFinalPublishStart?: () => void }) => {
        input.onFinalPublishStart?.();
        throw new MetaUnknownError("instagram", "Timeout khi gọi media_publish");
      },
    );

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("failed");
    expect(result.channels[0].message).toBe(
      "Không rõ Meta đã nhận bài chưa. Cần đối soát trước khi thử lại.",
    );
    const failed = scenario.updates.find((u) => u.payload.status === "failed");
    expect(failed?.payload.error).toBe("unknown");
  });
});

describe("publishApprovedItem — rẽ nhánh video (Facebook video & Instagram Reels)", () => {
  it("đăng bài 1 video rẽ nhánh sang publishFacebookVideo và publishInstagramReel, bỏ qua validateInstagramImage", async () => {
    const fb = makeVariant("facebook", { assetIds: ["vid-1"] });
    const ig = makeVariant("instagram", { assetIds: ["vid-1"] });
    setupApproved([fb, ig]);
    scenario.assets["vid-1"] = {
      id: "vid-1",
      storage_path: `${WORKSPACE}/vid-1.mp4`,
      kind: "video",
      mime_type: "video/mp4",
      duration_seconds: 18,
      size_bytes: 5 * 1024 * 1024,
    };
    mockSignedMediaForPublish.mockResolvedValue("https://signed.example.test/vid-1.mp4");
    mockPublishFacebookVideo.mockResolvedValue({ platformPostId: "fb_vid_1", videoId: "fb_vid_1" });
    mockPublishInstagramReel.mockResolvedValue({ platformPostId: "ig_reel_1", containerId: "ig_c_1" });

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("success");
    expect(result.channels.map((c) => [c.channel, c.status, c.postId])).toEqual([
      ["facebook", "success", "fb_vid_1"],
      ["instagram", "success", "ig_reel_1"],
    ]);
    expect(mockValidateInstagramImage).not.toHaveBeenCalled();
    expect(mockPublishFacebookPhoto).not.toHaveBeenCalled();
    expect(mockPublishInstagramPhoto).not.toHaveBeenCalled();
    expect(mockPublishFacebookVideo).toHaveBeenCalledWith(
      expect.objectContaining({
        pageId: "1010",
        videoUrl: "https://signed.example.test/vid-1.mp4",
        caption: String(fb.body),
      }),
    );
    expect(mockPublishInstagramReel).toHaveBeenCalledWith(
      expect.objectContaining({
        igId: "1784",
        videoUrl: "https://signed.example.test/vid-1.mp4",
        caption: String(ig.body),
      }),
    );
  });

  it("chặn đăng nếu variant trộn ảnh và video trước khi gọi Meta", async () => {
    const fb = makeVariant("facebook", { assetIds: ["img-1", "vid-1"] });
    setupApproved([fb]);
    scenario.assets["img-1"] = {
      id: "img-1",
      storage_path: `${WORKSPACE}/img-1.jpg`,
      kind: "edited",
      mime_type: "image/jpeg",
    };
    scenario.assets["vid-1"] = {
      id: "vid-1",
      storage_path: `${WORKSPACE}/vid-1.mp4`,
      kind: "video",
      mime_type: "video/mp4",
    };

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("failed");
    expect(result.channels[0].message).toMatch(/Không thể trộn ảnh và video/);
    expect(mockPublishFacebookVideo).not.toHaveBeenCalled();
    expect(mockPublishFacebookMultiPhoto).not.toHaveBeenCalled();
  });

  it("reviewer thứ hai trong cùng thương hiệu dùng được kết nối TikTok của thương hiệu để đăng", async () => {
    const SECOND_REVIEWER = "u-reviewer-tuan";
    const tt = makeVariant("tiktok", { assetIds: ["vid-tt-1"] });
    setupApproved([tt]);
    scenario.connections.tiktok = {
      id: "conn-tt-workspace",
      open_id: "open-long-1",
      token_encrypted: "enc-tiktok-ws",
      token_expires_at: "2099-01-01T00:00:00.000Z",
      refresh_token_encrypted: "enc-refresh-ws",
      refresh_token_expires_at: "2099-01-01T00:00:00.000Z",
      status: "active",
    };
    scenario.assets["vid-tt-1"] = {
      id: "vid-tt-1",
      storage_path: `${WORKSPACE}/vid-tt-1.mp4`,
      kind: "video",
      mime_type: "video/mp4",
      duration_seconds: 20,
      size_bytes: 4 * 1024 * 1024,
    };
    mockSignedMediaForPublish.mockResolvedValue("https://signed.example.test/vid-tt-1.mp4");
    mockEnsureValidTikTokAccessToken.mockResolvedValue({ accessToken: "act-ws", refreshed: false });
    mockPublishTikTokVideo.mockResolvedValue({
      outcome: "complete",
      publishId: "pub_ws_1",
      platformPostId: "pub_ws_1",
      privacyLevel: "SELF_ONLY",
      sandboxOnly: true,
      hasPublicLink: false,
    });

    const result = await publishApprovedItem(WORKSPACE, ITEM, SECOND_REVIEWER, {
      tiktokPrivacyLevel: "SELF_ONLY",
    });

    expect(mockRequireMembership).toHaveBeenCalledWith(SECOND_REVIEWER, WORKSPACE, ["admin"]);
    expect(mockEnsureValidTikTokAccessToken).toHaveBeenCalledWith(
      db,
      WORKSPACE,
      expect.objectContaining({ id: "conn-tt-workspace", open_id: "open-long-1" }),
    );
    expect(result.status).toBe("success");
    expect(result.channels).toEqual([
      expect.objectContaining({
        channel: "tiktok",
        status: "success",
        postId: "pub_ws_1",
        publishId: "pub_ws_1",
        privacyLevel: "SELF_ONLY",
      }),
    ]);
  });

  it("router TikTok chọn publishTikTokPhotos cho bài ảnh (dùng URL proxy đã ký) và publishTikTokVideo cho bài video", async () => {
    const ttPhoto = makeVariant("tiktok", { assetIds: ["img-tt-1", "img-tt-2"] });
    setupApproved([ttPhoto]);
    scenario.connections.tiktok = {
      id: "conn-tt-workspace",
      open_id: "open-long-1",
      token_encrypted: "enc-tiktok-ws",
      token_expires_at: "2099-01-01T00:00:00.000Z",
      refresh_token_encrypted: "enc-refresh-ws",
      refresh_token_expires_at: "2099-01-01T00:00:00.000Z",
      status: "active",
    };
    scenario.assets["img-tt-1"] = {
      id: "img-tt-1",
      storage_path: `${WORKSPACE}/img-tt-1.jpg`,
      kind: "edited",
      mime_type: "image/jpeg",
    };
    scenario.assets["img-tt-2"] = {
      id: "img-tt-2",
      storage_path: `${WORKSPACE}/img-tt-2.jpg`,
      kind: "edited",
      mime_type: "image/jpeg",
    };
    mockEnsureValidTikTokAccessToken.mockResolvedValue({ accessToken: "act-ws", refreshed: false });
    mockPublishTikTokPhotos.mockResolvedValue({
      outcome: "complete",
      publishId: "p_pub_photo_9",
      platformPostId: "p_pub_photo_9",
      privacyLevel: "SELF_ONLY",
      sandboxOnly: true,
      hasPublicLink: false,
    });

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR, {
      tiktokPrivacyLevel: "SELF_ONLY",
    });

    expect(result.status).toBe("success");
    expect(mockPublishTikTokVideo).not.toHaveBeenCalled();
    expect(mockPublishTikTokPhotos).toHaveBeenCalledTimes(1);
    expect(mockPublishTikTokPhotos).toHaveBeenCalledWith(
      expect.objectContaining({
        accessToken: "act-ws",
        caption: String(ttPhoto.body),
        requestedPrivacyLevel: "SELF_ONLY",
        photoUrls: [
          "https://post-pilot-azure-ten.vercel.app/api/tiktok-media/signed-tok.sig/0",
          "https://post-pilot-azure-ten.vercel.app/api/tiktok-media/signed-tok.sig/1",
        ],
      }),
    );
    expect(result.channels).toEqual([
      expect.objectContaining({
        channel: "tiktok",
        status: "success",
        postId: "p_pub_photo_9",
        publishId: "p_pub_photo_9",
        privacyLevel: "SELF_ONLY",
      }),
    ]);
  });
});

describe("publishApprovedItem — đồng bộ trạng thái content_items và variants khi Đăng ngay từ approved", () => {
  it("tất cả kênh thành công -> cập nhật variants và content_items sang published; bấm đăng lần 2 bị chặn", async () => {
    const [fb, ig] = setupApproved([makeVariant("facebook"), makeVariant("instagram")]);

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("success");
    expect(scenario.variantUpdates).toEqual([
      expect.objectContaining({
        filters: { id: fb.id, workspace_id: WORKSPACE },
        payload: expect.objectContaining({ status: "published" }),
      }),
      expect.objectContaining({
        filters: { id: ig.id, workspace_id: WORKSPACE },
        payload: expect.objectContaining({ status: "published" }),
      }),
    ]);
    expect(scenario.itemUpdates).toEqual([
      expect.objectContaining({
        filters: { id: ITEM, workspace_id: WORKSPACE },
        payload: expect.objectContaining({ status: "published" }),
      }),
    ]);

    // Giả lập DB đã lưu status = 'published', bấm Đăng ngay lần nữa phải bị chặn trước khi claim_publish hay gọi Meta
    scenario.item = { id: ITEM, status: "published" };
    scenario.claimArgs = [];
    mockPublishFacebookPhoto.mockClear();
    mockPublishInstagramPhoto.mockClear();

    await expect(publishApprovedItem(WORKSPACE, ITEM, ACTOR)).rejects.toThrow(
      "Bài đã được đăng, không thể đăng lại.",
    );
    expect(scenario.claimArgs).toEqual([]);
    expect(mockPublishFacebookPhoto).not.toHaveBeenCalled();
    expect(mockPublishInstagramPhoto).not.toHaveBeenCalled();
  });

  it("đăng một phần (FB thành công, IG lỗi) -> variant FB published, IG error, content_items error", async () => {
    const [fb, ig] = setupApproved([makeVariant("facebook"), makeVariant("instagram")]);
    mockPublishInstagramPhoto.mockRejectedValueOnce(
      new MetaRejectionError("instagram", 400, "Instagram từ chối nội dung."),
    );

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("partial");
    expect(scenario.variantUpdates).toEqual([
      expect.objectContaining({
        filters: { id: fb.id, workspace_id: WORKSPACE },
        payload: expect.objectContaining({ status: "published" }),
      }),
      expect.objectContaining({
        filters: { id: ig.id, workspace_id: WORKSPACE },
        payload: expect.objectContaining({ status: "error" }),
      }),
    ]);
    expect(scenario.itemUpdates).toEqual([
      expect.objectContaining({
        filters: { id: ITEM, workspace_id: WORKSPACE },
        payload: expect.objectContaining({ status: "error" }),
      }),
    ]);
  });

  it("tất cả kênh lỗi -> variants và content_items chuyển sang error", async () => {
    const [fb] = setupApproved([makeVariant("facebook")]);
    mockPublishFacebookPhoto.mockRejectedValueOnce(
      new MetaRejectionError("facebook", 400, "Facebook từ chối bài."),
    );

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("failed");
    expect(scenario.variantUpdates).toEqual([
      expect.objectContaining({
        filters: { id: fb.id, workspace_id: WORKSPACE },
        payload: expect.objectContaining({ status: "error" }),
      }),
    ]);
    expect(scenario.itemUpdates).toEqual([
      expect.objectContaining({
        filters: { id: ITEM, workspace_id: WORKSPACE },
        payload: expect.objectContaining({ status: "error" }),
      }),
    ]);
  });

  it("có kênh đang xử lý (busy) -> variant và content_items chuyển sang publishing", async () => {
    const [fb, ig] = setupApproved([makeVariant("facebook"), makeVariant("instagram")]);
    const claims: DbResult[] = [
      { data: [{ claim: "claimed", record_id: "rec-fb", previous_post_id: null }], error: null },
      { data: [{ claim: "busy", record_id: "rec-ig", previous_post_id: null }], error: null },
    ];
    scenario.claim = () => claims.shift() ?? { data: null, error: null };

    const result = await publishApprovedItem(WORKSPACE, ITEM, ACTOR);

    expect(result.status).toBe("partial");
    expect(scenario.variantUpdates).toEqual([
      expect.objectContaining({
        filters: { id: fb.id, workspace_id: WORKSPACE },
        payload: expect.objectContaining({ status: "published" }),
      }),
      expect.objectContaining({
        filters: { id: ig.id, workspace_id: WORKSPACE },
        payload: expect.objectContaining({ status: "publishing" }),
      }),
    ]);
    expect(scenario.itemUpdates).toEqual([
      expect.objectContaining({
        filters: { id: ITEM, workspace_id: WORKSPACE },
        payload: expect.objectContaining({ status: "publishing" }),
      }),
    ]);
  });
});
