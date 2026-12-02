// Người giữ: Ngân (việc N4 + C15, nhánh feat/c15-publish). Script chạy tay, KHÔNG nằm trong npm test.
// Nhập Page token của Meta vào bảng channel_connections: 2 dòng riêng cho facebook và instagram.
// Token CHỈ đọc từ process.env của đúng phiên chạy: không ghi ra .env.local, không ghi ra file,
// không in token hay biến môi trường ra màn hình. Không ghi token vào lịch sử lệnh.
//
// Chạy (Node 24, từ thư mục repo):
//   node --conditions=react-server --env-file=.env.local scripts/import-page-token.mjs
//   node --conditions=react-server --env-file=.env.local scripts/import-page-token.mjs --giup
//
// .env.local chỉ chứa cấu hình Supabase + khóa mã hóa (NEXT_PUBLIC_SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY, TOKEN_ENCRYPTION_KEY). META_PAGE_TOKEN không đặt trong .env.local:
// người chạy tự cấp token cho môi trường của tiến trình trong phiên đó (không hướng dẫn gõ token
// vào lệnh vì sẽ nằm lại trong lịch sử shell).
//
// Biến môi trường bắt buộc:
//   META_PAGE_TOKEN            token của Page, chỉ sống trong phiên chạy
//   PUBLISH_WORKSPACE_SLUG     slug thương hiệu cần gắn kênh
//   META_PAGE_ID               ID Page Facebook
//   META_IG_ID                 ID tài khoản Instagram doanh nghiệp
//   NEXT_PUBLIC_SUPABASE_URL   (hoặc SUPABASE_URL)
//   SUPABASE_SERVICE_ROLE_KEY
//   TOKEN_ENCRYPTION_KEY
//
// Chạy lại nhiều lần được: schema chưa có ràng buộc duy nhất trên (workspace_id, channel) nên script
// tự tìm dòng cũ để cập nhật, chưa có mới thêm. account_name lấy theo quy ước hiển thị của slug,
// không lấy name trong DB và không ghi tên thật của studio (D18).
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { encryptToken } from "../lib/supabase/crypto.ts";

/** Tên hiển thị ẩn danh của thương hiệu kịch bản B (D18). Không thay bằng tên thật của studio. */
export const ANONYMOUS_ACCOUNT_NAME = "Nắng Sân Trường Studio";

/** Tên hiển thị của workspace demo kịch bản A. */
export const ECOMDY_ACCOUNT_NAME = "Ecomdy (demo)";

/**
 * Tên hiển thị của kênh theo slug workspace. Không đọc `workspaces.name` trong DB để tránh
 * lộ tên thật của studio ra dữ liệu hiển thị.
 * @param {string} workspaceSlug
 */
export function resolveAccountName(workspaceSlug) {
  return workspaceSlug === "ecomdy-demo" ? ECOMDY_ACCOUNT_NAME : ANONYMOUS_ACCOUNT_NAME;
}

const CHANNELS = ["facebook", "instagram"];

/** Lỗi do script tự mô tả: chỉ chứa câu tiếng Việt, không chứa dữ liệu DB hay token. */
export class ImportPageTokenError extends Error {
  constructor(message) {
    super(message);
    this.name = "ImportPageTokenError";
  }
}

/**
 * Câu lỗi an toàn để in ra màn hình. Không lấy raw `error.message` của Supabase vì lỗi DB
 * có thể chứa lại payload (token_encrypted, khóa). Lỗi lạ chỉ báo chung chung.
 */
export function safeErrorMessage(error) {
  if (error instanceof ImportPageTokenError) return error.message;
  return "Lỗi không mong đợi khi nhập token. Không in chi tiết để tránh lộ token; kiểm tra lại biến môi trường và kết nối Supabase rồi chạy lại.";
}

const USAGE = `Nhập Page token Meta vào channel_connections.

Chạy (Node 24, từ thư mục repo):
  node --conditions=react-server --env-file=.env.local scripts/import-page-token.mjs

.env.local chỉ chứa cấu hình Supabase + khóa mã hóa. META_PAGE_TOKEN do người chạy cấp cho
môi trường của tiến trình trong phiên đó; không đặt vào .env.local, không ghi ra file nào.

Biến môi trường bắt buộc:
  META_PAGE_TOKEN, PUBLISH_WORKSPACE_SLUG, META_PAGE_ID, META_IG_ID  (cấp trong môi trường tiến trình)
  NEXT_PUBLIC_SUPABASE_URL (hoặc SUPABASE_URL), SUPABASE_SERVICE_ROLE_KEY, TOKEN_ENCRYPTION_KEY
  (ba biến này có trong .env.example).`;

