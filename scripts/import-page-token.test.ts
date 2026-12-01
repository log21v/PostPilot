import { describe, expect, it, vi } from "vitest";

// Script import crypto.ts (có "server-only"); test chạy ngoài Next nên phải thay module rỗng.
vi.mock("server-only", () => ({}));

import {
  ANONYMOUS_ACCOUNT_NAME,
  ECOMDY_ACCOUNT_NAME,
  ImportPageTokenError,
  buildChannelRows,
  importPageToken,
  readImportConfig,
  resolveAccountName,
  safeErrorMessage,
  upsertChannelConnection,
} from "./import-page-token.mjs";

type Row = Record<string, unknown>;

const SECRET_TOKEN = "EAAG_demo_token_khong_phai_token_that";
const ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");

const ENV = {
  META_PAGE_TOKEN: SECRET_TOKEN,
  PUBLISH_WORKSPACE_SLUG: "nang-san-truong-studio",
  META_PAGE_ID: "111222333444555",
  META_IG_ID: "17841400000000000",
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-fake",
  TOKEN_ENCRYPTION_KEY: ENCRYPTION_KEY,
};

/** DB giả tối thiểu: đủ chuỗi select/eq/order/limit/maybeSingle/update/insert của supabase-js. */
function createFakeSupabase(
  seed: {
    workspaces?: Row[];
    channel_connections?: Row[];
    /** Lỗi giả theo khóa "bảng:thao tác", dùng để kiểm tra script không in raw lỗi DB. */
    errors?: Record<string, Row>;
  } = {}
) {
  const tables: Record<string, Row[]> = {
    workspaces: [...(seed.workspaces ?? [])],
    channel_connections: [...(seed.channel_connections ?? [])],
  };
  const errors = seed.errors ?? {};
  const calls: string[] = [];
  let nextId = 1;

  function from(table: string) {
    const filters: Array<[string, unknown]> = [];
    let pending: { mode: "update" | "insert"; payload: Row } | null = null;
    let limitCount: number | null = null;

    const matches = () =>
      (tables[table] ?? []).filter((row) => filters.every(([column, value]) => row[column] === value));

    const execSelect = (single: boolean) => {
      if (errors[`${table}:select`]) return { data: null, error: errors[`${table}:select`] };
      const found = matches();
      const sliced = limitCount === null ? found : found.slice(0, limitCount);
      return { data: single ? (sliced[0] ?? null) : sliced, error: null };
    };

    const exec = (single: boolean) => {
      const op = pending;
      if (!op) return execSelect(single);
      calls.push(`${table}:${op.mode}`);
      if (errors[`${table}:${op.mode}`]) return { data: null, error: errors[`${table}:${op.mode}`] };
      const found = matches();
      if (op.mode === "update") {
        for (const row of found) Object.assign(row, op.payload);
        return { data: null, error: null };
      }
      const inserted = { id: `fake-${nextId++}`, created_at: "2026-12-01T00:00:00.000Z", ...op.payload };
      (tables[table] ??= []).push(inserted);
      return { data: single ? inserted : null, error: null };
    };

    const api = {
      select: () => api,
      eq: (column: string, value: unknown) => {
        filters.push([column, value]);
        return api;
      },
      order: () => api,
      limit: (count: number) => {
        limitCount = count;
        return api;
      },
      update: (payload: Row) => {
        pending = { mode: "update", payload };
        return api;
      },
      insert: (payload: Row) => {
        pending = { mode: "insert", payload };
        return api;
      },
      maybeSingle: async () => exec(true),
      then: (resolve: (value: unknown) => unknown) => resolve(exec(false)),
    };

    return api;
  }

  return { client: { from }, tables, calls };
}

function fakeEncrypt() {
  return "v1:iv_gia:tag_gia:cipher_gia";
}

