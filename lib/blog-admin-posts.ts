import { STATIC_ARTICLES } from "./blog-static-post";

export type AdminBlogPostSource = "database" | "static";

type BlogPostLike = {
  id: number;
  title: string;
  slug: string;
  category: string | null;
  content: string | null;
  published: Date | string | null;
  readingTime: number | null;
  createdAt: Date | string;
  deletedAt?: Date | string | null;
};

export type AdminBlogPost = BlogPostLike & {
  source: AdminBlogPostSource;
  status: "published" | "draft" | "scheduled";
  isStaticSlug: boolean;
};

function postStatus(published: BlogPostLike["published"], now = new Date()) {
  if (!published) return "draft" as const;
  return new Date(published).getTime() > now.getTime()
    ? ("scheduled" as const)
    : ("published" as const);
}

/**
 * O blog público combina artigos do banco com artigos editoriais publicados
 * junto ao código. O admin precisa enxergar exatamente esse conjunto: sem
 * isso, um post visível em /blog aparece como "0 artigos" em /admin/blog.
 * Quando o mesmo slug existe no banco, a versão editável do banco prevalece.
 */
export function mergeAdminBlogPosts(
  databasePosts: BlogPostLike[],
  now = new Date(),
): AdminBlogPost[] {
  const visibleDatabasePosts = databasePosts.filter((post) => !post.deletedAt);
  const databaseSlugs = new Set(visibleDatabasePosts.map((post) => post.slug));

  return [
    ...visibleDatabasePosts.map((post) => ({
      ...post,
      source: "database" as const,
      status: postStatus(post.published, now),
      isStaticSlug: isStaticBlogSlug(post.slug),
    })),
    ...STATIC_ARTICLES.filter((post) => !databaseSlugs.has(post.slug)).map(
      (post) => ({
        ...post,
        source: "static" as const,
        status: postStatus(post.published, now),
        isStaticSlug: true,
      }),
    ),
  ].sort(
    (a, b) =>
      new Date(b.published ?? b.createdAt).getTime() -
      new Date(a.published ?? a.createdAt).getTime(),
  );
}

export function isStaticBlogSlug(slug: string) {
  return STATIC_ARTICLES.some((post) => post.slug === slug);
}
