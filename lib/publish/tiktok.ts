import "server-only";
import type { ChannelType } from "@/lib/types/db";
import { MAX_VIDEO_BYTES } from "@/lib/media/upload";

export const TIKTOK_API_ORIGIN = "https://open.tiktokapis.com";
export const TIKTOK_CREATOR_INFO_URL = `${TIKTOK_API_ORIGIN}/v2/post/publish/creator_info/query/`;
export const TIKTOK_VIDEO_INIT_URL = `${TIKTOK_API_ORIGIN}/v2/post/publish/video/init/`;
export const TIKTOK_STATUS_FETCH_URL = `${TIKTOK_API_ORIGIN}/v2/post/publish/status/fetch/`;
export const TIKTOK_CAPTION_MAX_CHARS = 2200;

export const TIKTOK_PRIVACY_LEVELS = [
  "SELF_ONLY",
  "PUBLIC_TO_EVERYONE",
  "MUTUAL_FOLLOW_FRIENDS",
  "FOLLOWER_OF_CREATOR",
] as const;

export type TikTokPrivacyLevel = (typeof TIKTOK_PRIVACY_LEVELS)[number];

const DEFAULT_HTTP_TIMEOUT_MS = 30_000;
const DEFAULT_UPLOAD_TIMEOUT_MS = 60_000;
const DEFAULT_POLL_TIMEOUT_MS = 90_000;
const DEFAULT_POLL_INTERVAL_MS = 2_000;
const DEFAULT_POLL_MAX_INTERVAL_MS = 5_000;

export class TikTokInputError extends Error {
  readonly channel: ChannelType = "tiktok";
  readonly safeToRetry = true;
  constructor(message: string) {
    super(message);
    this.name = "TikTokInputError";
  }
}

export class TikTokRejectionError extends Error {
  readonly channel: ChannelType = "tiktok";
  readonly safeToRetry = true;
  constructor(
    readonly status: number,
    message: string,
    readonly apiErrorCode?: string,
  ) {
    super(message);
    this.name = "TikTokRejectionError";
  }
}

export class TikTokUnknownError extends Error {
  readonly channel: ChannelType = "tiktok";
  readonly safeToRetry = false;
  constructor(message: string) {
    super(message);
    this.name = "TikTokUnknownError";
  }
}

export interface TikTokFetchDeps {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

export interface TikTokCreatorInfo {
  privacyLevelOptions: string[];
  maxVideoPostDurationSec: number | null;
  creatorNickname: string | null;
  creatorUsername: string | null;
}

export interface TikTokVideoInitInput {
  accessToken: string;
  caption: string;
  privacyLevel: string;
  videoSize: number;
  disableDuet?: boolean;
  disableComment?: boolean;
  disableStitch?: boolean;
}

export interface TikTokVideoInitResult {
  publishId: string;
  uploadUrl: string;
}

export type TikTokPublishStatusCode =
  | "PROCESSING_UPLOAD"
  | "PROCESSING_DOWNLOAD"
  | "SEND_TO_USER_INBOX"
  | "PUBLISH_COMPLETE"
  | "FAILED"
  | "UNKNOWN";

export interface TikTokPublishStatusResult {
  status: TikTokPublishStatusCode;
  failReason?: string;
  publiclyAvailablePostId?: string;
}

export interface TikTokVideoPublishInput {
  accessToken: string;
  /** Signed URL tạm thời trỏ tới file video trong Supabase Storage (tải phía server). */
  videoUrl: string;
  caption: string;
  /** Mức riêng tư người dùng chọn (nếu có); mặc định an toàn là SELF_ONLY. */
  requestedPrivacyLevel?: string;
  /** Thời lượng video (giây) để đối chiếu với max_video_post_duration_sec từ TikTok. */
  durationSeconds?: number | null;
  disableDuet?: boolean;
  disableComment?: boolean;
  disableStitch?: boolean;
  /** Gọi ngay sau khi TikTok cấp publish_id và trước khi bắt đầu PUT video chunk. */
  onPublishInitiated?: (publishId: string, privacyLevel: string) => void;
  poll?: {
    timeoutMs?: number;
    intervalMs?: number;
    maxIntervalMs?: number;
  };
}

export type TikTokVideoPublishResult =
  | {
      outcome: "complete";
      publishId: string;
      platformPostId: string;
      privacyLevel: string;
      sandboxOnly: boolean;
      hasPublicLink: boolean;
    }
  | {
      outcome: "processing";
      publishId: string;
      privacyLevel: string;
      sandboxOnly: boolean;
    };

function assertAccessToken(token: string): string {
  const cleaned = typeof token === "string" ? token.trim() : "";
  if (!cleaned) {
    throw new TikTokInputError("Chưa kết nối tài khoản TikTok. Hãy bấm Kết nối TikTok để kết nối lại.");
  }
  return cleaned;
}

function assertUploadUrl(raw: string): string {
  const value = typeof raw === "string" ? raw.trim() : "";
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new TikTokUnknownError("TikTok không trả về địa chỉ tải video hợp lệ.");
  }
  if (url.protocol !== "https:") {
    throw new TikTokUnknownError("Địa chỉ tải video của TikTok không an toàn.");
  }
  return value;
}

