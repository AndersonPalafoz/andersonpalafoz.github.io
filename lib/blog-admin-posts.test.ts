import { describe, expect, it } from "vitest";
import { isStaticBlogSlug, mergeAdminBlogPosts } from "./blog-admin-posts";
import { STATIC_ARTICLES } from "./blog-static-post";

// Fase 2B expandida: o admin do blog precisa enxergar banco + artigo
// editorial estático, sem duplicar slug e sem mostrar excluído.
const AGORA = new Date("2026-12-23T12:00:00.000Z");
const post = (over: Record<string, unknown> = {}) => ({
  id: 1,
  title: "Post do banco",
  slug: "post-do-banco",
  category: "Gramática",
  content: "texto",
  published: new Date("2026-12-20T12:00:00.000Z"),
  readingTime: 3,
  createdAt: new Date("2026-12-20T12:00:00.000Z"),
  deletedAt: null,
  ...over,
});

describe("mergeAdminBlogPosts", () => {
  it("sem banco, mostra o artigo editorial estático como publicado", () => {
    const posts = mergeAdminBlogPosts([], AGORA);
    expect(posts).toHaveLength(STATIC_ARTICLES.length);
    expect(posts[0]).toMatchObject({ source: "static", status: "published", isStaticSlug: true });
  });

  it("slug igual no banco prevalece e não duplica o estático", () => {
    const slug = STATIC_ARTICLES[0].slug;
    const posts = mergeAdminBlogPosts([post({ slug, title: "Versão editável" })], AGORA);
    expect(posts.filter((p) => p.slug === slug)).toHaveLength(1);
    expect(posts.find((p) => p.slug === slug)).toMatchObject({ source: "database", title: "Versão editável", isStaticSlug: true });
  });

  it("excluído some; rascunho e agendado ganham status próprio", () => {
    const posts = mergeAdminBlogPosts(
      [
        post({ id: 2, slug: "excluido", deletedAt: new Date() }),
        post({ id: 3, slug: "rascunho", published: null }),
        post({ id: 4, slug: "agendado", published: new Date("2027-01-10T12:00:00.000Z") }),
      ],
      AGORA,
    );
    expect(posts.map((p) => p.slug)).not.toContain("excluido");
    expect(posts.find((p) => p.slug === "rascunho")?.status).toBe("draft");
    expect(posts.find((p) => p.slug === "agendado")?.status).toBe("scheduled");
  });

  it("ordena do mais recente para o mais antigo", () => {
    const posts = mergeAdminBlogPosts(
      [post({ id: 5, slug: "antigo", published: new Date("2026-01-01T12:00:00.000Z") }), post({ id: 6, slug: "novo", published: new Date("2026-12-22T12:00:00.000Z") })],
      AGORA,
    );
    expect(posts[0].slug).toBe("novo");
  });

  it("isStaticBlogSlug reconhece só o slug editorial", () => {
    expect(isStaticBlogSlug(STATIC_ARTICLES[0].slug)).toBe(true);
    expect(isStaticBlogSlug("qualquer-outro")).toBe(false);
  });
});
