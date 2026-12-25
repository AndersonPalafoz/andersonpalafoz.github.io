import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { materials, users } from "@/drizzle/schema";
import { and, asc, count, eq, ilike, or } from "drizzle-orm";
import { getAccessibleCourseIds, getManuallyGrantedMaterialIds, materialAccessWhere } from "@/lib/material-access";
import { previewStudentUser } from "@/lib/role-preview-server";

const DEFAULT_PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 60;

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function parsePositiveInteger(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    let accessFilter;

    const foundUser = session?.user?.email
      ? await db.query.users.findFirst({ where: eq(users.email, session.user.email) })
      : null;
    const found = foundUser && !foundUser.deletedAt && foundUser.approvalStatus === "approved" && !foundUser.mustChangePassword ? foundUser : null;
    const user = await previewStudentUser(found);
    const [courseIds, materialIds] = await Promise.all([
      getAccessibleCourseIds(user ?? null),
      getManuallyGrantedMaterialIds(user ?? null),
    ]);
    accessFilter = materialAccessWhere(user ?? null, courseIds, materialIds);

    const search = request.nextUrl.searchParams.get("search")?.trim().slice(0, 120) || "";
    const level = request.nextUrl.searchParams.get("level")?.trim().slice(0, 80) || "";
    const category = request.nextUrl.searchParams.get("category")?.trim().slice(0, 80) || "";
    const page = parsePositiveInteger(request.nextUrl.searchParams.get("page"), 1);
    const pageSize = Math.min(parsePositiveInteger(request.nextUrl.searchParams.get("pageSize"), DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE);
    // Busca com várias palavras é E entre palavras (cada uma pode estar no
    // título, na descrição ou na categoria), nunca OU: "verbos modais"
    // não traz material que só cita "verbos".
    const searchWords = search.split(/\s+/).filter(Boolean).slice(0, 6);
    const filters = [
      accessFilter,
      ...searchWords.map((word) => {
        const pattern = `%${escapeLike(word)}%`;
        return or(
          ilike(materials.title, pattern),
          ilike(materials.description, pattern),
          ilike(materials.category, pattern),
        );
      }),
      level ? eq(materials.level, level) : undefined,
      category ? eq(materials.category, category) : undefined,
    ].filter(Boolean);
    const where = and(...filters);

    const [rows, [{ total }], levels, categories] = await Promise.all([
      db.select({
        id: materials.id,
        title: materials.title,
        description: materials.description,
        category: materials.category,
        level: materials.level,
      }).from(materials).where(where).orderBy(asc(materials.title), asc(materials.id)).limit(pageSize + 1).offset((page - 1) * pageSize),
      db.select({ total: count() }).from(materials).where(where),
      db.select({ value: materials.level }).from(materials).where(accessFilter).groupBy(materials.level).orderBy(asc(materials.level)),
      db.select({ value: materials.category }).from(materials).where(accessFilter).groupBy(materials.category).orderBy(asc(materials.category)),
    ]);

    const cacheControl = session?.user?.email ? "private, no-store" : "public, max-age=30, stale-while-revalidate=120";
    return NextResponse.json({
      materials: rows.slice(0, pageSize),
      meta: { page, pageSize, total: Number(total), hasMore: rows.length > pageSize },
      facets: {
        levels: levels.map(({ value }) => value).filter((value): value is string => Boolean(value)),
        categories: categories.map(({ value }) => value).filter((value): value is string => Boolean(value)),
      },
    }, { headers: { "Cache-Control": cacheControl, Vary: "Cookie" } });
  } catch (error) {
    console.error("Error fetching materials:", error);
    return NextResponse.json({ error: "Failed to fetch materials" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
