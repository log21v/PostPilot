// Người giữ: Thùy. Hồ sơ doanh nghiệp: đọc hồ sơ ĐÃ XÁC NHẬN của workspace cho pipeline viết bài.
// Chưa có hồ sơ (hoặc DB chưa chạy migration 0014) → dùng hồ sơ mẫu như trước (DEMO_BRANDS), ghi rõ nguồn.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BrandProfileDraft } from "./brand";
import { DEMO_BRANDS } from "./brand";
import {
  AiProfileSchema,
  StoredBusinessInputSchema,
  profileToBrandDraft,
  profileToSegments,
  type AiProfile,
  type BusinessInput,
} from "./businessProfileSchema";
import { DEMO_SEGMENTS, WORKSPACES_WITHOUT_SEGMENTS, type AudienceSegmentDraft } from "./segments";

export type ProfileStatus = "none" | "draft" | "confirmed";

export interface StoredBusinessProfile {
  input: BusinessInput | null;
  ai: AiProfile | null;
  status: ProfileStatus;
  model: string | null;
  generatedAt: string | null;
  confirmedAt: string | null;
}

export interface WorkspaceBrand {
  brand: BrandProfileDraft;
  segments: readonly AudienceSegmentDraft[];
  source: "profile" | "demo";
}

const EMPTY: StoredBusinessProfile = {
  input: null,
  ai: null,
  status: "none",
  model: null,
  generatedAt: null,
  confirmedAt: null,
};

/** Đọc dòng `brand_profiles` của workspace (lọc theo workspace_id của Membership). Lỗi/thiếu cột → hồ sơ rỗng. */
export async function loadStoredBusinessProfile(db: SupabaseClient, workspaceId: string): Promise<StoredBusinessProfile> {
  try {
    const { data, error } = await db
      .from("brand_profiles")
      .select("business_input, ai_profile, profile_status, profile_model, generated_at, confirmed_at")
      .eq("workspace_id", workspaceId)
      .maybeSingle();
    if (error || !data) return EMPTY;
    const row = data as Record<string, unknown>;
    const input = StoredBusinessInputSchema.safeParse(row.business_input);
    const ai = AiProfileSchema.safeParse(row.ai_profile);
    const status = row.profile_status === "draft" || row.profile_status === "confirmed" ? row.profile_status : "none";
    return {
      input: input.success ? input.data : null,
      ai: ai.success ? ai.data : null,
      status: ai.success ? status : "none",
      model: typeof row.profile_model === "string" ? row.profile_model : null,
      generatedAt: typeof row.generated_at === "string" ? row.generated_at : null,
      confirmedAt: typeof row.confirmed_at === "string" ? row.confirmed_at : null,
    };
  } catch {
    return EMPTY;
  }
}

/** Hồ sơ mẫu khi workspace chưa có hồ sơ đã xác nhận. Từ không dùng KHÔNG còn viết cứng (Long 06/12): lấy từ hồ sơ DN. */
export function demoWorkspaceBrand(workspaceSlug: string): WorkspaceBrand | null {
  const brand = DEMO_BRANDS[workspaceSlug];
  if (!brand) return null;
  return {
    brand,
    segments: WORKSPACES_WITHOUT_SEGMENTS.has(workspaceSlug) ? [] : DEMO_SEGMENTS,
    source: "demo",
  };
}

/** Chọn hồ sơ cho pipeline: hồ sơ DN đã xác nhận → dùng; không thì hồ sơ mẫu (nếu có). */
export function resolveWorkspaceBrand(workspaceSlug: string, stored: StoredBusinessProfile): WorkspaceBrand | null {
  if (stored.status === "confirmed" && stored.input && stored.ai) {
    return {
      brand: profileToBrandDraft(workspaceSlug, stored.input, stored.ai),
      segments: profileToSegments(stored.ai),
      source: "profile",
    };
  }
  return demoWorkspaceBrand(workspaceSlug);
}

export async function loadWorkspaceBrand(
  db: SupabaseClient,
  workspaceId: string,
  workspaceSlug: string,
): Promise<WorkspaceBrand | null> {
  return resolveWorkspaceBrand(workspaceSlug, await loadStoredBusinessProfile(db, workspaceId));
}
