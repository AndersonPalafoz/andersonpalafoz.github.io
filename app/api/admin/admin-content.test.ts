import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  getMaterials: vi.fn(),
  getTrashMaterials: vi.fn().mockResolvedValue([]),
  createMaterial: vi.fn(),
  updateMaterial: vi.fn(),
  deleteMaterial: vi.fn(),
  db: {
    query: {
      users: { findFirst: vi.fn() },
      articles: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
      },
    },
    insert: vi.fn(),
    update: vi.fn(),
    select: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockResolvedValue([
            {
              id: 1,
              title: "Worksheet A1",
              category: "Worksheets",
              level: "A1",
              fileUrl: "https://example.com/a1.pdf",
            },
          ]),
        }),
      }),
    }),
  },
}));

vi.mock("next-auth", () => ({
  getServerSession: mocks.getServerSession,
}));

vi.mock("next-auth/next", () => ({
  getServerSession: mocks.getServerSession,
}));

vi.mock("@/lib/auth", () => ({
  authOptions: {},
}));

vi.mock("@/lib/db", () => ({
  getMaterials: () => mocks.db.select().from().where().orderBy(),
  getTrashMaterials: mocks.getTrashMaterials,
  createMaterial: mocks.createMaterial,
  updateMaterial: mocks.updateMaterial,
  deleteMaterial: mocks.deleteMaterial,
  softDeleteMaterial: vi.fn(),
  restoreMaterial: vi.fn(),
  db: mocks.db,
}));

import { GET as getBlog } from "./blog/route";
import { POST as postBlog } from "./blog/route";
import { GET as getMaterials } from "./materials/route";
import { DELETE as deleteMaterials } from "./materials/route";
import { STATIC_ARTICLES } from "@/lib/blog-static-post";

const adminSession = {
  user: {
    id: "1",
    email: "palafozanderson@gmail.com",
    role: "admin",
  },
};

const studentSession = {
  user: {
    id: "2",
    email: "student@example.com",
    role: "user",
  },
};

describe("Admin content API contracts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getServerSession.mockResolvedValue(null);
    mocks.db.query.users.findFirst.mockImplementation(async () => {
      const session = await mocks.getServerSession();
      return session?.user
        ? {
            id: Number(session.user.id),
            email: session.user.email,
            role: session.user.role,
            approvalStatus: "approved",
            deletedAt: null,
          }
        : null;
    });
  });

  describe("Blog", () => {
    it("rejects unauthenticated list requests", async () => {
      const response = await getBlog();

      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "Não autorizado" });
    });

    it("rejects non-admin list requests", async () => {
      mocks.getServerSession.mockResolvedValue(studentSession);

      const response = await getBlog();

      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "Não autorizado" });
    });

    it("returns the posts envelope for an administrator", async () => {
      mocks.getServerSession.mockResolvedValue(adminSession);
      mocks.db.query.articles.findMany.mockResolvedValue([
        {
          id: 1,
          title: "Post de teste",
          slug: "post-de-teste",
          category: "Gramática",
          published: new Date("2026-01-01"),
          readingTime: 5,
          createdAt: new Date("2026-01-01"),
        },
      ]);

      const response = await getBlog();
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.posts).toHaveLength(STATIC_ARTICLES.length + 1);
      expect(body.posts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ slug: "post-de-teste", source: "database" }),
          expect.objectContaining({
            slug: "past-simple-conte-sua-historia",
            source: "static",
            status: "published",
          }),
        ]),
      );
    });

    it("validates required fields when creating a post", async () => {
      mocks.getServerSession.mockResolvedValue(adminSession);

      const response = await postBlog(
        new Request("http://localhost/api/admin/blog", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Sem conteúdo" }),
        }) as never,
      );

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: "Preencha título, slug e conteúdo do artigo.",
      });
      expect(mocks.db.query.articles.findFirst).not.toHaveBeenCalled();
  });

    it("shows the public static article when the database is empty", async () => {
      mocks.getServerSession.mockResolvedValue(adminSession);
      mocks.db.query.articles.findMany.mockResolvedValue([]);

      const response = await getBlog();
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.posts).toHaveLength(STATIC_ARTICLES.length);
      expect(body.posts.find((post: { slug: string }) => post.slug === "past-simple-conte-sua-historia")).toMatchObject({
        title: "Past simple: conte sua história em inglês em 10 verbos",
        slug: "past-simple-conte-sua-historia",
        source: "static",
        isStaticSlug: true,
      });
    });

    it("does not duplicate a static article already imported to the database", async () => {
      mocks.getServerSession.mockResolvedValue(adminSession);
      mocks.db.query.articles.findMany.mockResolvedValue([
        {
          id: 7,
          title: "Past simple editado",
          slug: "past-simple-conte-sua-historia",
          category: "Gramática prática",
          content: "Texto editado",
          published: new Date("2026-12-14T12:33:00.000Z"),
          readingTime: 4,
          createdAt: new Date("2026-12-14T12:33:00.000Z"),
          deletedAt: null,
        },
      ]);

      const body = await (await getBlog()).json();

      expect(body.posts).toHaveLength(STATIC_ARTICLES.length);
      expect(body.posts.find((post: { slug: string }) => post.slug === "past-simple-conte-sua-historia")).toMatchObject({ id: 7, source: "database", isStaticSlug: true });
    });

    it("imports a static article preserving its publication date", async () => {
      mocks.getServerSession.mockResolvedValue(adminSession);
      mocks.db.query.articles.findFirst.mockResolvedValue(null);
      const returning = vi.fn().mockResolvedValue([
        {
          id: 8,
          title: "Past simple: conte sua história em inglês em 10 verbos",
          slug: "past-simple-conte-sua-historia",
          category: "Gramática prática",
          content: "Texto",
          published: new Date("2026-12-14T12:33:00.000Z"),
          readingTime: 4,
          createdAt: new Date("2026-12-22T00:00:00.000Z"),
        },
      ]);
      const values = vi.fn().mockReturnValue({ returning });
      mocks.db.insert.mockReturnValue({ values });

      const response = await postBlog(
        new Request("http://localhost/api/admin/blog", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: "Past simple: conte sua história em inglês em 10 verbos",
            slug: "past-simple-conte-sua-historia",
            content: "Texto",
            category: "Gramática prática",
            readingTime: 4,
            published: "2026-12-14T12:33:00.000Z",
            importStaticSlug: "past-simple-conte-sua-historia",
          }),
        }) as never,
      );
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(values).toHaveBeenCalledWith(
        expect.objectContaining({
          slug: "past-simple-conte-sua-historia",
          published: new Date("2026-12-14T12:33:00.000Z"),
        }),
      );
      expect(body.post).toMatchObject({ id: 8, source: "database", isStaticSlug: true });
    });
  });

  describe("Materials", () => {
    it("rejects unauthenticated list requests", async () => {
      const response = await getMaterials(new Request("http://localhost/api/admin/materials") as never);

      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "Unauthorized" });
    });



    it("requires an id when deleting a material", async () => {
      mocks.getServerSession.mockResolvedValue(adminSession);

      const response = await deleteMaterials(
        new Request("http://localhost/api/admin/materials", { method: "DELETE" }) as never,
      );

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "ID is required" });
      expect(mocks.deleteMaterial).not.toHaveBeenCalled();
    });
  });
});

export {};
