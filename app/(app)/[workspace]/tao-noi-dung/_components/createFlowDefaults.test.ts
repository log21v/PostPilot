import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getCreateFlow } from "../../_demo/data";

const EXPECTED_PLACEHOLDER = "Có thể dán link, link kèm yêu cầu, hoặc chỉ mô tả ý tưởng.";

describe("Màn Tạo bài mới: không điền sẵn dữ liệu mẫu", () => {
  it("mọi workspace mẫu đều có defaultSourceValue rỗng và đúng placeholder", () => {
    for (const slug of ["ecomdy-demo", "nang-san-truong-studio", "thuong-hieu-moi"]) {
      const flow = getCreateFlow(slug);
      expect(flow.defaultSourceValue, slug).toBe("");
      expect(flow.sourcePlaceholder, slug).toBe(EXPECTED_PLACEHOLDER);
    }
  });

  it("CreateContentFlow không lặp hint dưới ô source-input và khởi tạo sourceText rỗng khi tạo mới", () => {
    const src = fs.readFileSync(
      path.join(
        process.cwd(),
        "app/(app)/[workspace]/tao-noi-dung/_components/CreateContentFlow.tsx",
      ),
      "utf8",
    );
    expect(src).not.toContain('hint="Có thể dán link, link kèm yêu cầu, hoặc chỉ mô tả ý tưởng."');
    expect(src).not.toContain("data.defaultSourceValue");
    expect(src).not.toContain("newsroom.tiktok.com");
  });
});
