// Người giữ: Ngân (C15). Đăng ảnh + caption lên Instagram professional qua Graph API.
// Hai bước: tạo container POST /{ig_id}/media rồi đăng POST /{ig_id}/media_publish.
import "server-only";
import type { ChannelType } from "@/lib/types/db";
import {
  assertCaption,
  assertImageUrl,
  getGraphFields,
  mapWithConcurrency,
  MetaInputError,
  MetaRejectionError,
  MetaUnknownError,
  postGraphEdge,
  resolveGraphVersion,
  type MetaFetchDeps,
} from "./facebook";
import { MAX_INSTAGRAM_IMAGES } from "./limits";

export interface InstagramPhotoPublishInput {
  /** IG user ID (tài khoản professional liên kết Page). */
  igId: string;
  /** URL ảnh tải được từ Internet (URL ký tạm, hạn ≥ 1 giờ cho container). */
  imageUrl: string;
  caption: string;
  accessToken: string;
  /** Mặc định lấy từ serverEnv().META_GRAPH_VERSION; truyền vào để test. */
  version?: string;
}

export interface InstagramPhotoPublishResult {
  /** ID media Instagram sau khi đăng, lưu vào PublishRecord.platform_post_id. */
  platformPostId: string;
  /** ID container đã tạo (hết hạn sau 24 giờ), để đối chiếu khi cần. */
  containerId: string;
}

/**
 * Đăng ảnh + caption lên Instagram:
 * 1. POST /{ig_id}/media body image_url, caption, access_token → container id.
 * 2. POST /{ig_id}/media_publish body creation_id, access_token → media id.
 * Caption không đặt trên URL; lỗi Meta và lỗi mạng phân biệt bằng lớp lỗi ở facebook.ts.
 */
export async function publishInstagramPhoto(
  input: InstagramPhotoPublishInput,
  deps: MetaFetchDeps = {},
): Promise<InstagramPhotoPublishResult> {
  const channel: ChannelType = "instagram";
  const version = resolveGraphVersion(channel, input.version);
  const imageUrl = assertImageUrl(channel, input.imageUrl);
  const caption = assertCaption(channel, input.caption);

  const container = await postGraphEdge({
    channel,
    action: "tạo khung ảnh để đăng",
    version,
    id: input.igId,
    idLabel: "ID tài khoản Instagram",
    edge: "media",
    fields: { image_url: imageUrl, caption },
    accessToken: input.accessToken,
    fetch: deps.fetch,
  });

  const published = await postGraphEdge({
    channel,
    action: "đăng bài",
    version,
    id: input.igId,
    idLabel: "ID tài khoản Instagram",
    edge: "media_publish",
    fields: { creation_id: container.id },
    accessToken: input.accessToken,
    fetch: deps.fetch,
  });

  return { platformPostId: published.id, containerId: container.id };
}

export type InstagramContainerStatus =
  | "FINISHED"
  | "IN_PROGRESS"
  | "PUBLISHED"
  | "ERROR"
  | "EXPIRED"
  | "UNKNOWN";

export interface InstagramContainerStatusInput {
  containerId: string;
  accessToken: string;
  /** Mặc định lấy từ serverEnv().META_GRAPH_VERSION; truyền vào để test. */
  version?: string;
}

export interface WaitForContainerOptions {
  containerId: string;
  accessToken: string;
  version?: string;
  /** Tổng thời gian chờ tối đa (ms), mặc định 40_000 (40 giây). */
  timeoutMs?: number;
  /** Khoảng nghỉ ban đầu giữa các lần poll (ms), mặc định 1_000 (1 giây). */
  intervalMs?: number;
  /** Khoảng nghỉ tối đa khi backoff (ms), mặc định 3_000 (3 giây). */
  maxIntervalMs?: number;
  /** Nhãn hiển thị trong thông báo lỗi tiếng Việt (ví dụ "khung ảnh 2"). */
  label?: string;
}

