import { describe, expect, it } from "vitest";
import { renderBlogMarkdownOnServer } from "./blog-markdown-server";

describe("blog markdown no servidor sem jsdom", () => {
  it("renderiza markdown e ids de seção", () => {
    const html = renderBlogMarkdownOnServer("## Yesterday\n\nI **went** home.");
    expect(html).toContain('<h2 id="yesterday">Yesterday</h2>');
    expect(html).toContain("<strong>went</strong>");
  });

  it("escapa HTML cru e bloqueia href perigoso", () => {
    const html = renderBlogMarkdownOnServer(
      '<script>alert(1)</script>\n\n[clique](javascript:alert(1)) [ok](/cursos)',
    );
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("javascript:");
    expect(html).toContain('<a href="/cursos">ok</a>');
  });
});
