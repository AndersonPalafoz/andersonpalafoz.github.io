import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { projectCourseForLearner, projectCourseForReceipt } from "./course-projection";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

const rawCourse = {
  id: 9,
  title: "Inglês B1",
  level: "B1",
  description: "Curso",
  category: "Geral",
  instructor: "Anderson Palafoz",
  modality: "online",
  isFree: false,
  price: "450.00",
  imageUrl: "/capa.jpg",
  courseType: 2,
  googleDriveLinks: "https://drive.exemplo.invalid/segredo",
  stripeProductId: "prod_segredo",
  stripePriceId: "price_segredo",
  externalRedirectUrl: "https://exemplo.invalid",
  syllabus: { internal: true },
  deletedAt: null,
};

describe("projeções de curso (reauditoria N4/N5)", () => {
  it("aluno não recebe Drive, Stripe, redirect nem syllabus interno", () => {
    const projected = projectCourseForLearner(rawCourse as never);
    expect(projected).toMatchObject({ id: 9, title: "Inglês B1", level: "B1" });
    for (const field of ["googleDriveLinks", "stripeProductId", "stripePriceId", "externalRedirectUrl", "syllabus", "deletedAt"]) {
      expect(projected).not.toHaveProperty(field);
    }
  });

  it("recibo só leva id, título, nível e capa", () => {
    expect(projectCourseForReceipt(rawCourse as never)).toEqual({
      id: 9,
      title: "Inglês B1",
      level: "B1",
      imageUrl: "/capa.jpg",
    });
    expect(projectCourseForReceipt(null)).toBeNull();
  });

  it("rotas não devolvem curso/usuário cru", () => {
    const teachers = read("app/api/course-offers/[id]/teachers/route.ts");
    expect(teachers).not.toContain("teacher: true");
    expect(teachers).not.toContain("users.passwordHash");
    expect(teachers).not.toContain("users.cpf");
    expect(teachers).toContain("socialName: users.socialName");

    const enrollments = read("app/api/enrollments/route.ts");
    expect(enrollments).not.toContain("course: courses,");
    expect(enrollments).toContain("projectCourseForLearner(enrollment.course)");
    expect(enrollments).toContain('approvalStatus !== "approved"');

    const session = read("app/api/stripe/session/route.ts");
    expect(session).toContain("projectCourseForReceipt(course)");
    expect(session).toContain("private, no-store");

    const purchase = read("app/api/stripe/purchases/[id]/route.ts");
    expect(purchase).toContain("projectCourseForReceipt(matched.course)");

    const db = read("lib/db.ts");
    expect(db).not.toContain("course: schema.courses }");

    const adminEnrollments = read("app/api/admin/enrollments/route.ts");
    expect(adminEnrollments).not.toContain("student: users,");
    expect(adminEnrollments).not.toContain("course: courses,");
  });

  it("professor não zera preço nem acessa aula externa sem vínculo (N3/N6)", () => {
    const courses = read("app/api/admin/courses/route.ts");
    expect(courses).toContain("delete courseData.price;");
    expect(courses).toContain("delete courseData.isFree;");
    expect(courses).not.toContain("courseData.price = 0;\n      courseData.isFree = true;\n      courseData.externalRedirectUrl = null;\n    }\n    if (!isProfessor");

    const lesson = read("app/api/lessons/[id]/detail/route.ts");
    expect(lesson).toContain("getTeacherManagedCourseIds(activeUser.id)");
    expect(lesson).not.toContain('activeUser?.role === "professor";\n    let hasExternalCourseAccess');
  });
});
