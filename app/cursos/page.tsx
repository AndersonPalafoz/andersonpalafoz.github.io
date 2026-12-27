// Catálogo com cache de 300s (unstable_cache abaixo); a parte
// personalizada (comprados/matriculados/salvos) ainda lê a sessão no
// servidor, então a rota segue dinâmica por requisição logada (B6).
export const revalidate = 300;
import { publicMetadata } from "@/lib/seo";

import Link from "next/link";
import { BookOpen, MessageCircle, ArrowRight, BriefcaseBusiness, Lightbulb, Mic2, Plane, RefreshCcw, School } from "lucide-react";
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
import { isCourseFree } from "@/lib/course-pricing";
import { PageHeader } from "@/components/page-header";
import { TrackedWhatsAppLink } from "@/components/tracked-whatsapp-link";
import { unstable_cache } from "next/cache";

export const metadata = publicMetadata({ title: "Cursos de Inglês | Anderson Palafoz", description: "Trilhas de inglês do básico ao intermediário com Anderson Palafoz: conversação, trabalho, viagem e reforço, online ou presencial em Salvador.", path: "/cursos" });

const LEVEL_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2", "Básico", "Intermediário", "Avançado"];

const getPublicCourseCatalog = unstable_cache(
  async () => {
    const rawCursos = await getCourses();
    const cursosDb = rawCursos.filter((c) => Number(c.courseType) !== 4 && c.category !== "Curso Externo / Avulso" && isLearnerVisibleCourse(c));
    const offers = cursosDb.length > 0
      ? await db.select({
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
        )).catch((error) => {
          console.error("CursosPage: failed to load published offers", error);
          return [];
        })
      : [];
    return { cursosDb, offers };
  },
  ["public-course-catalog"],
  { revalidate: 300 },
);