export interface InstagramPollDeps extends MetaFetchDeps {
  /** Thay bằng hàm ngủ giả trong unit test để chạy nhanh. */
  sleep?: (ms: number) => Promise<void>;
  /** Thay bằng đồng hồ giả trong unit test. */
  now?: () => number;
}

export interface InstagramCarouselPublishInput {
  /** IG user ID (tài khoản professional liên kết Page). */
  igId: string;
  /** Danh sách URL ảnh theo thứ tự muốn hiển thị (2..MAX_INSTAGRAM_IMAGES). */
  imageUrls: readonly string[];
  caption: string;
  accessToken: string;
  /** Mặc định lấy từ serverEnv().META_GRAPH_VERSION; truyền vào để test. */
  version?: string;
  /** Gọi ngay trước bước công khai cuối POST /{igId}/media_publish. */
  onFinalPublishStart?: () => void;
  /** Tùy chọn poll container (dùng cho test hoặc giới hạn ngân sách thời gian). */
  poll?: {
    timeoutMs?: number;
    intervalMs?: number;
    maxIntervalMs?: number;
  };
}

export interface InstagramCarouselPublishResult {
  /** ID bài carousel Instagram sau khi đăng, lưu vào PublishRecord.platform_post_id. */
  platformPostId: string;
  /** ID parent container CAROUSEL đã tạo. */
  containerId: string;
  /** Danh sách ID child container theo đúng thứ tự ảnh đầu vào. */
  childContainerIds: string[];
}

const DEFAULT_CONTAINER_POLL_TIMEOUT_MS = 40_000;
const DEFAULT_CONTAINER_POLL_INTERVAL_MS = 1_000;
const DEFAULT_CONTAINER_POLL_MAX_INTERVAL_MS = 3_000;
const IG_CHILD_CONCURRENCY = 4;

/**
 * Lấy trạng thái xử lý của một container Instagram:
 * GET /{version}/{containerId}?fields=status_code (token đặt trong header Authorization: Bearer).
 */
export async function getInstagramContainerStatus(
  input: InstagramContainerStatusInput,
  deps: MetaFetchDeps = {},
): Promise<InstagramContainerStatus> {
  const channel: ChannelType = "instagram";
  const version = resolveGraphVersion(channel, input.version);
  const payload = await getGraphFields({
    channel,
    action: "kiểm tra trạng thái khung ảnh",
    version,
    id: input.containerId,
    idLabel: "ID khung ảnh Instagram",
    fields: "status_code",
    accessToken: input.accessToken,
    fetch: deps.fetch,
  });
  const raw = payload.status_code;
  if (typeof raw !== "string" || !raw.trim()) {
    throw new MetaUnknownError(
      channel,
      "Không đọc được trạng thái khung ảnh Instagram. Vui lòng thử lại.",
    );
  }
  const code = raw.trim().toUpperCase();
  if (
    code === "FINISHED" ||
    code === "IN_PROGRESS" ||
    code === "PUBLISHED" ||
    code === "ERROR" ||
    code === "EXPIRED"
  ) {
    return code;
  }
  return "UNKNOWN";
}

/**
 * Poll trạng thái container Instagram với backoff tăng dần (mặc định 1s → 3s, tổng tối đa 40s).
 * FINISHED/PUBLISHED → trả về; ERROR/EXPIRED/quá hạn → ném MetaRejectionError tiếng Việt
 * (bài chưa công khai nên thử lại an toàn).
 */
