import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addFlagsToReviews, checkCrossPlatformVideo, loadDraftMedia } from "./crossPlatformVideo";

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

  it("loadDraftMedia đọc theo workspace; thiếu TikTok hoặc Instagram thì không đọc DB", async () => {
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
    const none = await loadDraftMedia(db, "ws-1", [{ variantId: "v-ig", ref: "instagram:public", channel: "instagram" }]);
    expect(none.drafts).toEqual([]);
    expect(calls).toEqual([]);
  });
});