function rejectionMessage(action: string, status: number, apiCode?: string): string {
  const normalizedCode = apiCode?.trim().toLowerCase() ?? "";
  if (normalizedCode === "scope_not_authorized") {
    return "Tài khoản TikTok thiếu quyền đăng video (video.publish). Hãy bấm Kết nối TikTok và cấp đủ quyền.";
  }
  if (normalizedCode === "unaudited_client_can_only_post_to_private_accounts") {
    return "App TikTok đang ở chế độ Sandbox (chưa duyệt công khai) nên chỉ đăng được ở chế độ riêng tư (chỉ mình tôi).";
  }
  if (
    normalizedCode === "access_denied" ||
    normalizedCode === "user_has_no_permission" ||
    normalizedCode.includes("sandbox") ||
    normalizedCode.includes("target_user")
  ) {
    return "Tài khoản TikTok chưa có quyền đăng với app này (có thể app đang ở chế độ Sandbox và tài khoản chưa nằm trong Target Users). Hãy kiểm tra cấu hình app hoặc bấm Kết nối TikTok bằng tài khoản Target User.";
  }
  if (status === 401 || normalizedCode === "access_token_invalid") {
    return "Kết nối TikTok đã hết hạn hoặc thiếu quyền. Hãy bấm Kết nối TikTok để kết nối lại.";
  }
  if (status === 403) {
    return "TikTok từ chối quyền truy cập (kết nối thiếu quyền hoặc tài khoản chưa thuộc Target Users của app Sandbox). Hãy bấm Kết nối TikTok để kết nối lại.";
  }
  if (status === 429 || normalizedCode === "rate_limit_exceeded") {
    return `TikTok đang giới hạn số lần gọi khi ${action}. Đợi vài phút rồi thử lại.`;
  }
  if (status >= 500) {
    return `TikTok đang gặp lỗi máy chủ khi ${action}. Vui lòng thử lại sau.`;
  }
  return `TikTok từ chối yêu cầu khi ${action}. Kiểm tra lại video, chú thích và quyền tài khoản.`;
}

function countUnicodeChars(text: string): number {
  return Array.from(text).length;
}