export async function waitForContainerFinished(
  options: WaitForContainerOptions,
  deps: InstagramPollDeps = {},
): Promise<"FINISHED" | "PUBLISHED"> {
  const channel: ChannelType = "instagram";
  const timeoutMs = options.timeoutMs ?? DEFAULT_CONTAINER_POLL_TIMEOUT_MS;
  const maxIntervalMs = options.maxIntervalMs ?? DEFAULT_CONTAINER_POLL_MAX_INTERVAL_MS;
  let intervalMs = Math.max(1, options.intervalMs ?? DEFAULT_CONTAINER_POLL_INTERVAL_MS);
  const label = options.label ?? "khung ảnh";
  const now = deps.now ?? (() => Date.now());
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const deadline = now() + timeoutMs;

  while (true) {
    const status = await getInstagramContainerStatus(
      {
        containerId: options.containerId,
        accessToken: options.accessToken,
        version: options.version,
      },
      deps,
    );
    if (status === "FINISHED" || status === "PUBLISHED") {
      return status;
    }
    if (status === "ERROR") {
      throw new MetaRejectionError(
        channel,
        400,
        `Instagram báo lỗi khi xử lý ${label}. Hãy kiểm tra lại ảnh rồi thử đăng lại.`,
      );
    }
    if (status === "EXPIRED") {
      throw new MetaRejectionError(
        channel,
        400,
        `Khung ảnh Instagram (${label}) đã hết hạn trước khi đăng. Hãy thử đăng lại.`,
      );
    }
    const remaining = deadline - now();
    if (remaining <= 0) {
      throw new MetaRejectionError(
        channel,
        408,
        `Instagram xử lý ${label} quá lâu (hết thời gian chờ). Vui lòng thử đăng lại.`,
      );
    }
    await sleep(Math.min(intervalMs, remaining));
    intervalMs = Math.min(Math.round(intervalMs * 1.5), maxIntervalMs);
  }
}

/**
 * Đăng bài nhiều ảnh (carousel) lên Instagram:
 * 1. Tạo từng child container (song song tối đa 4) với { image_url, is_carousel_item: "true" } (KHÔNG caption),
 *    giữ đúng thứ tự ảnh đầu vào; chờ từng child FINISHED.
 * 2. Tạo parent container { media_type: "CAROUSEL", children: childIds.join(","), caption }; chờ parent FINISHED.
 * 3. Gọi onFinalPublishStart() rồi POST /{ig_id}/media_publish { creation_id: parent.id }.
 */
export async function publishInstagramCarousel(
  input: InstagramCarouselPublishInput,
  deps: InstagramPollDeps = {},
): Promise<InstagramCarouselPublishResult> {
  const channel: ChannelType = "instagram";
  const version = resolveGraphVersion(channel, input.version);
  const caption = assertCaption(channel, input.caption);

  if (!Array.isArray(input.imageUrls) || input.imageUrls.length < 2) {
    throw new MetaInputError(channel, "Bài nhiều ảnh Instagram (carousel) cần ít nhất 2 ảnh.");
  }
  if (input.imageUrls.length > MAX_INSTAGRAM_IMAGES) {
    throw new MetaInputError(
      channel,
      `Instagram chỉ nhận tối đa ${MAX_INSTAGRAM_IMAGES} ảnh mỗi bài.`,
    );
  }
  const cleanUrls = input.imageUrls.map((url) => assertImageUrl(channel, url));

  const childContainerIds = await mapWithConcurrency(
    cleanUrls,
    IG_CHILD_CONCURRENCY,
    async (imageUrl, idx) => {
      const child = await postGraphEdge({
        channel,
        action: `tạo khung ảnh ${idx + 1}`,
        version,
        id: input.igId,
        idLabel: "ID tài khoản Instagram",
        edge: "media",
        fields: { image_url: imageUrl, is_carousel_item: "true" },
        accessToken: input.accessToken,
        fetch: deps.fetch,
      });
      return child.id;
    },
  );

  await mapWithConcurrency(
    childContainerIds,
    IG_CHILD_CONCURRENCY,
    async (childId, idx) => {
      await waitForContainerFinished(
        {
          containerId: childId,
          accessToken: input.accessToken,
          version,
          label: `ảnh ${idx + 1}`,
          ...input.poll,
        },
        deps,
      );
    },
  );

  const parent = await postGraphEdge({
    channel,
    action: "tạo khung bài nhiều ảnh",
    version,
    id: input.igId,
    idLabel: "ID tài khoản Instagram",
    edge: "media",
    fields: {
      media_type: "CAROUSEL",
      children: childContainerIds.join(","),
      caption,
    },
    accessToken: input.accessToken,
    fetch: deps.fetch,
  });

  await waitForContainerFinished(
    {
      containerId: parent.id,
      accessToken: input.accessToken,
      version,
      label: "khung bài nhiều ảnh",
      ...input.poll,
    },
    deps,
  );

  input.onFinalPublishStart?.();

  const published = await postGraphEdge({
    channel,
    action: "đăng bài nhiều ảnh",
    version,
    id: input.igId,
    idLabel: "ID tài khoản Instagram",
    edge: "media_publish",
    fields: { creation_id: parent.id },
    accessToken: input.accessToken,
    fetch: deps.fetch,
  });

  return {
    platformPostId: published.id,
    containerId: parent.id,
    childContainerIds,
  };
}

