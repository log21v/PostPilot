import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({ default: () => null }));
vi.mock("next/link", () => ({ default: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import { approvalActionLabel, outcomeMessage } from "../../duyet/_components/ApprovalView";
import { formatCustomDateTime, formatTimezoneLabel } from "../../lich/_components/ScheduleView";

const ROOT = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

describe("MT-P4: map lỗi đăng bài và nhãn thao tác duyệt", () => {
  it("dịch 'unknown' sang câu thường ngày không dùng thuật ngữ đối soát", () => {
    const msg = outcomeMessage({ channel: "facebook", status: "failed", error: "unknown" });
    expect(msg).toContain("Facebook/Instagram");
    expect(msg).not.toContain("đối soát");
    expect(msg).not.toContain("unknown");
  });

  it("map lỗi token/rate-limit/ảnh/mạng và ẩn lỗi kỹ thuật thô", () => {
    expect(outcomeMessage({ channel: "facebook", status: "failed", error: "OAuthException: token expired" }))
      .toContain("Cài đặt");
    expect(outcomeMessage({ channel: "instagram", status: "failed", error: "HTTP 429 rate limit reached" }))
      .toContain("giới hạn");
    expect(outcomeMessage({ channel: "instagram", status: "failed", error: "Invalid image aspect ratio" }))
      .toContain("Ảnh đính kèm");
    expect(outcomeMessage({ channel: "facebook", status: "failed", error: "ETIMEDOUT fetch failed" }))
      .toContain("gián đoạn");
    expect(outcomeMessage({ channel: "facebook", status: "failed", error: "GraphMethodException {code: 100}" }))
      .toBe("Chưa đăng được bài lên kênh này. Bạn kiểm tra kết nối kênh rồi thử lại.");
  });

  it("giữ nguyên thông điệp tiếng Việt thân thiện khi không chứa mã kỹ thuật", () => {
    expect(
      outcomeMessage({
        channel: "facebook",
        status: "failed",
        message: "Bài chưa được duyệt nên chưa thể đăng.",
      }),
    ).toBe("Bài chưa được duyệt nên chưa thể đăng.");
  });

  it("fallback nhãn thao tác duyệt lạ sang 'Thao tác khác' thay vì enum thô", () => {
    expect(approvalActionLabel("approve")).toBe("duyệt");
    expect(approvalActionLabel("some_unknown_enum")).toBe("Thao tác khác");
  });
});

describe("MT-P4: định dạng múi giờ và giờ đăng tự chọn", () => {
  it("đổi Asia/Ho_Chi_Minh sang Giờ Việt Nam (GMT+7)", () => {
    expect(formatTimezoneLabel("Asia/Ho_Chi_Minh")).toBe("Giờ Việt Nam (GMT+7)");
  });

  it("định dạng datetime-local sang HH:mm, DD/MM/YYYY", () => {
    expect(formatCustomDateTime("2026-12-09T09:00")).toBe("09:00, 09/12/2026");
  });
});

describe("MT-P4: chống lộ mã kỹ thuật, tên model và chữ bản mẫu trên UI", () => {
  it("không lộ mã kiểm tra, tên model, Gemini, F1 trong tao-noi-dung", () => {
    const flagCard = readProjectFile("app/(app)/[workspace]/tao-noi-dung/_components/FlagCard.tsx");
    expect(flagCard).not.toContain("Mã kiểm tra");

    const draftReport = readProjectFile("app/(app)/[workspace]/tao-noi-dung/_components/DraftReport.tsx");
    expect(draftReport).not.toContain("Model viết");
    expect(draftReport).not.toContain("Model kiểm tra");

    const progress = readProjectFile("app/(app)/[workspace]/tao-noi-dung/_components/PipelineProgress.tsx");
    expect(progress).not.toContain("Thời gian gọi Gemini");

    const facts = readProjectFile("app/(app)/[workspace]/tao-noi-dung/_components/FactsReview.tsx");
    expect(facts).not.toContain("<span>{fact.id}</span>");

    const drafts = readProjectFile("app/(app)/[workspace]/tao-noi-dung/_components/DraftsReview.tsx");
    expect(drafts).toContain("Dừng sửa");
    expect(drafts).not.toContain("Hủy hàng đợi");

    const actions = readProjectFile("app/(app)/[workspace]/tao-noi-dung/actions.ts");
    expect(actions).not.toContain("của workspace này");
  });

  it("không còn chữ 'Mẫu giao diện' hay 'Đã lưu (bản mẫu)' ở lich, so-lieu, cai-dat", () => {
    const files = [
      "app/(app)/[workspace]/lich/page.tsx",
      "app/(app)/[workspace]/lich/_components/ScheduleView.tsx",
      "app/(app)/[workspace]/so-lieu/page.tsx",
      "app/(app)/[workspace]/cai-dat/page.tsx",
      "app/(app)/[workspace]/cai-dat/_components/SettingsTabs.tsx",
    ];
    for (const file of files) {
      const src = readProjectFile(file);
      expect(src, file).not.toContain("Mẫu giao diện");
      expect(src, file).not.toContain("(mẫu giao diện)");
      expect(src, file).not.toContain("Đã lưu (bản mẫu)");
    }
  });
});