async function postTikTokJson(
  url: string,
  accessToken: string,
  body: Record<string, unknown>,
  action: string,
  deps: TikTokFetchDeps = {},
): Promise<Record<string, unknown>> {
  const token = assertAccessToken(accessToken);
  const doFetch = deps.fetch ?? globalThis.fetch.bind(globalThis);

  let response: Response;
  try {
    response = await doFetch(url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(DEFAULT_HTTP_TIMEOUT_MS),
    });
  } catch {
    console.warn("[tiktok][api] network_error", { action });
    throw new TikTokUnknownError(
      `Mất kết nối mạng tới máy chủ TikTok khi ${action}. Kiểm tra lại kết nối và thử lại sau.`,
    );
  }

  let rawText: string;
  try {
    rawText = await response.text();
  } catch {
    throw new TikTokUnknownError(`Không đọc được phản hồi từ TikTok khi ${action}.`);
  }

  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      if (!response.ok) {
        throw new TikTokRejectionError(response.status, rejectionMessage(action, response.status));
      }
      throw new TikTokUnknownError(`Phản hồi từ TikTok không đúng định dạng khi ${action}.`);
    }
  }

  const obj = typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
  const errObj =
    typeof obj.error === "object" && obj.error !== null
      ? (obj.error as Record<string, unknown>)
      : null;
  const apiCode = typeof errObj?.code === "string" ? errObj.code.trim() : undefined;
  const logId = typeof errObj?.log_id === "string" ? errObj.log_id.trim() : undefined;

  if (!response.ok || (apiCode && apiCode !== "ok")) {
    console.warn("[tiktok][api] request_rejected", {
      action,
      status: response.status || 400,
      apiCode: apiCode ?? null,
      logId: logId ?? null,
    });
    throw new TikTokRejectionError(
      response.status || 400,
      rejectionMessage(action, response.status || 400, apiCode),
      apiCode,
    );
  }

  const data =
    typeof obj.data === "object" && obj.data !== null ? (obj.data as Record<string, unknown>) : {};
  return data;
}

/**
 * Chọn mức riêng tư hợp lệ từ danh sách TikTok trả về:
 * - Nếu SELF_ONLY là lựa chọn duy nhất (hoặc rỗng): dùng SELF_ONLY và bật cờ sandboxOnly=true.
 * - Nếu có nhiều lựa chọn: mặc định vẫn là SELF_ONLY cho an toàn; chỉ đổi khi người dùng chọn hợp lệ.
 */
export function resolveTikTokPrivacyLevel(
  options: readonly string[],
  requested?: string | null,
): { privacyLevel: string; sandboxOnly: boolean } {
  const validOptions = options
    .map((opt) => opt.trim())
    .filter(Boolean);
  const unique = [...new Set(validOptions)];

  if (unique.length === 0 || (unique.length === 1 && unique[0] === "SELF_ONLY")) {
    return { privacyLevel: "SELF_ONLY", sandboxOnly: true };
  }

  const cleanRequested = requested?.trim();
  if (cleanRequested && unique.includes(cleanRequested)) {
    return { privacyLevel: cleanRequested, sandboxOnly: false };
  }

  if (unique.includes("SELF_ONLY")) {
    return { privacyLevel: "SELF_ONLY", sandboxOnly: false };
  }

  return { privacyLevel: unique[0], sandboxOnly: false };
}

/** Bước 1: Hỏi thông tin creator để lấy privacy_level_options và max_video_post_duration_sec. */
export async function queryTikTokCreatorInfo(
  accessToken: string,
  deps: TikTokFetchDeps = {},
): Promise<TikTokCreatorInfo> {
  const data = await postTikTokJson(
    TIKTOK_CREATOR_INFO_URL,
    accessToken,
    {},
    "lấy thông tin tài khoản TikTok",
    deps,
  );

  const rawOptions = Array.isArray(data.privacy_level_options)
    ? data.privacy_level_options.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    : [];
  const maxDur =
    typeof data.max_video_post_duration_sec === "number" &&
    Number.isFinite(data.max_video_post_duration_sec) &&
    data.max_video_post_duration_sec > 0
      ? data.max_video_post_duration_sec
      : null;

  return {
    privacyLevelOptions: rawOptions.length > 0 ? rawOptions : ["SELF_ONLY"],
    maxVideoPostDurationSec: maxDur,
    creatorNickname: typeof data.creator_nickname === "string" ? data.creator_nickname.trim() || null : null,
    creatorUsername: typeof data.creator_username === "string" ? data.creator_username.trim() || null : null,
  };
}