export default async function CursosPage() {
  const session = await getServerSession(authOptions);
  const user = session?.user?.email ? await db.query.users.findFirst({ where: eq(users.email, session.user.email) }) : null;
  const [{ cursosDb, offers: offerRows }, purchasedRows, enrollmentRows, wishlistRows] = await Promise.all([
    getPublicCourseCatalog(),
    user ? db.select({ courseId: coursePurchases.courseId }).from(coursePurchases).where(eq(coursePurchases.userId, user.id)) : Promise.resolve([]),
    user ? db.select({ courseId: enrollments.courseId }).from(enrollments).where(eq(enrollments.userId, user.id)) : Promise.resolve([]),
    user ? db.select({ courseId: wishlistItems.courseId }).from(wishlistItems).where(eq(wishlistItems.userId, user.id)) : Promise.resolve([]),
  ]);
  const publishedOffersByCourse = new Map<number, Array<{
    id: number;
    offerName: string;
    academicTerm: string;
    institution: string | null;
    modality: string | null;
    classDays: string | null;
    classTime: string | null;
  }>>();
  for (const offer of offerRows) {
    const current = publishedOffersByCourse.get(offer.courseId) ?? [];
    current.push(offer);
    publishedOffersByCourse.set(offer.courseId, current);
  }
  const purchasedCourseIds = new Set(purchasedRows.map((row) => row.courseId));
  const enrolledCourseIds = new Set(enrollmentRows.map((row) => row.courseId));
  const wishlistCourseIds = new Set(wishlistRows.map((row) => row.courseId));
  const cursos = [...cursosDb];
  const totalModulos = cursos.reduce((sum, c) => sum + (c.modules ?? 0), 0);
  const totalNiveis = new Set(cursos.map((curso) => curso.level).filter(Boolean)).size;

  return (
    <div className="w-full">
      <section className="on-brand bg-[#0B1F3A] px-4 py-8 md:px-8 md:py-10 lg:px-16">
        <div className="mx-auto max-w-7xl">
          <PageHeader
            kicker="Cursos · Básico ao Intermediário"
            title={<>Inglês para o mundo, <span className="text-[#FCA5A5]">do seu jeito brasileiro.</span></>}
            lede="Você não precisa imitar americano nem britânico. Aqui você aprende inglês global para ser entendido em qualquer país, falando o seu inglês brasileiro com confiança."
          />
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link href="#formatos" className="btn-primary inline-flex min-h-12 items-center justify-center gap-2">Ver cursos, formatos e preços <ArrowRight size={18} aria-hidden="true" /></Link>
            <Link href="/teste-de-nivel" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-white/60 px-5 font-black text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Teste de nível gratuito</Link>
          </div>
          {cursos.length > 0 && (
            <p className="mt-6 text-base font-bold text-white/85">
              {cursos.length} {cursos.length === 1 ? "curso" : "cursos"} · {totalModulos} módulos · {totalNiveis} {totalNiveis === 1 ? "nível" : "níveis"} no catálogo
            </p>
          )}
        </div>
      </section>

      {/* Cursos */}
      <section id="formatos" className="scroll-mt-24 border-t border-border bg-muted/60 px-4 py-8 dark:bg-background md:px-8 lg:px-16">
        <div className="mx-auto max-w-7xl">
          <div className="mb-6">
            <span className="section-kicker">Disponível agora</span>
            <h2 className="mt-2 text-3xl font-black text-foreground md:text-4xl">
              Cursos abertos, formatos e preços
            </h2>
          </div>

          <CourseTypeLegend />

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


          {/* Catálogo vazio: o CourseFinder já mostra o único estado vazio
              (PUB2-01) — não renderizar um segundo EmptyState aqui. */}
          {cursos.length > 0 && (
            <CourseCatalog
              courses={cursos.map((curso) => ({
                id: curso.id,
                level: curso.level,
                title: curso.title,
                description: curso.description,
                modules: curso.modules,
                imageUrl: curso.imageUrl,
                isFree: isCourseFree(curso),
                price: curso.price,
                category: curso.category,
                courseType: curso.courseType,
                // Só o fato, nunca a URL: o endereço do ambiente externo
                // só aparece para quem tem acesso, na página do curso.
                hasExternalEnvironment: Boolean(curso.externalRedirectUrl),
                syncModality: curso.syncModality,
                purpose: curso.purpose,
                espArea: curso.espArea,
                publishedOffers: publishedOffersByCourse.get(curso.id) ?? [],
              }))}
              purchasedCourseIds={Array.from(purchasedCourseIds)}
              enrolledCourseIds={Array.from(enrolledCourseIds)}
              wishlistCourseIds={Array.from(wishlistCourseIds)}
            />
          )}
        </div>
      </section>

      <section className="border-b border-border bg-muted/60 px-4 py-8 dark:bg-background md:px-8 lg:px-16" aria-labelledby="objetivo-title">
        <div className="mx-auto max-w-7xl">
          <p className="text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">Objetivo e método</p>
          <h2 id="objetivo-title" className="mt-2 text-3xl font-black tracking-tight text-foreground md:text-4xl">Para onde você quer ir?</h2>
          <p className="mt-2 max-w-3xl text-base leading-6 text-muted-foreground">Inglês é língua global: você aprende a se comunicar com pessoas de muitos países e sotaques, sem ficar preso a um único país.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: BriefcaseBusiness, title: "Trabalho e entrevista", text: "Reuniões, mensagens e entrevista.", href: "/objetivos/trabalho-e-entrevista" },
              { icon: Plane, title: "Viagem e conversação", text: "Conversar sem travar.", href: "/objetivos/viagem-e-conversacao" },
              { icon: School, title: "Jovens e reforço", text: "Base para acompanhar a escola.", href: "/objetivos/jovens-e-reforco-escolar" },
              { icon: RefreshCcw, title: "Começar do zero", text: "Do básico ao intermediário, passo a passo.", href: "/objetivos/comecar-do-zero" },
            ].map(({ icon: Icon, title, text, href }) => (
              <Link key={title} href={href} className="surface-card interactive-card group min-h-28 bg-white p-5 text-[#14213D] dark:bg-[#14213D] dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <Icon className="text-primary dark:text-brand-300" size={24} aria-hidden="true" />
                <span className="mt-3 flex items-start justify-between gap-3 font-black text-foreground group-hover:text-primary dark:group-hover:text-brand-300">{title}<ArrowRight className="mt-0.5 shrink-0" size={18} aria-hidden="true" /></span>
                <span className="mt-1 block text-base leading-6 text-muted-foreground">{text}</span>
              </Link>
            ))}
          </div>

          <div className="mt-8 grid gap-3 md:grid-cols-3" aria-label="Como a aula funciona">
            {[
              { icon: Lightbulb, title: "1. Entrar no tema", text: "Tema ligado à sua realidade." },
              { icon: BookOpen, title: "2. Estudar com correção", text: "Vocabulário e gramática em contexto, com correção." },
              { icon: Mic2, title: "3. Usar de verdade", text: "Fala e escrita em situações reais." },
            ].map(({ icon: Icon, title, text }, index) => (
              <div key={title} className="flex gap-3 rounded-lg border border-border bg-card p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 font-black text-primary dark:text-brand-300">{index + 1}</span>
                <span><span className="flex items-center gap-2 font-black text-foreground">{title}<Icon size={17} aria-hidden="true" className="text-primary dark:text-brand-300" /></span><span className="mt-1 block text-base leading-6 text-muted-foreground">{text}</span></span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="trilhas" className="scroll-mt-24 bg-white px-4 py-8 dark:bg-background md:px-8 lg:px-16" aria-labelledby="trilhas-title">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">Caminho de níveis</p>
              <h2 id="trilhas-title" className="mt-2 text-3xl font-black tracking-tight text-foreground md:text-4xl">Do básico ao intermediário, um passo de cada vez</h2>
              <p className="mt-2 text-base text-muted-foreground">A biblioteca de materiais pode avançar até C1 e C2, conforme o objetivo.</p>
            </div>
            <span className="flex flex-wrap gap-x-5"><Link href="/niveis" className="inline-flex min-h-11 items-center font-black text-primary hover:underline dark:text-brand-300">Entender os níveis</Link><Link href="/salvador" className="inline-flex min-h-11 items-center font-black text-primary hover:underline dark:text-brand-300">Presencial em Salvador</Link></span>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { level: "A1", name: "Básico 1", title: "Primeiros passos", text: "Apresentações, rotina e pedidos." },
              { level: "A2", name: "Básico 2", title: "Autonomia básica", text: "Passado, planos e dia a dia." },
              { level: "B1", name: "Intermediário", title: "Conversação", text: "Opiniões, histórias e viagens." },
              { level: "B2", name: "Intermediário Superior", title: "Confiança", text: "Argumentação e trabalho." },
            ].map((item) => (
              <article key={item.level} className="surface-card bg-white p-5 text-[#14213D] dark:bg-[#14213D] dark:text-white">
                <p className="text-3xl font-black text-primary dark:text-brand-300">{item.name}</p>
                <p className="mt-1 text-base font-bold text-muted-foreground">CEFR {item.level}</p>
                <h3 className="mt-2 font-black text-foreground">{item.title}</h3>
                <p className="mt-1 text-base leading-6 text-muted-foreground">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="on-brand bg-primary px-4 py-12 dark:bg-[#B5121B] md:px-8 lg:px-16">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-3xl font-black text-white md:text-4xl">Não sabe seu nível?</h2>
            <p className="mt-2 text-lg text-brand-100">Experimental gratuita de cerca de 30 minutos para confirmar nível e formato.</p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <TrackedWhatsAppLink href={CONTACT_WHATSAPP_HOMEPAGE_URL} placement="cursos-cta" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 font-black text-primary transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              <MessageCircle size={20} aria-hidden="true" /> Falar no WhatsApp
            </TrackedWhatsAppLink>
            <Link href="/planos" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-white/70 px-6 font-black text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Planos e preços</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
