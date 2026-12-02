// Người giữ: Ngân (C15). Đăng ảnh + caption lên Instagram professional qua Graph API.
// Hai bước: tạo container POST /{ig_id}/media rồi đăng POST /{ig_id}/media_publish.
import "server-only";
import type { ChannelType } from "@/lib/types/db";
import {
  assertCaption,
  assertImageUrl,
  postGraphEdge,
  resolveGraphVersion,
  type MetaFetchDeps,
} from "./facebook";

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