/** Bước 2: Khởi tạo phiên đăng video Direct Post (1 chunk FILE_UPLOAD). */
export async function initTikTokVideoPublish(
  input: TikTokVideoInitInput,
  deps: TikTokFetchDeps = {},
): Promise<TikTokVideoInitResult> {
  if (typeof input.caption !== "string") {
    throw new TikTokInputError("Nội dung chú thích TikTok không hợp lệ.");
  }
  if (countUnicodeChars(input.caption) > TIKTOK_CAPTION_MAX_CHARS) {
    throw new TikTokInputError(
      `Chú thích TikTok tối đa ${TIKTOK_CAPTION_MAX_CHARS} ký tự. Hãy rút gọn trước khi đăng.`,
    );
  }
  if (!Number.isInteger(input.videoSize) || input.videoSize <= 0 || input.videoSize > MAX_VIDEO_BYTES) {
    throw new TikTokInputError("Dung lượng video không hợp lệ hoặc vượt quá giới hạn 45 MB.");
  }
  const privacyLevel = input.privacyLevel.trim();
  if (!privacyLevel) {
    throw new TikTokInputError("Thiếu chế độ hiển thị cho video TikTok.");
  }

  const data = await postTikTokJson(
    TIKTOK_VIDEO_INIT_URL,
    input.accessToken,
    {
      post_info: {
        title: input.caption,
        privacy_level: privacyLevel,
        disable_duet: input.disableDuet ?? false,
        disable_comment: input.disableComment ?? false,
        disable_stitch: input.disableStitch ?? false,
      },
      source_info: {
        source: "FILE_UPLOAD",
        video_size: input.videoSize,
        chunk_size: input.videoSize,
        total_chunk_count: 1,
      },
    },
    "khởi tạo phiên đăng video TikTok",
    deps,
  );

  const publishId = typeof data.publish_id === "string" ? data.publish_id.trim() : "";
  const uploadUrl = typeof data.upload_url === "string" ? data.upload_url.trim() : "";
  if (!publishId || !uploadUrl) {
    throw new TikTokUnknownError("TikTok không trả đủ mã đăng hoặc đường dẫn tải video.");
  }

  return { publishId, uploadUrl: assertUploadUrl(uploadUrl) };
}

/** Bước 3: Tải toàn bộ video lên upload_url của TikTok trong 1 chunk (Content-Range: bytes 0-(n-1)/n). */
export async function uploadTikTokVideoChunk(
  uploadUrl: string,
  videoBytes: Uint8Array,
  deps: TikTokFetchDeps = {},
): Promise<void> {
  const safeUrl = assertUploadUrl(uploadUrl);
  const size = videoBytes.byteLength;
  if (size <= 0 || size > MAX_VIDEO_BYTES) {
    throw new TikTokInputError("Dung lượng video không hợp lệ hoặc vượt quá 45 MB.");
  }

  const doFetch = deps.fetch ?? globalThis.fetch.bind(globalThis);
  let response: Response;
  try {
    response = await doFetch(safeUrl, {
      method: "PUT",
      headers: {
        "content-type": "video/mp4",
        "content-range": `bytes 0-${size - 1}/${size}`,
        "content-length": String(size),
      },
      body: Buffer.from(videoBytes),
      signal: AbortSignal.timeout(DEFAULT_UPLOAD_TIMEOUT_MS),
    });
  } catch {
    throw new TikTokUnknownError(
      "Tải tệp video lên TikTok bị gián đoạn. Kiểm tra trong ứng dụng TikTok trước khi thử lại.",
    );
  }

  if (!response.ok) {
    throw new TikTokRejectionError(
      response.status,
      rejectionMessage("tải tệp video lên TikTok", response.status),
    );
  }
}