describe("readImportConfig", () => {
  it("đọc đủ biến môi trường và cắt khoảng trắng", () => {
    const config = readImportConfig({ ...ENV, META_PAGE_TOKEN: `  ${SECRET_TOKEN}  ` });
    expect(config.pageToken).toBe(SECRET_TOKEN);
    expect(config.workspaceSlug).toBe("nang-san-truong-studio");
    expect(config.pageId).toBe("111222333444555");
    expect(config.igId).toBe("17841400000000000");
    expect(config.supabaseUrl).toBe("https://example.supabase.co");
    expect(config.encryptionKey).toBe(ENCRYPTION_KEY);
  });

  it("nhận SUPABASE_URL khi thiếu NEXT_PUBLIC_SUPABASE_URL", () => {
    const { NEXT_PUBLIC_SUPABASE_URL, ...rest } = ENV;
    void NEXT_PUBLIC_SUPABASE_URL;
    const config = readImportConfig({ ...rest, SUPABASE_URL: "https://fallback.supabase.co" });
    expect(config.supabaseUrl).toBe("https://fallback.supabase.co");
  });

  it("báo tên biến thiếu, không in giá trị bí mật", () => {
    const { META_PAGE_ID, ...thieuPageId } = ENV;
    void META_PAGE_ID;
    expect(() => readImportConfig(thieuPageId)).toThrow(/META_PAGE_ID/);

    const { PUBLISH_WORKSPACE_SLUG, ...thieuSlug } = ENV;
    void PUBLISH_WORKSPACE_SLUG;
    let message = "";
    try {
      readImportConfig(thieuSlug);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain("PUBLISH_WORKSPACE_SLUG");
    expect(message).not.toContain(SECRET_TOKEN);
    expect(message).not.toContain(ENCRYPTION_KEY);
  });

  it("biến riêng của script không trỏ sang .env.example, biến cấu hình thì có", () => {
    const { META_PAGE_TOKEN, ...thieuToken } = ENV;
    void META_PAGE_TOKEN;
    let tokenMessage = "";
    try {
      readImportConfig(thieuToken);
    } catch (error) {
      tokenMessage = error instanceof Error ? error.message : String(error);
    }
    expect(tokenMessage).toContain("META_PAGE_TOKEN");
    expect(tokenMessage).toContain("môi trường của tiến trình");
    expect(tokenMessage).not.toContain(".env.example");
    expect(tokenMessage).not.toContain(SECRET_TOKEN);

    const { TOKEN_ENCRYPTION_KEY, ...thieuKhoa } = ENV;
    void TOKEN_ENCRYPTION_KEY;
    let keyMessage = "";
    try {
      readImportConfig(thieuKhoa);
    } catch (error) {
      keyMessage = error instanceof Error ? error.message : String(error);
    }
    expect(keyMessage).toContain("TOKEN_ENCRYPTION_KEY");
    expect(keyMessage).toContain(".env.example");
    expect(keyMessage).not.toContain(ENCRYPTION_KEY);
  });
});

describe("resolveAccountName", () => {
  it("workspace ecomdy-demo dùng tên demo, không dùng tên ẩn danh", () => {
    expect(resolveAccountName("ecomdy-demo")).toBe("Ecomdy (demo)");
    expect(resolveAccountName("ecomdy-demo")).toBe(ECOMDY_ACCOUNT_NAME);
  });

  it("các workspace còn lại dùng tên hiển thị ẩn danh", () => {
    expect(resolveAccountName("nang-san-truong-studio")).toBe("Nắng Sân Trường Studio");
    expect(resolveAccountName("nang-san-truong-studio")).toBe(ANONYMOUS_ACCOUNT_NAME);
    expect(resolveAccountName("slug-khac")).toBe(ANONYMOUS_ACCOUNT_NAME);
  });
});

describe("buildChannelRows", () => {
  it("tách 2 dòng facebook và instagram, mỗi dòng đúng ID của kênh", () => {
    const rows = buildChannelRows({ pageId: "page-1", igId: "ig-1" });
    expect(rows).toEqual([
      { channel: "facebook", page_id: "page-1", ig_id: null },
      { channel: "instagram", page_id: null, ig_id: "ig-1" },
    ]);
  });
});

describe("upsertChannelConnection", () => {
  it("thêm mới khi chưa có dòng, trạng thái active, không lưu token gốc", async () => {
    const db = createFakeSupabase();
    const result = await upsertChannelConnection({
      supabase: db.client,
      workspaceId: "ws-1",
      channel: "facebook",
      pageId: "page-1",
      igId: null,
      accountName: ANONYMOUS_ACCOUNT_NAME,
      tokenEncrypted: fakeEncrypt(),
      now: "2026-12-01T09:00:00.000Z",
    });

    expect(result).toMatchObject({ channel: "facebook", action: "inserted" });
    expect(db.calls).toContain("channel_connections:insert");
    expect(db.tables.channel_connections).toHaveLength(1);
    const row = db.tables.channel_connections[0];
    expect(row).toMatchObject({
      workspace_id: "ws-1",
      channel: "facebook",
      page_id: "page-1",
      ig_id: null,
      account_name: "Nắng Sân Trường Studio",
      token_encrypted: "v1:iv_gia:tag_gia:cipher_gia",
      status: "active",
      updated_at: "2026-12-01T09:00:00.000Z",
    });
    expect(JSON.stringify(row)).not.toContain(SECRET_TOKEN);
  });

  it("cập nhật dòng cũ theo workspace + channel, không thêm dòng mới", async () => {
    const db = createFakeSupabase({
      channel_connections: [
        {
          id: "cc-cu",
          workspace_id: "ws-1",
          channel: "instagram",
          page_id: null,
          ig_id: "ig-cu",
          account_name: "",
          token_encrypted: "v1:cu",
          status: "revoked",
          created_at: "2026-11-01T00:00:00.000Z",
          updated_at: "2026-11-01T00:00:00.000Z",
        },
      ],
    });

    const result = await upsertChannelConnection({
      supabase: db.client,
      workspaceId: "ws-1",
      channel: "instagram",
      pageId: null,
      igId: "ig-moi",
      accountName: ANONYMOUS_ACCOUNT_NAME,
      tokenEncrypted: "v1:moi",
      now: "2026-12-01T09:00:00.000Z",
    });

    expect(result).toMatchObject({ channel: "instagram", action: "updated", id: "cc-cu" });
    expect(db.calls).toContain("channel_connections:update");
    expect(db.tables.channel_connections).toHaveLength(1);
    expect(db.tables.channel_connections[0]).toMatchObject({
      id: "cc-cu",
      ig_id: "ig-moi",
      token_encrypted: "v1:moi",
      status: "active",
      updated_at: "2026-12-01T09:00:00.000Z",
    });
  });

  it("từ chối kênh lạ và token rỗng", async () => {
    const db = createFakeSupabase();
    await expect(
      upsertChannelConnection({
        supabase: db.client,
        workspaceId: "ws-1",
        channel: "tiktok" as "facebook",
        pageId: null,
        igId: null,
        accountName: ANONYMOUS_ACCOUNT_NAME,
        tokenEncrypted: "v1:x",
        now: "2026-12-01T09:00:00.000Z",
      })
    ).rejects.toThrow(/Kênh không hợp lệ/);

    await expect(
      upsertChannelConnection({
        supabase: db.client,
        workspaceId: "ws-1",
        channel: "facebook",
        pageId: null,
        igId: null,
        accountName: ANONYMOUS_ACCOUNT_NAME,
        tokenEncrypted: "",
        now: "2026-12-01T09:00:00.000Z",
      })
    ).rejects.toThrow(/rỗng/);
  });
});

describe("importPageToken", () => {
  it("tìm workspace theo slug rồi ghi 2 kênh riêng, mã hóa trước khi lưu", async () => {
    const db = createFakeSupabase({
      workspaces: [{ id: "ws-1", name: "Tên hiển thị", slug: "nang-san-truong-studio" }],
    });

    const { workspace, results } = await importPageToken({
      supabase: db.client,
      config: readImportConfig(ENV),
      encrypt: fakeEncrypt,
      now: "2026-12-01T09:00:00.000Z",
    });

    expect(workspace).toEqual({ id: "ws-1", slug: "nang-san-truong-studio", name: "Tên hiển thị" });
    expect(results.map((r: { channel: string }) => r.channel)).toEqual(["facebook", "instagram"]);

    const rows = db.tables.channel_connections;
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.channel)).toEqual(["facebook", "instagram"]);
    expect(rows[0]).toMatchObject({ page_id: "111222333444555", ig_id: null });
    expect(rows[1]).toMatchObject({ page_id: null, ig_id: "17841400000000000" });
    for (const row of rows) {
      expect(row.account_name).toBe("Nắng Sân Trường Studio");
      expect(row.status).toBe("active");
      expect(row.token_encrypted).toBe("v1:iv_gia:tag_gia:cipher_gia");
      expect(JSON.stringify(row)).not.toContain(SECRET_TOKEN);
    }
  });

  it("workspace ecomdy-demo ghi tên demo, không lấy name trong DB", async () => {
    const db = createFakeSupabase({
      workspaces: [{ id: "ws-2", name: "Tên thật của studio trong DB", slug: "ecomdy-demo" }],
    });

    await importPageToken({
      supabase: db.client,
      config: readImportConfig({ ...ENV, PUBLISH_WORKSPACE_SLUG: "ecomdy-demo" }),
      encrypt: fakeEncrypt,
    });

    expect(db.tables.channel_connections).toHaveLength(2);
    for (const row of db.tables.channel_connections) {
      expect(row.account_name).toBe("Ecomdy (demo)");
    }
    expect(JSON.stringify(db.tables.channel_connections)).not.toContain("Tên thật của studio trong DB");
  });

  it("chạy 2 lần không tạo dòng trùng", async () => {
    const db = createFakeSupabase({
      workspaces: [{ id: "ws-1", name: "Tên hiển thị", slug: "nang-san-truong-studio" }],
    });
    const config = readImportConfig(ENV);

    await importPageToken({ supabase: db.client, config, encrypt: fakeEncrypt });
    const second = await importPageToken({ supabase: db.client, config, encrypt: fakeEncrypt });

    expect(db.tables.channel_connections).toHaveLength(2);
    expect(second.results.every((r: { action: string }) => r.action === "updated")).toBe(true);
  });

  it("báo lỗi rõ khi không có workspace khớp slug", async () => {
    const db = createFakeSupabase({ workspaces: [{ id: "ws-khac", name: "Khác", slug: "khac" }] });
    await expect(
      importPageToken({ supabase: db.client, config: readImportConfig(ENV), encrypt: fakeEncrypt })
    ).rejects.toThrow(/Không tìm thấy workspace/);
    expect(db.tables.channel_connections).toHaveLength(0);
  });
});

