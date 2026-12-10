export const dynamic = "force-dynamic";

import Link from "next/link";
import { BookOpen, MessageCircle, ArrowRight, Lightbulb, PencilLine, Mic2, RotateCcw } from "lucide-react";
import { CONTACT_WHATSAPP_HOMEPAGE_URL } from "@/lib/contact";
import { CourseCatalog } from "@/components/course-catalog";
import { CourseFinder } from "@/components/course-finder";
import { CourseTypeLegend } from "@/components/course-type-legend";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getCourses, db } from "@/lib/db";
import { coursePurchases, enrollments, users, wishlistItems, courseOffers } from "@/drizzle/schema";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { isLearnerVisibleCourse } from "@/lib/course-visibility";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata = {
  title: "Cursos de Inglês | Anderson Palafoz",
  description: "Explore os cursos de inglês de Anderson Palafoz, com metodologias do Básico ao Avançado.",
};

const LEVEL_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2", "Básico", "Intermediário", "Avançado"];

export default async function CursosPage() {
  const session = await getServerSession(authOptions);
  const user = session?.user?.email ? await db.query.users.findFirst({ where: eq(users.email, session.user.email) }) : null;
  const [rawCursos, purchasedRows, enrollmentRows, wishlistRows] = await Promise.all([
    getCourses(),
    user ? db.select({ courseId: coursePurchases.courseId }).from(coursePurchases).where(eq(coursePurchases.userId, user.id)) : Promise.resolve([]),
    user ? db.select({ courseId: enrollments.courseId }).from(enrollments).where(eq(enrollments.userId, user.id)) : Promise.resolve([]),
    user ? db.select({ courseId: wishlistItems.courseId }).from(wishlistItems).where(eq(wishlistItems.userId, user.id)) : Promise.resolve([]),
  ]);
  const cursosDb = rawCursos.filter((c) => Number(c.courseType) !== 4 && c.category !== "Curso Externo / Avulso" && isLearnerVisibleCourse(c));
  const publishedOffersByCourse = new Map<number, Array<{
    id: number;
    offerName: string;
    academicTerm: string;
    institution: string | null;
    modality: string | null;
    classDays: string | null;
    classTime: string | null;
  }>>();
  if (cursosDb.length > 0) {
    try {
      const offerRows = await db.select({
        id: courseOffers.id,
        courseId: courseOffers.courseId,
        offerName: courseOffers.offerName,
        academicTerm: courseOffers.academicTerm,
        institution: courseOffers.institution,
        modality: courseOffers.modality,
        classDays: courseOffers.classDays,
        classTime: courseOffers.classTime,
      }).from(courseOffers).where(and(
        inArray(courseOffers.courseId, cursosDb.map((course) => course.id)),
        eq(courseOffers.status, "published"),
        isNull(courseOffers.deletedAt),
      ));
      for (const offer of offerRows) {
        const current = publishedOffersByCourse.get(offer.courseId) ?? [];
        current.push(offer);
        publishedOffersByCourse.set(offer.courseId, current);
      }
    } catch (error) {
      console.error("CursosPage: failed to load published offers", error);
    }
  }
  const purchasedCourseIds = new Set(purchasedRows.map((row) => row.courseId));
  const enrolledCourseIds = new Set(enrollmentRows.map((row) => row.courseId));
  const wishlistCourseIds = new Set(wishlistRows.map((row) => row.courseId));
  const cursos = [...cursosDb];
  const totalModulos = cursos.reduce((sum, c) => sum + (c.modules ?? 0), 0);
  const totalNiveis = new Set(cursos.map((curso) => curso.level).filter(Boolean)).size;

  return (
    <div className="w-full">
      {/* Hero Section */}
      <section className="public-hero relative flex min-h-[68vh] items-center px-4 py-20 md:px-8 lg:px-16">
        <div className="max-w-7xl mx-auto w-full">
          <div className="space-y-8 max-w-3xl">
            <PageHeader
              kicker="Trilha de aprendizagem"
              title={
                <>
                  Cursos de
                  <span className="text-primary"> inglês</span>
                </>
              }
              lede="Cursos estruturados do Básico ao Avançado, com metodologia ESA (Engage, Study, Activate) e foco em comunicação prática."
            />

            {/* Stats — ocultas enquanto não há cursos publicados */}
            {cursos.length > 0 && (
            <div className="grid max-w-2xl grid-cols-1 gap-3 pt-8 sm:grid-cols-3 sm:gap-6">
              <div className="surface-card p-4 sm:p-5">
                <p className="text-3xl font-black text-primary">{cursos.length}</p>
                <p className="text-muted-foreground dark:text-muted-foreground text-sm">Cursos Disponíveis</p>
              </div>
              <div className="surface-card p-4 sm:p-5">
                <p className="text-3xl font-black text-primary">{totalModulos}</p>
                <p className="text-muted-foreground dark:text-muted-foreground text-sm">Módulos ao Todo</p>
              </div>
              <div className="surface-card p-4 sm:p-5">
                <p className="text-3xl font-black text-primary">{totalNiveis}</p>
                <p className="text-muted-foreground dark:text-muted-foreground text-sm">Níveis no catálogo</p>
              </div>
            </div>
            )}
          </div>
        </div>
      </section>

      {/* Descoberta por objetivo */}
      <section className="border-y border-border bg-muted/60 px-4 py-16 dark:border-border dark:bg-background md:px-8 lg:px-16">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-primary">Comece pelo seu objetivo</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground md:text-4xl">Qual é o próximo passo que você quer dar?</h2>
            <p className="mt-4 leading-7 text-muted-foreground dark:text-muted-foreground">Explore uma trilha organizada ou fale comigo para escolher o nível mais adequado para sua rotina.</p>
          </div>
          <div className="mt-8 max-w-3xl space-y-0 divide-y divide-border border-y border-border">
            {[
              { title: "Construir base", text: "Começar do zero ou reorganizar seus fundamentos.", href: "#catalogo-cursos" },
              { title: "Avançar com estrutura", text: "Seguir uma trilha do Básico ao Avançado.", href: "#catalogo-cursos" },
              { title: "Entender meu caminho", text: "Conversar sobre objetivos, nível e formato.", href: "/contato" },
            ].map(({ title, text, href }, index) => (
              <Link key={title} href={href} className="group flex items-start gap-5 py-5">
                <span className="text-2xl font-semibold text-primary">0{index + 1}</span>
                <span>
                  <span className="block font-black text-foreground group-hover:text-primary dark:text-foreground">{title}</span>
                  <span className="mt-1 block text-sm leading-6 text-muted-foreground dark:text-muted-foreground">{text}</span>
                </span>
                <ArrowRight size={16} aria-hidden="true" className="ml-auto mt-1.5 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white px-4 py-16 dark:bg-background md:px-8 lg:px-16" aria-labelledby="metodo-title">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-primary">Aprender fazendo</p>
            <h2 id="metodo-title" className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground md:text-4xl">Um caminho claro da compreensão ao uso real</h2>
            <p className="mt-4 leading-7 text-muted-foreground dark:text-muted-foreground">Cada etapa da aula tem um papel: eu preparo, a gente estuda junto e você usa o inglês de verdade.</p>
          </div>
          <ol className="mt-8 max-w-3xl space-y-0 divide-y divide-border border-y border-border">
            {[
              { icon: Lightbulb, title: "Engage", text: "A gente começa pelo que você já sabe: eu conecto o tema à sua realidade antes de apresentar qualquer conteúdo novo." },
              { icon: BookOpen, title: "Study", text: "Eu explico vocabulário, gramática e pronúncia em contexto — não é lista solta, é dentro de frases que você vai usar." },
              { icon: PencilLine, title: "Practice", text: "Você pratica com atividades guiadas e recebe correção minha, com o que melhorar na hora." },
              { icon: Mic2, title: "Activate", text: "Você usa o inglês em tarefas de fala e escrita e em situações reais, no seu ritmo." },
            ].map(({ icon: Icon, title, text }, index) => (
              <li key={title} className="flex items-start gap-5 py-5">
                <span className="text-2xl font-semibold text-primary">0{index + 1}</span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-black text-foreground dark:text-foreground">{title}<Icon className="text-primary" size={18} aria-hidden="true" /></span>
                  <span className="mt-1 block text-sm leading-6 text-muted-foreground dark:text-muted-foreground">{text}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-5 flex items-start gap-2 text-sm leading-6 text-muted-foreground dark:text-muted-foreground">
            <RotateCcw className="mt-1 shrink-0 text-primary" size={16} aria-hidden="true" />
            A reflexão sobre o aprendizado ajuda você a reconhecer avanços e planejar os próximos passos.
          </p>
        </div>
      </section>

      {/* Cursos */}
      <section id="catalogo-cursos" className="scroll-mt-24 bg-white px-4 py-20 dark:bg-background md:px-8 lg:px-16">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12">
            <span className="section-kicker">Catálogo</span>
            <h2 className="mt-4 text-4xl font-black text-foreground dark:text-foreground md:text-5xl">
              Encontre seu curso
            </h2>
          </div>

          <CourseFinder
            courses={cursos.map((curso) => ({
              id: curso.id,
              title: curso.title,
              level: curso.level,
              category: curso.category,
              description: curso.description,
              courseType: curso.courseType,
              syncModality: curso.syncModality,
              modalities: (publishedOffersByCourse.get(curso.id) ?? [])
                .map((offer) => offer.modality)
                .filter((m): m is string => Boolean(m)),
            }))}
          />

          <CourseTypeLegend />

          {cursos.length === 0 ? (
            <EmptyState
              icon={<BookOpen size={24} aria-hidden="true" />}
              title="Ainda não há cursos publicados"
              description="Nenhum curso publicado no momento. Fale comigo no WhatsApp para conhecer as modalidades, os níveis e os próximos passos."
              action={
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Link href="/teste-de-nivel" className="btn-primary inline-flex min-h-12 items-center justify-center gap-2">
                    Fazer o teste de nível gratuito
                  </Link>
                  <a href={CONTACT_WHATSAPP_HOMEPAGE_URL} target="_blank" rel="noreferrer" className="btn-secondary inline-flex min-h-12 items-center justify-center gap-2">
                    <MessageCircle size={18} aria-hidden="true" />
                    Falar no WhatsApp
                  </a>
                </div>
              }
              className="mx-auto max-w-xl px-6 py-12 text-center"
            />
          ) : (
            <CourseCatalog
              courses={cursos.map((curso) => ({
                id: curso.id,
                level: curso.level,
                title: curso.title,
                description: curso.description,
                modules: curso.modules,
                imageUrl: curso.imageUrl,
                isFree: curso.isFree,
                price: curso.price,
                category: curso.category,
                courseType: curso.courseType,
                externalRedirectUrl: curso.externalRedirectUrl,
                syncModality: curso.syncModality,
                publishedOffers: publishedOffersByCourse.get(curso.id) ?? [],
              }))}
              purchasedCourseIds={Array.from(purchasedCourseIds)}
              enrolledCourseIds={Array.from(enrolledCourseIds)}
              wishlistCourseIds={Array.from(wishlistCourseIds)}
            />
          )}
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 md:px-8 lg:px-16 bg-primary">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <h2 className="text-4xl md:text-5xl font-bold text-white">
            Não sabe por onde começar? Me chama no WhatsApp e a gente descobre seu nível juntos.
          </h2>
          <p className="text-lg text-brand-100">
            Me chama no WhatsApp: a gente conversa sobre seu nível, seu objetivo e o melhor formato para você.
          </p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <a href={CONTACT_WHATSAPP_HOMEPAGE_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-white px-8 py-4 text-lg font-semibold text-primary transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-600">
              <MessageCircle size={20} aria-hidden="true" />
              Conversar sobre meu nível
            </a>
            {cursos.length === 0 ? (
              <a href={CONTACT_WHATSAPP_HOMEPAGE_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/70 px-8 py-4 text-lg font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                <MessageCircle size={20} aria-hidden="true" />
                Falar no WhatsApp
              </a>
            ) : (
              <Link href="#catalogo-cursos" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-white/70 px-8 py-4 text-lg font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                Ver cursos
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