/** Bước 4: Thăm dò trạng thái xử lý video theo publish_id. */
export async function fetchTikTokPublishStatus(
  accessToken: string,
  publishId: string,
  deps: TikTokFetchDeps = {},
): Promise<TikTokPublishStatusResult> {
  const cleanId = publishId.trim();
  if (!cleanId) {
    throw new TikTokInputError("Thiếu mã phiên đăng TikTok.");
  }

  const data = await postTikTokJson(
    TIKTOK_STATUS_FETCH_URL,
    accessToken,
    { publish_id: cleanId },
    "kiểm tra trạng thái đăng TikTok",
    deps,
  );

  const rawStatus = typeof data.status === "string" ? data.status.trim().toUpperCase() : "";
  const status: TikTokPublishStatusCode =
    rawStatus === "PROCESSING_UPLOAD" ||
    rawStatus === "PROCESSING_DOWNLOAD" ||
    rawStatus === "SEND_TO_USER_INBOX" ||
    rawStatus === "PUBLISH_COMPLETE" ||
    rawStatus === "FAILED"
      ? rawStatus
      : "UNKNOWN";

  const failReason = typeof data.fail_reason === "string" ? data.fail_reason.trim() || undefined : undefined;
  const rawPostIds = data.publicaly_available_post_id ?? data.publicly_available_post_id;
  let publiclyAvailablePostId: string | undefined;
  if (Array.isArray(rawPostIds) && rawPostIds.length > 0) {
    const first = rawPostIds[0];
    if (typeof first === "string" && first.trim()) publiclyAvailablePostId = first.trim();
    else if (typeof first === "number" && Number.isSafeInteger(first)) publiclyAvailablePostId = String(first);
  }

  return { status, failReason, publiclyAvailablePostId };
}

/**
 * Thăm dò trạng thái đăng TikTok tối đa `timeoutMs` (mặc định ~90s).
 * - PUBLISH_COMPLETE → trả về `{ outcome: "complete", ... }`.
 * - FAILED → ném `TikTokRejectionError` (đăng thất bại rõ ràng).
 * - Hết thời gian mà vẫn đang xử lý → trả về `{ outcome: "processing" }` để không báo lỗi sai và không cho đăng lặp.
 */
export async function pollTikTokPublishStatus(
  input: {
    accessToken: string;
    publishId: string;
    timeoutMs?: number;
    intervalMs?: number;
    maxIntervalMs?: number;
  },
  deps: TikTokFetchDeps = {},
): Promise<
  | { outcome: "complete"; publiclyAvailablePostId?: string }
  | { outcome: "processing" }
> {
  const timeoutMs = input.timeoutMs ?? DEFAULT_POLL_TIMEOUT_MS;
  const maxIntervalMs = input.maxIntervalMs ?? DEFAULT_POLL_MAX_INTERVAL_MS;
  let intervalMs = Math.max(1, input.intervalMs ?? DEFAULT_POLL_INTERVAL_MS);
  const now = deps.now ?? (() => Date.now());
  const sleep =
    deps.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const deadline = now() + timeoutMs;

  while (true) {
    const result = await fetchTikTokPublishStatus(input.accessToken, input.publishId, deps);
    if (result.status === "PUBLISH_COMPLETE") {
      return { outcome: "complete", publiclyAvailablePostId: result.publiclyAvailablePostId };
    }
    if (result.status === "FAILED") {
      throw new TikTokRejectionError(
        400,
        "TikTok báo không đăng được video. Kiểm tra lại định dạng video, thời lượng hoặc quyền tài khoản.",
        result.failReason,
      );
    }

    const remaining = deadline - now();
    if (remaining <= 0) {
      return { outcome: "processing" };
    }
    await sleep(Math.min(intervalMs, remaining));
    intervalMs = Math.min(Math.round(intervalMs * 1.5), maxIntervalMs);
  }
}