describe("không rò token khi lỗi DB", () => {
  const leakedError = {
    code: "23505",
    message: `duplicate key value violates unique constraint (token_encrypted=${SECRET_TOKEN})`,
    details: `Key (token_encrypted)=(${SECRET_TOKEN}) already exists.`,
    hint: `token ${SECRET_TOKEN}`,
  };

  function captureMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
  }

  it("lỗi khi đọc channel_connections chỉ còn bước làm và mã lỗi", async () => {
    const db = createFakeSupabase({ errors: { "channel_connections:select": leakedError } });
    const error = await upsertChannelConnection({
      supabase: db.client,
      workspaceId: "ws-1",
      channel: "facebook",
      pageId: "page-1",
      igId: null,
      accountName: ANONYMOUS_ACCOUNT_NAME,
      tokenEncrypted: "v1:iv:tag:cipher",
      now: "2026-12-01T09:00:00.000Z",
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ImportPageTokenError);
    const message = captureMessage(error);
    expect(message).toContain("Không đọc được channel_connections (facebook)");
    expect(message).toContain("mã lỗi 23505");
    expect(message).not.toContain(SECRET_TOKEN);
    expect(message).not.toContain("token_encrypted");
    expect(message).not.toContain("Key (");
  });

  it("lỗi khi thêm mới cũng không in payload", async () => {
    const db = createFakeSupabase({ errors: { "channel_connections:insert": leakedError } });
    const error = await upsertChannelConnection({
      supabase: db.client,
      workspaceId: "ws-1",
      channel: "instagram",
      pageId: null,
      igId: "ig-1",
      accountName: ANONYMOUS_ACCOUNT_NAME,
      tokenEncrypted: "v1:iv:tag:cipher",
      now: "2026-12-01T09:00:00.000Z",
    }).catch((caught: unknown) => caught);

    const message = safeErrorMessage(error);
    expect(message).toContain("Không thêm được channel_connections (instagram)");
    expect(message).not.toContain(SECRET_TOKEN);
    expect(message).not.toContain("v1:iv:tag:cipher");
  });

  it("safeErrorMessage thay lỗi lạ bằng câu chung, không lấy message gốc", () => {
    const raw = new Error(`insert failed: token_encrypted v1:x ${SECRET_TOKEN}`);
    const message = safeErrorMessage(raw);
    expect(message).not.toContain(SECRET_TOKEN);
    expect(message).not.toContain("v1:x");
    expect(message).toContain("Không in chi tiết");
  });

  it("safeErrorMessage giữ nguyên câu lỗi do script tự tạo", () => {
    const error = new ImportPageTokenError("Thiếu biến môi trường META_PAGE_ID. Xem .env.example.");
    expect(safeErrorMessage(error)).toBe("Thiếu biến môi trường META_PAGE_ID. Xem .env.example.");
  });

  it("nhánh in lỗi của CLI không in token ra màn hình", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const db = createFakeSupabase({
      workspaces: [{ id: "ws-1", name: "Tên hiển thị", slug: "nang-san-truong-studio" }],
      errors: { "channel_connections:insert": leakedError },
    });

    await importPageToken({
      supabase: db.client,
      config: readImportConfig(ENV),
      encrypt: fakeEncrypt,
    }).catch((error: unknown) => {
      // giống hệt nhánh catch của CLI
      console.error(safeErrorMessage(error));
    });

    const printed = spy.mock.calls.map((call) => call.join(" ")).join(" ");
    spy.mockRestore();

    expect(printed).toContain("Không thêm được channel_connections (facebook)");
    expect(printed).not.toContain(SECRET_TOKEN);
    expect(printed).not.toContain("v1:iv_gia:tag_gia:cipher_gia");
    expect(db.tables.channel_connections).toHaveLength(0);
  });
});
