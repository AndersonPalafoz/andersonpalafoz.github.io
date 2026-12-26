import { describe, expect, it } from "vitest";
import { blogExcerpt, firstMarkdownImage, parseBlogPayload, slugifyBlogTitle, suggestedReadingTime } from "./blog-admin-editor";

describe("blog admin editor", () => {
  it("slugifies Portuguese titles", () => expect(slugifyBlogTitle("Pronúncia: inglês sem medo!")).toBe("pronuncia-ingles-sem-medo"));
  it("extracts excerpt, image and reading time", () => {
    const content = `## Olá\n\n![Aluno estudando](/img/aluno.jpg)\n\n${"palavra ".repeat(201)}`;
    expect(firstMarkdownImage(content)).toEqual({ alt: "Aluno estudando", src: "/img/aluno.jpg" });
    expect(blogExcerpt(content, 30).length).toBeLessThanOrEqual(30);
    expect(suggestedReadingTime(content)).toBe(2);
  });
  it("accepts draft and scheduled payloads and rejects bad slug/date", () => {
    expect(parseBlogPayload({ title: "Teste", slug: "teste", content: "Texto", published: null })).toMatchObject({ ok: true, value: { published: null } });
    expect(parseBlogPayload({ title: "Teste", slug: "Teste Ruim", content: "Texto" }).ok).toBe(false);
    expect(parseBlogPayload({ title: "Teste", slug: "teste", content: "Texto", published: "nunca" }).ok).toBe(false);
  });
});