async function downloadVideoFromSignedUrl(
  videoUrl: string,
  deps: TikTokFetchDeps = {},
): Promise<Uint8Array> {
  let url: URL;
  try {
    url = new URL(videoUrl);
  } catch {
    throw new TikTokInputError("Liên kết video trong kho riêng không hợp lệ.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new TikTokInputError("Liên kết video không hợp lệ.");
  }

  const doFetch = deps.fetch ?? globalThis.fetch.bind(globalThis);
  let response: Response;
  try {
    response = await doFetch(videoUrl, {
      method: "GET",
      signal: AbortSignal.timeout(DEFAULT_UPLOAD_TIMEOUT_MS),
    });
  } catch {
    throw new TikTokInputError("Không tải được tệp video từ kho riêng để gửi lên TikTok.");
  }
  if (!response.ok) {
    throw new TikTokInputError("Không tải được tệp video từ kho riêng để gửi lên TikTok.");
  }

  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength <= 0 || bytes.byteLength > MAX_VIDEO_BYTES) {
    throw new TikTokInputError("Tệp video rỗng hoặc vượt quá giới hạn 45 MB.");
  }
  return bytes;
}

/**
 * Luồng đăng trực tiếp (Direct Post) video lên TikTok:
 * 1. `creator_info/query` → lấy `privacy_level_options` và `max_video_post_duration_sec`.
 * 2. Tải video từ Supabase (signed URL, phía server).
 * 3. `video/init` (1 chunk `FILE_UPLOAD`).
 * 4. `PUT upload_url` với `Content-Type: video/mp4` và `Content-Range: bytes 0-(n-1)/n`.
 * 5. Thăm dò `status/fetch` tối đa ~90 giây; nếu hết thời gian vẫn đang xử lý thì trả `outcome: "processing"`.
 */
export async function publishTikTokVideo(
  input: TikTokVideoPublishInput,
  deps: TikTokFetchDeps = {},
): Promise<TikTokVideoPublishResult> {
  assertAccessToken(input.accessToken);
  if (countUnicodeChars(input.caption) > TIKTOK_CAPTION_MAX_CHARS) {
    throw new TikTokInputError(
      `Chú thích TikTok tối đa ${TIKTOK_CAPTION_MAX_CHARS} ký tự. Hãy rút gọn trước khi đăng.`,
    );
  }

  const creator = await queryTikTokCreatorInfo(input.accessToken, deps);
  if (
    typeof input.durationSeconds === "number" &&
    creator.maxVideoPostDurationSec !== null &&
    input.durationSeconds > creator.maxVideoPostDurationSec
  ) {
    throw new TikTokInputError(
      `Video dài quá giới hạn tài khoản TikTok (${creator.maxVideoPostDurationSec} giây).`,
    );
  }

  const { privacyLevel, sandboxOnly } = resolveTikTokPrivacyLevel(
    creator.privacyLevelOptions,
    input.requestedPrivacyLevel,
  );

  const videoBytes = await downloadVideoFromSignedUrl(input.videoUrl, deps);

  const { publishId, uploadUrl } = await initTikTokVideoPublish(
    {
      accessToken: input.accessToken,
      caption: input.caption,
      privacyLevel,
      videoSize: videoBytes.byteLength,
      disableDuet: input.disableDuet,
      disableComment: input.disableComment,
      disableStitch: input.disableStitch,
    },
    deps,
  );

  input.onPublishInitiated?.(publishId, privacyLevel);

  await uploadTikTokVideoChunk(uploadUrl, videoBytes, deps);

  const polled = await pollTikTokPublishStatus(
    {
      accessToken: input.accessToken,
      publishId,
      timeoutMs: input.poll?.timeoutMs ?? DEFAULT_POLL_TIMEOUT_MS,
      intervalMs: input.poll?.intervalMs ?? DEFAULT_POLL_INTERVAL_MS,
      maxIntervalMs: input.poll?.maxIntervalMs ?? DEFAULT_POLL_MAX_INTERVAL_MS,
    },
    deps,
  );

  if (polled.outcome === "processing") {
    return {
      outcome: "processing",
      publishId,
      privacyLevel,
      sandboxOnly,
    };
  }

  return {
    outcome: "complete",
    publishId,
    platformPostId: polled.publiclyAvailablePostId ?? publishId,
    privacyLevel,
    sandboxOnly,
    hasPublicLink: Boolean(polled.publiclyAvailablePostId) && privacyLevel !== "SELF_ONLY",
  };
}