export interface InstagramReelPublishInput {
  /** IG user ID (tài khoản professional liên kết Page). */
  igId: string;
  /** URL ký tạm trỏ tới file video MP4/MOV (hạn ≥ 1 giờ). */
  videoUrl: string;
  caption: string;
  accessToken: string;
  /** Mặc định lấy từ serverEnv().META_GRAPH_VERSION; truyền vào để test. */
  version?: string;
  /** Gọi ngay trước bước công khai cuối POST /{igId}/media_publish. */
  onFinalPublishStart?: () => void;
  /** Tùy chọn poll container (mặc định chờ tối đa 90 giây). */
  poll?: {
    timeoutMs?: number;
    intervalMs?: number;
    maxIntervalMs?: number;
  };
}

export interface InstagramReelPublishResult {
  /** ID Reel Instagram sau khi đăng, lưu vào PublishRecord.platform_post_id. */
  platformPostId: string;
  /** ID container REELS đã tạo. */
  containerId: string;
}

const DEFAULT_REEL_POLL_TIMEOUT_MS = 90_000;
const DEFAULT_REEL_POLL_INTERVAL_MS = 2_000;
const DEFAULT_REEL_POLL_MAX_INTERVAL_MS = 5_000;

/**
 * Đăng video Reels lên Instagram:
 * 1. POST /{ig_id}/media { media_type: "REELS", video_url, caption, share_to_feed: "true" }.
 * 2. Poll GET /{container_id}?fields=status_code cho tới FINISHED (mặc định tối đa ~90 giây).
 * 3. Gọi onFinalPublishStart() rồi POST /{ig_id}/media_publish { creation_id }.
 */
export async function publishInstagramReel(
  input: InstagramReelPublishInput,
  deps: InstagramPollDeps = {},
): Promise<InstagramReelPublishResult> {
  const channel: ChannelType = "instagram";
  const version = resolveGraphVersion(channel, input.version);
  const videoUrl = assertImageUrl(channel, input.videoUrl);
  const caption = assertCaption(channel, input.caption);

  const container = await postGraphEdge({
    channel,
    action: "tạo khung video Reels",
    version,
    id: input.igId,
    idLabel: "ID tài khoản Instagram",
    edge: "media",
    fields: {
      media_type: "REELS",
      video_url: videoUrl,
      caption,
      share_to_feed: "true",
    },
    accessToken: input.accessToken,
    fetch: deps.fetch,
  });

  await waitForContainerFinished(
    {
      containerId: container.id,
      accessToken: input.accessToken,
      version,
      timeoutMs: input.poll?.timeoutMs ?? DEFAULT_REEL_POLL_TIMEOUT_MS,
      intervalMs: input.poll?.intervalMs ?? DEFAULT_REEL_POLL_INTERVAL_MS,
      maxIntervalMs: input.poll?.maxIntervalMs ?? DEFAULT_REEL_POLL_MAX_INTERVAL_MS,
      label: "video Reels",
    },
    deps,
  );

  input.onFinalPublishStart?.();

  const published = await postGraphEdge({
    channel,
    action: "đăng video Reels",
    version,
    id: input.igId,
    idLabel: "ID tài khoản Instagram",
    edge: "media_publish",
    fields: { creation_id: container.id },
    accessToken: input.accessToken,
    fetch: deps.fetch,
  });

  return {
    platformPostId: published.id,
    containerId: container.id,
  };
}
