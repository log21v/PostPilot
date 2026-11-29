// Test bằng HTML mẫu tự viết, không tải trang thật.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { cleanSourceText } from "./clean";
import { fetchSource, isPrivateAddress } from "./fetchSource";
import { extractFromHtml, normalizeDate } from "./html";

const ARTICLE = `<!doctype html><html><head>
<title>Newsroom | Example</title>
<meta property="og:title" content="Automate &amp; Maximize: New Performance Solutions">
<meta property="og:site_name" content="Example Newsroom">
<meta property="article:published_time" content="2024-10-07T09:00:00Z">
<script>window.tracking = "menu footer";</script>
<style>.nav{color:red}</style>
</head><body>
<header><nav><a href="/">Home</a><a href="/about">About us</a></nav></header>
<main><article>
<h1>Automate &amp; Maximize</h1>
<p>Smart+ automates the performance advertising process across targeting, bidding, and creative.</p>
<p>Advertisers using Smart+ Web Campaigns to optimize for value saw a 52% improvement in their return on ad spend (2).</p>
<ul><li>Web Campaigns (Smart+)</li><li>Catalog Ads</li></ul>
<p>Data from internal results (08–09/2024).[1]</p>
</article></main>
<aside>Related stories</aside>
<footer>© 2024 Example. Privacy policy. Cookie settings.</footer>
</body></html>`;

describe("extractFromHtml (TC-SRC-01)", () => {
  const s = extractFromHtml(ARTICLE, "https://www.example.com/news/smart-plus");

  it("lấy nội dung chính, bỏ menu, footer, script, aside", () => {
    expect(s.text).toContain("Smart+ automates the performance advertising process");
    expect(s.text).toContain("- Catalog Ads");
    for (const noise of ["About us", "Privacy policy", "Related stories", "tracking", "color:red"]) {
      expect(s.text).not.toContain(noise);
    }
  });

  it("lấy tiêu đề, nhà phát hành, ngày, URL", () => {
    expect(s.title).toBe("Automate & Maximize: New Performance Solutions");
    expect(s.publisher).toBe("Example Newsroom");
    expect(s.published_date).toBe("2024-10-07");
    expect(s.url).toBe("https://www.example.com/news/smart-plus");
  });

  it("không có og:site_name thì dùng tên miền; không có og:title thì dùng h1", () => {
    const html = "<html><body><article><h1>Tiêu đề</h1><p>Nội dung.</p></article></body></html>";
    const r = extractFromHtml(html, "https://www.vidu.vn/a");
    expect(r.publisher).toBe("vidu.vn");
    expect(r.title).toBe("Tiêu đề");
  });

  it("không tìm thấy ngày → trả rỗng", () => {
    expect(extractFromHtml("<article><p>Không có ngày.</p></article>", "https://a.vn").published_date).toBe("");
  });
});

describe("normalizeDate", () => {
  it.each([
    ["2024-10-07T09:00:00Z", "2024-10-07"],
    ["October 7, 2024", "2024-10-07"],
    ["Oct 7 2024", "2024-10-07"],
    ["7 October 2024", "2024-10-07"],
    ["07/10/2024", "2024-10-07"],
    ["ngày 7 tháng 10 năm 2024", "2024-10-07"],
    ["không phải ngày", ""],
    ["2024-13-40", ""],
  ])("%s → %s", (input, expected) => {
    expect(normalizeDate(input)).toBe(expected);
  });
});

describe("cleanSourceText (TC-SRC-04)", () => {
  it("bỏ (n), [n], số mũ", () => {
    expect(cleanSourceText("return on ad spend (2). GMV uplift (3), more[1] and x¹ y²³")).toBe(
      "return on ad spend. GMV uplift, more and x y",
    );
  });

  it("không bỏ ngoặc có nội dung thật", () => {
    const text = "return on ad spend (ROAS) in (08–09/2024) with (Smart+) up (30%) in (2024)";
    expect(cleanSourceText(text)).toBe(text);
  });

  it("không bỏ số đánh mục ở đầu dòng", () => {
    expect(cleanSourceText("(1) Bước một\n(2) Bước hai")).toBe("(1) Bước một\n(2) Bước hai");
  });

  it("giữ số liệu thật", () => {
    expect(cleanSourceText("ROAS tăng 52% (2)")).toBe("ROAS tăng 52%");
  });
});

describe("isPrivateAddress", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "::1", "fd00::1", "::ffff:10.0.0.1"])(
    "%s là nội bộ",
    (ip) => expect(isPrivateAddress(ip)).toBe(true),
  );
  it.each(["8.8.8.8", "142.250.1.1", "2001:4860:4860::8888"])("%s là công khai", (ip) =>
    expect(isPrivateAddress(ip)).toBe(false),
  );
});

