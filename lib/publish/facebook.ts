// Người giữ: Ngân (C15). Đăng ảnh + caption lên Facebook Page qua Graph API.
// Chỉ chạy ở server: token Meta do server giải mã và giữ, không đi xuống client, không lên URL.
import "server-only";
import { serverEnv } from "@/lib/env";
import type { ChannelType } from "@/lib/types/db";

/** Địa chỉ gốc Graph API. Mọi tham số đi trong body, không đặt trên URL (GIC_03 mục 2.1). */
const GRAPH_ORIGIN = "https://graph.facebook.com";
/** Phiên bản Graph đúng quy ước Meta: v27.0, v28.0… Chặn mọi chuỗi ghép thêm đường dẫn. */
const VERSION_PATTERN = /^v\d+\.\d+$/;
/** ID Page/IG của Meta là dãy số. Chặn "/", "?", ".." để không bị đổi đường dẫn. */
const ID_PATTERN = /^\d{1,32}$/;
const EDGE_PATTERN = /^[a-z_]{1,32}$/;
/** Một lần gọi Meta không được treo quá lâu; quá hạn thì coi là "chưa rõ đã đăng hay chưa". */
const TIMEOUT_MS = 30_000;

/** Dữ liệu đầu vào sai (phiên bản, ID, URL ảnh, token): chặn trước khi gọi Meta. */
export class MetaInputError extends Error {
  readonly channel: ChannelType;
  /** Chưa gọi Meta nên sửa xong là thử lại được. */
  readonly safeToRetry = true;

  constructor(channel: ChannelType, message: string) {
    super(message);
    this.name = "MetaInputError";
    this.channel = channel;
  }
}

/**
 * Meta trả lời rõ ràng là từ chối (HTTP không phải 2xx). Người gọi hiện "Lỗi – cần xử lý".
 * Gửi lại y hệt cũng sẽ bị từ chối: không tự thử lại mù.
 */
export class MetaRejectionError extends Error {
  readonly channel: ChannelType;
  readonly status: number;
  /** Meta từ chối nên chắc chắn chưa có bài: sửa nguyên nhân (token, quyền, nội dung) rồi thử lại an toàn. */
  readonly safeToRetry = true;

  constructor(channel: ChannelType, status: number, message: string) {
    super(message);
    this.name = "MetaRejectionError";
    this.channel = channel;
    this.status = status;
  }
}

/**
 * Không biết Meta đã nhận bài hay chưa: mất mạng, quá hạn, phản hồi không đọc được.
 * Người gọi phải kiểm tra trên nền tảng trước khi thử lại để không đăng trùng (E7, TC-PUB-03).
 */
export class MetaUnknownError extends Error {
  readonly channel: ChannelType;
  /** Có thể Meta đã nhận bài: không thử lại mù, phải đối soát trên nền tảng trước. */
  readonly safeToRetry = false;

  constructor(channel: ChannelType, message: string) {
    super(message);
    this.name = "MetaUnknownError";
    this.channel = channel;
  }
}

export interface MetaFetchDeps {
  /** Thay bằng fetch giả trong unit test; mặc định dùng fetch toàn cục. */
  fetch?: typeof fetch;
}

export interface GraphPostRequest {
  channel: ChannelType;
  /** Việc đang làm, dùng trong câu lỗi tiếng Việt: "đăng ảnh lên Page". */
  action: string;
  version: string;
  id: string;
  /** Tên gọi của id trong câu lỗi: "ID Page Facebook". */
  idLabel: string;
  edge: string;
  /** Tham số gửi trong body; chưa gồm access_token. */
  fields: Record<string, string>;
  accessToken: string;
  fetch?: typeof fetch;
}

export interface GraphPostResult {
  /** `id` trong phản hồi Graph (ảnh với /photos, media với media_publish). */
  id: string;
  /** `post_id` nếu Graph trả (bài trên Page sau khi đăng ảnh). */
  postId?: string;
}

function channelName(channel: ChannelType): string {
  return channel === "facebook" ? "Facebook" : "Instagram";
}

/** Câu lỗi theo mã HTTP; không chứa token, không chứa nội dung phản hồi thô. */
function rejectionMessage(channel: ChannelType, action: string, status: number): string {
  const name = channelName(channel);
  if (status === 400) {
    return `${name} không nhận nội dung khi ${action} (mã 400). Kiểm tra lại ảnh và nội dung bài.`;
  }
  if (status === 401 || status === 403) {
    return `${name} từ chối token khi ${action} (mã ${status}). Token có thể đã hết hạn hoặc thiếu quyền.`;
  }
  if (status === 429) {
    return `${name} đang giới hạn số lần gọi khi ${action}. Chờ vài phút rồi thử lại.`;
  }
  if (status >= 500) {
    return `${name} đang lỗi khi ${action} (mã ${status}). Thử lại sau.`;
  }
  return `${name} từ chối yêu cầu khi ${action} (mã ${status}).`;
}

function unknownMessage(channel: ChannelType, action: string): string {
  const name = channelName(channel);
  return `Chưa rõ ${name} đã ${action} xong hay chưa (mất kết nối hoặc phản hồi không đọc được). Kiểm tra trên ${name} trước khi thử lại để tránh đăng trùng.`;
}

/** Phiên bản Graph: ưu tiên tham số truyền vào (test), thiếu thì đọc META_GRAPH_VERSION. */
export function resolveGraphVersion(channel: ChannelType, requested?: string): string {
  const version = (requested ?? serverEnv().META_GRAPH_VERSION).trim();
  if (!VERSION_PATTERN.test(version)) {
    throw new MetaInputError(channel, "Phiên bản Graph API không hợp lệ, phải có dạng v27.0.");
  }
  return version;
}

