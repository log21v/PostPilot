// Người giữ: Ngân (C15). Đăng ảnh + caption lên Facebook Page qua Graph API.
// Chỉ chạy ở server: token Meta do server giải mã và giữ, không đi xuống client, không lên URL.
import "server-only";
import { serverEnv } from "@/lib/env";
import type { ChannelType } from "@/lib/types/db";
import { MAX_FACEBOOK_IMAGES } from "./limits";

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
  /** Giới hạn thời gian chờ (ms); mặc định 30_000. */
  timeoutMs?: number;
  fetch?: typeof fetch;
}

export interface GraphPostResult {
  /** `id` trong phản hồi Graph (ảnh với /photos, media với media_publish). */
  id: string;
  /** `post_id` nếu Graph trả (bài trên Page sau khi đăng ảnh). */
  postId?: string;
}

function channelName(channel: ChannelType): string {
  if (channel === "facebook") return "Facebook";
  if (channel === "tiktok") return "TikTok";
  return "Instagram";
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
  const timeoutMs = request.timeoutMs ?? TIMEOUT_MS;

  let response: Response;
  try {
    response = await doFetch(url, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new MetaUnknownError(channel, unknownMessage(channel, action));
  }

  if (!response.ok) {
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

export interface GraphGetRequest {
  channel: ChannelType;
  action: string;
  version: string;
  id: string;
  idLabel: string;
  /** Danh sách trường hợp lệ, chỉ gồm chữ thường, gạch dưới và dấu phẩy (ví dụ "status_code"). */
  fields: string;
  accessToken: string;
  fetch?: typeof fetch;
}

const FIELDS_PATTERN = /^[a-z_]+(,[a-z_]+)*$/;

/**
 * Gọi GET /{version}/{id}?fields=... với token trong header Authorization: Bearer.
 * Token KHÔNG bao giờ được đặt trên URL query.
 */
export async function getGraphFields(request: GraphGetRequest): Promise<Record<string, unknown>> {
  const { channel, action } = request;
  if (!VERSION_PATTERN.test(request.version)) {
    throw new MetaInputError(channel, "Phiên bản Graph API không hợp lệ, phải có dạng v27.0.");
  }
  const id = assertGraphId(channel, request.id, request.idLabel);
  if (!FIELDS_PATTERN.test(request.fields)) {
    throw new MetaInputError(channel, "Danh sách trường Graph API không hợp lệ.");
  }
  const accessToken = assertAccessToken(channel, request.accessToken);

  const url = `${GRAPH_ORIGIN}/${request.version}/${id}?fields=${encodeURIComponent(request.fields)}`;
  const doFetch = request.fetch ?? globalThis.fetch.bind(globalThis);

  let response: Response;
  try {
    response = await doFetch(url, {
      method: "GET",
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new MetaUnknownError(channel, unknownMessage(channel, action));
  }

  if (!response.ok) {
    throw new MetaRejectionError(channel, response.status, rejectionMessage(channel, action, response.status));
  }

  let payload: unknown;
  try {
    payload = JSON.parse(await response.text());
  } catch {
    throw new MetaUnknownError(channel, unknownMessage(channel, action));
  }

  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    throw new MetaUnknownError(channel, unknownMessage(channel, action));
  }
  return payload as Record<string, unknown>;
}

/** Chạy song song tối đa `limit` tác vụ nhưng luôn giữ nguyên thứ tự kết quả theo mảng đầu vào. */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  let firstError: unknown = null;
  let hasError = false;

  const workerCount = Math.max(1, Math.min(limit, items.length));
  async function runWorker(): Promise<void> {
    while (!hasError) {
      const idx = nextIndex;
      if (idx >= items.length) return;
      nextIndex += 1;
      try {
        results[idx] = await worker(items[idx], idx);
      } catch (err) {
        if (!hasError) {
          hasError = true;
          firstError = err;
        }
        return;
      }
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  if (hasError) throw firstError;
  return results;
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

export interface FacebookMultiPhotoPublishInput {
  pageId: string;
  /** Danh sách URL ảnh theo thứ tự muốn hiển thị (2..MAX_FACEBOOK_IMAGES). */
  imageUrls: readonly string[];
  caption: string;
  accessToken: string;
  /** Mặc định lấy từ serverEnv().META_GRAPH_VERSION; truyền vào để test. */
  version?: string;
  /** Gọi ngay trước bước công khai cuối POST /{pageId}/feed. */
  onFinalPublishStart?: () => void;
}

export interface FacebookMultiPhotoPublishResult {
  /** ID bài trên Page (id từ POST /{pageId}/feed). Lưu vào PublishRecord.platform_post_id. */
  platformPostId: string;
  /** Danh sách ID ảnh đã tải lên với published=false, giữ đúng thứ tự đầu vào. */
  photoIds: string[];
}

const FB_UPLOAD_CONCURRENCY = 3;

/**
 * Đăng bài nhiều ảnh lên Facebook Page:
 * 1. Tải từng ảnh (song song giới hạn 3) qua POST /{page_id}/photos với { url, published: "false" },
 *    giữ nguyên thứ tự photoIds theo imageUrls.
 * 2. Gọi onFinalPublishStart() rồi POST /{page_id}/feed với message = caption và
 *    attached_media[i] = JSON.stringify({ media_fbid: photoIds[i] }).
 */
export async function publishFacebookMultiPhoto(
  input: FacebookMultiPhotoPublishInput,
  deps: MetaFetchDeps = {},
): Promise<FacebookMultiPhotoPublishResult> {
  const channel: ChannelType = "facebook";
  const version = resolveGraphVersion(channel, input.version);
  const caption = assertCaption(channel, input.caption);

  if (!Array.isArray(input.imageUrls) || input.imageUrls.length < 2) {
    throw new MetaInputError(channel, "Bài nhiều ảnh Facebook cần ít nhất 2 ảnh.");
  }
  if (input.imageUrls.length > MAX_FACEBOOK_IMAGES) {
    throw new MetaInputError(
      channel,
      `Facebook chỉ nhận tối đa ${MAX_FACEBOOK_IMAGES} ảnh mỗi bài.`,
    );
  }
  const cleanUrls = input.imageUrls.map((url) => assertImageUrl(channel, url));
  assertGraphId(channel, input.pageId, "ID Page Facebook");
  assertAccessToken(channel, input.accessToken);

  const photoIds = await mapWithConcurrency(
    cleanUrls,
    FB_UPLOAD_CONCURRENCY,
    async (imageUrl, idx) => {
      const uploaded = await postGraphEdge({
        channel,
        action: `tải ảnh ${idx + 1} lên Page`,
        version,
        id: input.pageId,
        idLabel: "ID Page Facebook",
        edge: "photos",
        fields: { url: imageUrl, published: "false" },
        accessToken: input.accessToken,
        fetch: deps.fetch,
      });
      return uploaded.id;
    },
  );

  const fields: Record<string, string> = { message: caption };
  for (let i = 0; i < photoIds.length; i += 1) {
    fields[`attached_media[${i}]`] = JSON.stringify({ media_fbid: photoIds[i] });
  }

  input.onFinalPublishStart?.();

  const post = await postGraphEdge({
    channel,
    action: "đăng bài nhiều ảnh lên Page",
    version,
    id: input.pageId,
    idLabel: "ID Page Facebook",
    edge: "feed",
    fields,
    accessToken: input.accessToken,
    fetch: deps.fetch,
  });

  return { platformPostId: post.postId ?? post.id, photoIds };
}

export interface FacebookVideoPublishInput {
  pageId: string;
  /** Signed URL tạm thời trỏ tới file video MP4/MOV; Meta tự kéo về từ URL này. */
  videoUrl: string;
  caption: string;
  accessToken: string;
  /** Mặc định lấy từ serverEnv().META_GRAPH_VERSION; truyền vào để test. */
  version?: string;
}

export interface FacebookVideoPublishResult {
  /** ID video/bài trên Page. Lưu vào PublishRecord.platform_post_id. */
  platformPostId: string;
  /** ID video Graph tạo. */
  videoId: string;
}

const FB_VIDEO_TIMEOUT_MS = 60_000;

/**
 * Đăng video lên Facebook Page: POST /{page_id}/videos với body
 * file_url, description, access_token (timeout 60 giây).
 */
export async function publishFacebookVideo(
  input: FacebookVideoPublishInput,
  deps: MetaFetchDeps = {},
): Promise<FacebookVideoPublishResult> {
  const channel: ChannelType = "facebook";
  const version = resolveGraphVersion(channel, input.version);
  const videoUrl = assertImageUrl(channel, input.videoUrl);
  const description = assertCaption(channel, input.caption);

  const video = await postGraphEdge({
    channel,
    action: "đăng video lên Page",
    version,
    id: input.pageId,
    idLabel: "ID Page Facebook",
    edge: "videos",
    fields: { file_url: videoUrl, description },
    accessToken: input.accessToken,
    timeoutMs: FB_VIDEO_TIMEOUT_MS,
    fetch: deps.fetch,
  });

  return { platformPostId: video.postId ?? video.id, videoId: video.id };
}

/** ID bài viết Facebook có thể là `{page_id}_{post_id}` hoặc số thuần `{video_id}` / `{photo_id}`. */
const FACEBOOK_POST_ID_PATTERN = /^\d{1,32}(?:_\d{1,32})?$/;

export interface FacebookDeletePostInput {
  postId: string;
  accessToken: string;
  /** Mặc định lấy từ serverEnv().META_GRAPH_VERSION; truyền vào để test. */
  version?: string;
}

export type FacebookDeletePostResult =
  | { outcome: "deleted" }
  | { outcome: "already_deleted" }
  | { outcome: "failed"; message: string };

function isFacebookNotFoundError(
  status: number,
  errCode?: number,
  errSubcode?: number,
  errMessage?: string,
): boolean {
  if (status === 404) return true;
  if (errCode === 100 && errSubcode === 33) return true;
  if (errCode === 803) return true;
  const msg = (errMessage ?? "").toLowerCase();
  return (
    msg.includes("does not exist") ||
    msg.includes("cannot be loaded") ||
    msg.includes("unknown path components") ||
    msg.includes("has been deleted")
  );
}

/**
 * Xóa thật bài đăng (ảnh/feed hoặc video) trên Facebook Page qua Graph API:
 * `DELETE https://graph.facebook.com/{version}/{post-id}` với `Authorization: Bearer {pageToken}`.
 * - Trả `{ outcome: "deleted" }` khi Meta xác nhận `success: true`.
 * - Coi lỗi "không tồn tại / đã bị xóa trước đó" là `{ outcome: "already_deleted" }`.
 * - Lỗi token, quyền, mạng hoặc phản hồi không hợp lệ trả `{ outcome: "failed", message }` ngắn gọn (không lộ token).
 */
export async function deleteFacebookPost(
  input: FacebookDeletePostInput,
  deps: MetaFetchDeps = {},
): Promise<FacebookDeletePostResult> {
  const channel: ChannelType = "facebook";
  let version: string;
  try {
    version = resolveGraphVersion(channel, input.version);
  } catch (err) {
    return {
      outcome: "failed",
      message: err instanceof Error ? err.message : "Phiên bản Graph API không hợp lệ.",
    };
  }

  const postId = typeof input.postId === "string" ? input.postId.trim() : "";
  if (!FACEBOOK_POST_ID_PATTERN.test(postId)) {
    return {
      outcome: "failed",
      message: "Mã bài viết Facebook không hợp lệ nên không thể xóa.",
    };
  }

  const accessToken = typeof input.accessToken === "string" ? input.accessToken.trim() : "";
  if (!accessToken) {
    return {
      outcome: "failed",
      message: "Thiếu token Facebook của kênh. Hãy kết nối lại kênh rồi thử lại.",
    };
  }

  const url = `${GRAPH_ORIGIN}/${version}/${postId}`;
  const doFetch = deps.fetch ?? globalThis.fetch.bind(globalThis);

  let response: Response;
  try {
    response = await doFetch(url, {
      method: "DELETE",
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return {
      outcome: "failed",
      message: "Mất kết nối tới Facebook khi xóa bài. Vui lòng thử lại sau.",
    };
  }

  let payload: unknown = null;
  try {
    const text = await response.text();
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (response.ok) {
    if (
      typeof payload === "object" &&
      payload !== null &&
      (payload as { success?: unknown }).success === true
    ) {
      return { outcome: "deleted" };
    }
    return {
      outcome: "failed",
      message: "Facebook chưa xác nhận đã xóa bài. Hãy kiểm tra trên Page rồi thử lại.",
    };
  }

  const errObj =
    typeof payload === "object" &&
    payload !== null &&
    typeof (payload as { error?: unknown }).error === "object" &&
    (payload as { error?: unknown }).error !== null
      ? ((payload as { error: Record<string, unknown> }).error)
      : null;
  const errCode = typeof errObj?.code === "number" ? errObj.code : undefined;
  const errSubcode = typeof errObj?.error_subcode === "number" ? errObj.error_subcode : undefined;
  const errMessage = typeof errObj?.message === "string" ? errObj.message : undefined;

  if (isFacebookNotFoundError(response.status, errCode, errSubcode, errMessage)) {
    return { outcome: "already_deleted" };
  }

  if (
    response.status === 401 ||
    response.status === 403 ||
    errCode === 190 ||
    errCode === 200 ||
    errCode === 10
  ) {
    return {
      outcome: "failed",
      message: "Token Facebook đã hết hạn hoặc thiếu quyền xóa bài. Kết nối lại kênh rồi thử lại.",
    };
  }

  if (response.status === 429) {
    return {
      outcome: "failed",
      message: "Facebook đang giới hạn tần suất gọi. Chờ vài phút rồi thử lại.",
    };
  }

  if (response.status >= 500) {
    return {
      outcome: "failed",
      message: "Facebook đang gặp lỗi máy chủ khi xóa bài. Thử lại sau.",
    };
  }

  return {
    outcome: "failed",
    message: "Facebook từ chối xóa bài. Kiểm tra quyền Page rồi thử lại.",
  };
}