/** Gợi ý cho biến do người chạy cấp lúc chạy (không có trong .env.example nên không trỏ vào đó). */
const RUN_ENV_HINT = "do người chạy cấp trong môi trường của tiến trình lúc chạy";
/** Gợi ý cho biến cấu hình có sẵn trong .env.example. */
const ENV_FILE_HINT = "xem .env.example";

function readEnvValue(env, names) {
  for (const name of names) {
    const value = (env[name] ?? "").trim();
    if (value) return value;
  }
  return "";
}

function requireEnvValue(env, names, hint) {
  const value = readEnvValue(env, names);
  if (!value) {
    const detail = hint ? ` (${hint})` : "";
    throw new ImportPageTokenError(
      `Thiếu biến môi trường ${names.join(" hoặc ")}${detail}.`
    );
  }
  return value;
}

/**
 * Đọc cấu hình từ env lúc chạy. Chỉ báo tên biến thiếu, không bao giờ in giá trị.
 * Biến riêng của script (token, slug, ID Page/IG) không có trong .env.example nên câu lỗi
 * chỉ nói rõ là cấp qua môi trường tiến trình.
 * @param {Record<string, string | undefined>} [env]
 */
export function readImportConfig(env = process.env) {
  return {
    pageToken: requireEnvValue(env, ["META_PAGE_TOKEN"], RUN_ENV_HINT),
    workspaceSlug: requireEnvValue(env, ["PUBLISH_WORKSPACE_SLUG"], RUN_ENV_HINT),
    pageId: requireEnvValue(env, ["META_PAGE_ID"], RUN_ENV_HINT),
    igId: requireEnvValue(env, ["META_IG_ID"], RUN_ENV_HINT),
    supabaseUrl: requireEnvValue(env, ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL"], ENV_FILE_HINT),
    supabaseServiceRoleKey: requireEnvValue(env, ["SUPABASE_SERVICE_ROLE_KEY"], ENV_FILE_HINT),
    encryptionKey: requireEnvValue(env, ["TOKEN_ENCRYPTION_KEY"], ENV_FILE_HINT),
  };
}

/**
 * Dựng 2 dòng kênh theo workspace: mỗi kênh điền đúng ID của mình.
 * @param {{ pageId: string, igId: string }} config
 */
export function buildChannelRows({ pageId, igId }) {
  return [
    { channel: "facebook", page_id: pageId, ig_id: null },
    { channel: "instagram", page_id: null, ig_id: igId },
  ];
}

/**
 * Dựng câu lỗi từ bước đang làm. Chỉ giữ mã lỗi ngắn (Postgres/PostgREST) và bỏ toàn bộ
 * message/details/hint của lỗi DB, vì chúng có thể chứa lại payload đã ghi (token_encrypted).
 */
function readSafeErrorCode(error) {
  if (!error || typeof error !== "object") return "";
  const code = error.code;
  if (typeof code !== "string") return "";
  return /^[A-Za-z0-9_]{1,20}$/.test(code) ? code : "";
}

function fail(step, error) {
  const code = readSafeErrorCode(error);
  throw new ImportPageTokenError(code ? `${step} (mã lỗi ${code}).` : `${step}.`);
}

/**
 * Tìm workspace theo slug. service role bỏ qua RLS nhưng vẫn phải lọc đúng slug.
 * @param {any} supabase
 * @param {string} slug
 */
export async function findWorkspace(supabase, slug) {
  const { data, error } = await supabase
    .from("workspaces")
    .select("id, name, slug")
    .eq("slug", slug)
    .limit(1)
    .maybeSingle();

  if (error) fail("Không đọc được bảng workspaces", error);
  if (!data) throw new ImportPageTokenError(`Không tìm thấy workspace có slug "${slug}" trong DB.`);
  return data;
}

/**
 * Ghi 1 dòng channel_connections: có dòng cũ thì cập nhật, chưa có thì thêm mới.
 * Schema hiện không có ràng buộc duy nhất (workspace_id, channel) nên phải tự select trước.
 * @param {{
 *   supabase: any,
 *   workspaceId: string,
 *   channel: "facebook" | "instagram",
 *   pageId: string | null,
 *   igId: string | null,
 *   accountName: string,
 *   tokenEncrypted: string,
 *   now: string,
 * }} input
 */
export async function upsertChannelConnection({
  supabase,
  workspaceId,
  channel,
  pageId,
  igId,
  accountName,
  tokenEncrypted,
  now,
}) {
  if (!CHANNELS.includes(channel)) {
    throw new ImportPageTokenError(`Kênh không hợp lệ: ${channel}`);
  }
  if (!tokenEncrypted) {
    throw new ImportPageTokenError("Token đã mã hóa không được rỗng.");
  }

  const payload = {
    workspace_id: workspaceId,
    channel,
    page_id: pageId,
    ig_id: igId,
    account_name: accountName,
    token_encrypted: tokenEncrypted,
    status: "active",
    updated_at: now,
  };

  const { data: existing, error: selectError } = await supabase
    .from("channel_connections")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("channel", channel)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (selectError) fail(`Không đọc được channel_connections (${channel})`, selectError);

  if (existing?.id) {
    const { error: updateError } = await supabase
      .from("channel_connections")
      .update(payload)
      .eq("id", existing.id);
    if (updateError) fail(`Không cập nhật được channel_connections (${channel})`, updateError);
    return { channel, action: "updated", id: existing.id };
  }

  const { error: insertError } = await supabase.from("channel_connections").insert(payload);
  if (insertError) fail(`Không thêm được channel_connections (${channel})`, insertError);
  return { channel, action: "inserted", id: null };
}

/**
 * Luồng chính, tách khỏi CLI để test được bằng DB giả và hàm mã hóa giả.
 * @param {{
 *   supabase: any,
 *   config: ReturnType<typeof readImportConfig>,
 *   encrypt?: (plainText: string, keyBase64?: string) => string,
 *   accountName?: string,
 *   now?: string,
 * }} input
 */
export async function importPageToken({
  supabase,
  config,
  encrypt = encryptToken,
  accountName,
  now = new Date().toISOString(),
}) {
  if (!config?.pageToken?.trim()) {
    throw new ImportPageTokenError("Thiếu META_PAGE_TOKEN nên chưa mã hóa được token.");
  }

  const workspace = await findWorkspace(supabase, config.workspaceSlug);
  const displayName = accountName ?? resolveAccountName(workspace.slug);
  const tokenEncrypted = encrypt(config.pageToken.trim(), config.encryptionKey);

  const results = [];
  for (const row of buildChannelRows(config)) {
    results.push(
      await upsertChannelConnection({
        supabase,
        workspaceId: workspace.id,
        channel: row.channel,
        pageId: row.page_id,
        igId: row.ig_id,
        accountName: displayName,
        tokenEncrypted,
        now,
      })
    );
  }

  return { workspace: { id: workspace.id, slug: workspace.slug, name: workspace.name }, results };
}

async function main() {
  const config = readImportConfig(process.env);
  const supabase = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { workspace, results } = await importPageToken({ supabase, config });

  console.log(`Thương hiệu: ${workspace.slug}`);
  for (const result of results) {
    const verb = result.action === "inserted" ? "Đã thêm" : "Đã cập nhật";
    console.log(`${verb} kênh ${result.channel} (trạng thái active).`);
  }
  console.log("Xong. Token đã mã hóa, không in ra màn hình.");
}

/** Chỉ chạy khi gọi trực tiếp bằng CLI; import vào test không gây tác dụng phụ. */
function isCliEntry() {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(entry).href;
}

if (isCliEntry()) {
  if (process.argv.includes("--giup") || process.argv.includes("--help")) {
    console.log(USAGE);
  } else {
    main().catch((error) => {
      // Chỉ in câu lỗi đã lọc; không in raw lỗi Supabase để tránh lộ token.
      console.error(safeErrorMessage(error));
      process.exitCode = 1;
    });
  }
}
