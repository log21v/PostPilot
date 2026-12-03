import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { cleanUrlCandidate, parseUserInput } from "./parseInput";
import { fetchSource, fetchSources } from "./fetchSource";

describe("parseUserInput", () => {
  it("tách đúng ví dụ link kèm yêu cầu có dấu chấm cuối URL và cụm dẫn", () => {
    const input =
      "Đây là link bài viết https://www.vinmec.com/vie/bai-viet/cac-bien-phap-phong-chong-tu-tu-vi. Hãy xem qua nội dung bài viết đó, lấy các ý chính và kèm lời khuyên bảo vệ sức khỏe tinh thần.";
    const parsed = parseUserInput(input);
    expect(parsed).toEqual({
      urls: ["https://www.vinmec.com/vie/bai-viet/cac-bien-phap-phong-chong-tu-tu-vi"],
      userBrief:
        "Hãy xem qua nội dung bài viết đó, lấy các ý chính và kèm lời khuyên bảo vệ sức khỏe tinh thần.",
      kind: "links_with_brief",
    });
  });

  it("chỉ dán link (kể cả dính dấu câu cuối) → links_only", () => {
    expect(parseUserInput("https://example.com/bai-viet.")).toEqual({
      urls: ["https://example.com/bai-viet"],
      userBrief: "",
      kind: "links_only",
    });
    expect(parseUserInput("Đây là link bài viết: (https://example.com/a?x=1),")).toEqual({
      urls: ["https://example.com/a?x=1"],
      userBrief: "",
      kind: "links_only",
    });
    expect(parseUserInput("https://example.com/1!\nhttps://example.com/2;")).toEqual({
      urls: ["https://example.com/1", "https://example.com/2"],
      userBrief: "",
      kind: "links_only",
    });
  });

  it("chỉ chữ (không có link) → text_only", () => {
    const text = "Viết bài chia sẻ 3 thói quen giúp ngủ ngon hơn cho dân văn phòng.";
    expect(parseUserInput(text)).toEqual({
      urls: [],
      userBrief: text,
      kind: "text_only",
    });
    expect(parseUserInput("   ")).toEqual({
      urls: [],
      userBrief: "",
      kind: "text_only",
    });
  });

  it("4 link → chỉ lấy tối đa 3 link đầu tiên", () => {
    const input = [
      "https://a.example.com/1.",
      "https://b.example.com/2,",
      "https://c.example.com/3;",
      "https://d.example.com/4!",
      "Tóm tắt điểm chung của các bài này.",
    ].join(" ");
    const parsed = parseUserInput(input);
    expect(parsed.urls).toEqual([
      "https://a.example.com/1",
      "https://b.example.com/2",
      "https://c.example.com/3",
    ]);
    expect(parsed.kind).toBe("links_with_brief");
    expect(parsed.userBrief).toBe("Tóm tắt điểm chung của các bài này.");
  });

  it("cleanUrlCandidate cắt dấu câu dính cuối nhưng giữ ngoặc cân bằng trong URL", () => {
    expect(cleanUrlCandidate('https://example.com/test.,;:!?)]”"\'')).toBe("https://example.com/test");
    expect(cleanUrlCandidate("https://en.wikipedia.org/wiki/Health_(mental)).")).toBe(
      "https://en.wikipedia.org/wiki/Health_(mental)",
    );
  });
});

describe("fetchSource / fetchSources với URL dính dấu câu và nhiều link", () => {
  const html = (title: string, body: string) =>
    `<html><head><title>${title}</title></head><body><article><h1>${title}</h1><p>${body.repeat(10)}</p></article></body></html>`;

  const allowPublic = async () => {};

  it("fetchSource cắt dấu chấm dính cuối URL trước khi tải", async () => {
    let seenUrl = "";
    const fakeFetch: typeof fetch = async (input) => {
      seenUrl = String(input);
      return new Response(html("Bài viết sức khỏe", "Nội dung bài viết dài đủ 200 ký tự để qua kiểm tra. "), {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    };
    const res = await fetchSource("https://example.com/suc-khoe.", {
      fetch: fakeFetch,
      checkUrl: allowPublic,
    });
    expect(res.ok).toBe(true);
    expect(seenUrl).toBe("https://example.com/suc-khoe");
  });

  it("fetchSources ghép tối đa 3 link và giữ đủ source_urls", async () => {
    const fakeFetch: typeof fetch = async (input) => {
      const u = String(input);
      return new Response(html(`Tiêu đề ${u}`, `Nội dung từ ${u} đủ dài để vượt ngưỡng hai trăm ký tự. `), {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    };
    const res = await fetchSources(
      [
        "https://example.com/1.",
        "https://example.com/2,",
        "https://example.com/3;",
        "https://example.com/4",
      ],
      { fetch: fakeFetch, checkUrl: allowPublic },
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.source.source_urls).toEqual([
        "https://example.com/1",
        "https://example.com/2",
        "https://example.com/3",
      ]);
      expect(res.source.text).toContain("Nguồn 1");
      expect(res.source.text).toContain("Nguồn 3");
    }
  });
});