/** Ảnh phải là URL http(s) tuyệt đối, không kèm tên đăng nhập; Meta tự tải ảnh từ URL này. */
export function assertImageUrl(channel: ChannelType, raw: string): string {
  const value = raw.trim();
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new MetaInputError(channel, "Chưa có URL ảnh hợp lệ để đăng. Tạo lại URL ảnh rồi thử lại.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new MetaInputError(channel, "URL ảnh phải là địa chỉ http hoặc https.");
  }
  if (url.username || url.password) {
    throw new MetaInputError(channel, "URL ảnh không được chứa tên đăng nhập hay mật khẩu.");
  }
  return value;
}

/** Giữ nguyên từng ký tự caption (TC-PUB-07): chỉ kiểm kiểu, không cắt khoảng trắng. */
export function assertCaption(channel: ChannelType, caption: string): string {
  if (typeof caption !== "string") {
    throw new MetaInputError(channel, "Nội dung bài không hợp lệ. Soạn lại bài rồi thử lại.");
  }
  return caption;
}

function assertGraphId(channel: ChannelType, raw: string, label: string): string {
  const id = raw.trim();
  if (!ID_PATTERN.test(id)) {
    throw new MetaInputError(channel, `${label} không hợp lệ. Kiểm tra lại kết nối kênh.`);
  }
  return id;
}

function assertAccessToken(channel: ChannelType, token: string): string {
  const cleaned = typeof token === "string" ? token.trim() : "";
  if (!cleaned) {
    throw new MetaInputError(channel, "Thiếu token Meta của kênh. Kết nối lại kênh rồi thử lại.");
  }
  return cleaned;
}

function readIdField(payload: unknown, key: string): string | undefined {
  if (typeof payload !== "object" || payload === null) return undefined;
  const value = (payload as Record<string, unknown>)[key];
  if (typeof value === "string") return value.trim() || undefined;
  if (typeof value === "number" && Number.isSafeInteger(value)) return String(value);
  return undefined;
}

/**
 * Gọi một "edge" Graph API bằng POST form-urlencoded, rồi đọc id Meta trả về.
 * Dùng chung cho facebook.ts và instagram.ts để hai connector cùng một lớp lỗi.
 * Token chỉ nằm trong body; lỗi ném ra không chứa token hay phản hồi thô.
 */
export async function postGraphEdge(request: GraphPostRequest): Promise<GraphPostResult> {
  const { channel, action } = request;
  if (!VERSION_PATTERN.test(request.version)) {
    throw new MetaInputError(channel, "Phiên bản Graph API không hợp lệ, phải có dạng v27.0.");
  }
  const id = assertGraphId(channel, request.id, request.idLabel);
  if (!EDGE_PATTERN.test(request.edge)) {
    throw new MetaInputError(channel, "Đường dẫn Graph API không hợp lệ.");
  }
  const accessToken = assertAccessToken(channel, request.accessToken);

  const url = `${GRAPH_ORIGIN}/${request.version}/${id}/${request.edge}`;
  const body = new URLSearchParams(request.fields);
  body.set("access_token", accessToken);

  const doFetch = request.fetch ?? globalThis.fetch.bind(globalThis);

  let response: Response;
  try {
    response = await doFetch(url, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new MetaUnknownError(channel, unknownMessage(channel, action));
  }

  if (!response.ok) {
    const rawErr = await response.text().catch(() => "");
    console.error(`[Meta ${channel} ${response.status}]`, rawErr);
    throw new MetaRejectionError(channel, response.status, rejectionMessage(channel, action, response.status));
  }

  let payload: unknown;
  try {
    payload = JSON.parse(await response.text());
  } catch {
    throw new MetaUnknownError(channel, unknownMessage(channel, action));
  }

  const returnedId = readIdField(payload, "id");
  if (!returnedId) {
    // Meta nhận yêu cầu nhưng không trả id: chưa xác nhận được bài đã lên.
    throw new MetaUnknownError(channel, unknownMessage(channel, action));
  }
  return { id: returnedId, postId: readIdField(payload, "post_id") };
}

export interface FacebookPhotoPublishInput {
  pageId: string;
  imageUrl: string;
  caption: string;
  accessToken: string;
  /** Mặc định lấy từ serverEnv().META_GRAPH_VERSION; truyền vào để test. */
  version?: string;
}

export interface FacebookPhotoPublishResult {
  /** ID bài trên Page (post_id); thiếu thì dùng id ảnh. Lưu vào PublishRecord.platform_post_id. */
  platformPostId: string;
  /** ID ảnh Graph tạo, để đối chiếu khi cần. */
  photoId: string;
}

/**
 * Đăng ảnh + caption lên Page: POST /{page_id}/photos với body
 * url, message, access_token. Caption không đặt trên URL.
 * Lưu ý: Page Photos nhận URL ảnh remote ở tham số `url`, không phải `image_url` (của Instagram).
 */
export async function publishFacebookPhoto(
  input: FacebookPhotoPublishInput,
  deps: MetaFetchDeps = {},
): Promise<FacebookPhotoPublishResult> {
  const channel: ChannelType = "facebook";
  const version = resolveGraphVersion(channel, input.version);
  const imageUrl = assertImageUrl(channel, input.imageUrl);
  const caption = assertCaption(channel, input.caption);

  const photo = await postGraphEdge({
    channel,
    action: "đăng ảnh lên Page",
    version,
    id: input.pageId,
    idLabel: "ID Page Facebook",
    edge: "photos",
    fields: { url: imageUrl, message: caption },
    accessToken: input.accessToken,
    fetch: deps.fetch,
  });

  return { platformPostId: photo.postId ?? photo.id, photoId: photo.id };
}
