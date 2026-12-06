import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  addFlagsToReviews,
  checkCrossPlatformVideo,
  checkInstagramCarouselRatios,
  instagramProcessedRatio,
  loadDraftMedia,
} from "./crossPlatformVideo";

const VID = "11111111-1111-4111-8111-111111111111";
const IMG = "22222222-2222-4222-8222-222222222222";

describe("Giấy 2.20 T4 — dùng chung video cho TikTok và Instagram", () => {
  it("bản Instagram có video trùng bản TikTok → 1 cờ Nên xem lại gắn vào bản Instagram", () => {
    const out = checkCrossPlatformVideo(
      [
        { ref: "tiktok:public", channel: "tiktok", assetIds: [VID] },
        { ref: "instagram:public", channel: "instagram", assetIds: [VID] },
        { ref: "facebook:public", channel: "facebook", assetIds: [VID] },
      ],
      new Set([VID]),
    );
    expect([...out.keys()]).toEqual(["instagram:public"]);
    expect(out.get("instagram:public")![0]).toMatchObject({ rule_id: "IG_CROSSPOST_VIDEO", severity: "review", overridable: true });
    expect(out.get("instagram:public")![0].policy_source).toContain("Watermark");
  });

  it("không cờ khi: không có TikTok, ảnh (không phải video), hoặc khác video", () => {
    expect(checkCrossPlatformVideo([{ ref: "instagram:public", channel: "instagram", assetIds: [VID] }], new Set([VID])).size).toBe(0);
    expect(
      checkCrossPlatformVideo(
        [
          { ref: "tiktok:public", channel: "tiktok", assetIds: [IMG] },
          { ref: "instagram:public", channel: "instagram", assetIds: [IMG] },
        ],
        new Set([VID]),
      ).size,
    ).toBe(0);
    expect(
      checkCrossPlatformVideo(
        [
          { ref: "tiktok:public", channel: "tiktok", assetIds: [VID] },
          { ref: "instagram:public", channel: "instagram", assetIds: [IMG] },
        ],
        new Set([VID]),
      ).size,
    ).toBe(0);
  });

  it("addFlagsToReviews gắn cờ, tính lại needs_review, không gắn trùng", () => {
    const flag = checkCrossPlatformVideo(
      [
        { ref: "tiktok:public", channel: "tiktok", assetIds: [VID] },
        { ref: "instagram:public", channel: "instagram", assetIds: [VID] },
      ],
      new Set([VID]),
    );
    const reviews = [
      { ref: "instagram:public", flags: [], blocking: false, needs_review: false },
      { ref: "tiktok:public", flags: [], blocking: false, needs_review: false },
    ];
    const once = addFlagsToReviews(reviews, flag);
    expect(once[0]).toMatchObject({ needs_review: true, blocking: false });
    expect(once[0].flags).toHaveLength(1);
    expect(once[1].flags).toHaveLength(0);
    expect(addFlagsToReviews(once, flag)[0].flags).toHaveLength(1);
  });

  it("loadDraftMedia đọc theo workspace; không có bản Instagram thì không đọc DB", async () => {
    const calls: string[] = [];
    const db = {
      from(table: string) {
        calls.push(table);
        const chain: Record<string, unknown> = {};
        for (const m of ["select", "eq"]) chain[m] = () => chain;
        chain.in = async () =>
          table === "variants"
            ? { data: [{ id: "v-tt", asset_ids: [VID] }, { id: "v-ig", asset_ids: [VID] }], error: null }
            : { data: [{ id: VID, kind: "video", mime_type: "video/mp4" }], error: null };
        return chain;
      },
    } as unknown as SupabaseClient;
    const res = await loadDraftMedia(db, "ws-1", [
      { variantId: "v-tt", ref: "tiktok:public", channel: "tiktok" },
      { variantId: "v-ig", ref: "instagram:public", channel: "instagram" },
      { variantId: "v-fb", ref: "facebook:public", channel: "facebook" },
    ]);
    expect(res.drafts.map((d) => d.ref)).toEqual(["tiktok:public", "instagram:public"]);
    expect([...res.videoAssetIds]).toEqual([VID]);
    expect(calls).toEqual(["variants", "assets"]);

    calls.length = 0;
    const none = await loadDraftMedia(db, "ws-1", [{ variantId: "v-tt", ref: "tiktok:public", channel: "tiktok" }]);
    expect(none.drafts).toEqual([]);
    expect(calls).toEqual([]);
  });
});

describe("Long 07/12 (#4) — bộ nhiều ảnh Instagram lẫn tỉ lệ ngang/dọc/vuông", () => {
  const A = "a", B = "b", C = "c";
  it("tỉ lệ sau xử lý: dọc hơn 4:5 về 0,8; ngang hơn 1,91 về 1,91; vuông giữ 1", () => {
    expect(instagramProcessedRatio(1080, 1920)).toBe(0.8);
    expect(instagramProcessedRatio(3000, 1000)).toBe(1.91);
    expect(instagramProcessedRatio(1000, 1000)).toBe(1);
  });

  it("ảnh dọc 4:5 lẫn ảnh ngang 16:9 → 1 cờ Nên xem lại; cùng tỉ lệ (kể cả 3:4 và 9:16 đều về 4:5) → không cờ", () => {
    const dims = new Map([
      [A, { width: 1080, height: 1350 }],
      [B, { width: 1920, height: 1080 }],
      [C, { width: 1080, height: 1920 }],
    ]);
    const mixed = checkInstagramCarouselRatios([{ ref: "instagram:public", channel: "instagram", assetIds: [A, B] }], dims);
    expect(mixed.get("instagram:public")?.[0]).toMatchObject({ rule_id: "IG_CAROUSEL_MIXED_RATIO", severity: "review", overridable: true });
    const same = checkInstagramCarouselRatios([{ ref: "instagram:public", channel: "instagram", assetIds: [A, C] }], dims);
    expect(same.size).toBe(0);
    const single = checkInstagramCarouselRatios([{ ref: "instagram:public", channel: "instagram", assetIds: [B] }], dims);
    expect(single.size).toBe(0);
    const fb = checkInstagramCarouselRatios([{ ref: "facebook:public", channel: "facebook", assetIds: [A, B] }], dims);
    expect(fb.size).toBe(0);
  });
});