describe("fetchSource (mock fetch)", () => {
  const okUrl = async () => {};
  const html = (body: string, status = 200, headers: Record<string, string> = {}) =>
    vi.fn<typeof fetch>(async () => new Response(body, { status, headers: { "content-type": "text/html", ...headers } }));

  it("lấy được bài → ok, văn bản đã bỏ chú thích, giữ bản gốc", async () => {
    const r = await fetchSource("https://www.example.com/news", { fetch: html(ARTICLE), checkUrl: okUrl });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.source.text).toContain("return on ad spend.");
    expect(r.source.raw_text).toContain("return on ad spend (2).");
    expect(r.source.warnings).toEqual([]);
  });

  it("thiếu ngày → vẫn ok, có cảnh báo (E2, TC-SRC-03)", async () => {
    const body = `<article><p>${"Nội dung bài viết không có ngày công bố. ".repeat(10)}</p></article>`;
    const r = await fetchSource("https://a.vn/x", { fetch: html(body), checkUrl: okUrl });
    expect(r.ok && r.source.warnings[0]).toContain("ngày công bố");
  });

  it("404 → lỗi tiếng Việt, nhắc dán văn bản (E1, TC-SRC-02)", async () => {
    const r = await fetchSource("https://a.vn/x", { fetch: html("Not found", 404), checkUrl: okUrl });
    expect(r).toEqual({ ok: false, error: expect.stringContaining("dán nội dung bài") });
  });

  it("trang chặn máy đọc (nội dung quá ngắn) → lỗi", async () => {
    const r = await fetchSource("https://a.vn/x", { fetch: html("<body>Access denied</body>"), checkUrl: okUrl });
    expect(r.ok).toBe(false);
  });

  it("link sai định dạng → lỗi, không gọi mạng", async () => {
    const f = html(ARTICLE);
    const r = await fetchSource("không phải link", { fetch: f, checkUrl: okUrl });
    expect(r.ok).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });

  it("link nội bộ → bị chặn", async () => {
    const f = html(ARTICLE);
    const r = await fetchSource("http://127.0.0.1/admin", { fetch: f });
    expect(r).toEqual({ ok: false, error: expect.stringContaining("nội bộ") });
    expect(f).not.toHaveBeenCalled();
  });

  it("chuyển hướng tới link nội bộ → bị chặn", async () => {
    const f = vi.fn<typeof fetch>(async () => new Response(null, { status: 302, headers: { location: "http://10.0.0.5/" } }));
    const checkUrl = vi.fn(async (u: URL) => {
      if (u.hostname === "10.0.0.5") throw new Error("Không tải được link nội bộ.");
    });
    const r = await fetchSource("https://a.vn/x", { fetch: f, checkUrl });
    expect(r.ok).toBe(false);
    expect(checkUrl).toHaveBeenCalledTimes(2);
  });

  it("không phải HTML → lỗi", async () => {
    const f = html("%PDF", 200, { "content-type": "application/pdf" });
    const r = await fetchSource("https://a.vn/x.pdf", { fetch: f, checkUrl: okUrl });
    expect(r.ok).toBe(false);
  });
});

describe("link hỏng nhưng trang vẫn trả 200", () => {
  const listing = `<html><head><meta property="og:type" content="website"><meta property="og:title" content="Newsroom"></head>
<body><main><p>November 24, 2026 · Tin khác</p><p>${"Danh sách tin tức mới nhất. ".repeat(20)}</p></main></body></html>`;

  it("bị chuyển về trang chủ → lỗi E1", async () => {
    const f = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: "/?lang=en" } }))
      .mockResolvedValueOnce(new Response(listing, { status: 200, headers: { "content-type": "text/html" } }));
    const r = await fetchSource("https://news.example.com/bai-khong-ton-tai", { fetch: f, checkUrl: async () => {} });
    expect(r).toEqual({ ok: false, error: expect.stringContaining("trang chủ") });
  });

  it("trang không phải bài viết → cảnh báo, không đoán ngày từ nội dung", () => {
    const s = extractFromHtml(listing, "https://news.example.com/tin");
    expect(s.looks_like_article).toBe(false);
    expect(s.published_date).toBe("");
  });

  it("trang bài viết không có meta ngày → vẫn lấy ngày ở đầu nội dung", () => {
    const html = `<html><head><meta property="og:type" content="article"></head><body><article><p>October 07, 2024 · Product</p><p>Nội dung.</p></article></body></html>`;
    expect(extractFromHtml(html, "https://a.vn/x").published_date).toBe("2024-10-07");
  });
});
