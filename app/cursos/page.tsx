// Catálogo com cache de 300s (unstable_cache abaixo); a parte
// personalizada (comprados/matriculados/salvos) ainda lê a sessão no
// servidor, então a rota segue dinâmica por requisição logada (B6).
export const revalidate = 300;
import { publicMetadata } from "@/lib/seo";

import Link from "next/link";
import { BookOpen, MessageCircle, ArrowRight, Lightbulb, Mic2, RotateCcw } from "lucide-react";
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

export const metadata = publicMetadata({ title: "Cursos de Inglês | Anderson Palafoz", description: "Trilhas de inglês do A1 ao B2 com Anderson Palafoz: conversação, trabalho, viagem e reforço, online ou presencial em Salvador.", path: "/cursos" });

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
      {/* Hero Section */}
      <section className="on-brand relative flex min-h-[68vh] items-center bg-[#0B1F3A] px-4 py-20 md:px-8 lg:px-16">
        <div className="max-w-7xl mx-auto w-full">
          <div className="space-y-8 max-w-3xl">
            <PageHeader
              kicker="Cursos · A1 ao B2"
              title={
                <>
                  Inglês para o seu
                  <span className="block text-[#FCA5A5]">próximo passo, sem enrolação.</span>
                </>
              }
              lede="Escolha pelo objetivo. Eu confirmo nível e formato com você na experimental gratuita de cerca de 30 minutos. Você fala inglês em toda aula, não só estuda regra."
            />

            {/* Stats — ocultas enquanto não há cursos publicados */}
            {cursos.length > 0 && (
            <div className="grid max-w-2xl grid-cols-1 gap-3 pt-8 sm:grid-cols-3 sm:gap-6">
              <div className="surface-card p-4 sm:p-5">
                <p className="text-3xl font-black text-primary dark:text-brand-300">{cursos.length}</p>
                <p className="text-muted-foreground dark:text-muted-foreground text-base">Cursos Disponíveis</p>
              </div>
              <div className="surface-card p-4 sm:p-5">
                <p className="text-3xl font-black text-primary dark:text-brand-300">{totalModulos}</p>
                <p className="text-muted-foreground dark:text-muted-foreground text-base">Módulos ao Todo</p>
              </div>
              <div className="surface-card p-4 sm:p-5">
                <p className="text-3xl font-black text-primary dark:text-brand-300">{totalNiveis}</p>
                <p className="text-muted-foreground dark:text-muted-foreground text-base">Níveis no catálogo</p>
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
            <p className="text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">1 · Comece pelo seu objetivo</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground md:text-4xl">Qual é o próximo passo que você quer dar?</h2>
            <p className="mt-4 leading-7 text-muted-foreground dark:text-muted-foreground">Explore uma trilha organizada ou fale comigo para escolher o nível mais adequado para sua rotina.</p>
          </div>
          <div className="mt-8 max-w-3xl space-y-0 divide-y divide-border border-y border-border">
            {[
              { title: "Trabalho e entrevista", text: "Apresentação, reuniões, mensagens e entrevista em inglês, no seu nível.", href: "/objetivos/trabalho-e-entrevista" },
              { title: "Viagem e conversação", text: "Situações reais para viajar e conversar sem travar.", href: "/objetivos/viagem-e-conversacao" },
              { title: "Jovens e reforço escolar", text: "Base sólida e acompanhamento de perto para acompanhar a escola.", href: "/objetivos/jovens-e-reforco-escolar" },
              { title: "Começar do zero", text: "Organizar os fundamentos e avançar nível a nível, do A1 ao B2.", href: "/objetivos/comecar-do-zero" },
            ].map(({ title, text, href }, index) => (
              <Link key={title} href={href} className="group flex items-start gap-5 py-5">
                <span className="text-2xl font-semibold text-primary dark:text-brand-300">0{index + 1}</span>
                <span>
                  <span className="block font-black text-foreground group-hover:text-primary dark:text-foreground dark:group-hover:text-brand-300">{title}</span>
                  <span className="mt-1 block text-base leading-6 text-muted-foreground dark:text-muted-foreground">{text}</span>
                </span>
                <ArrowRight size={16} aria-hidden="true" className="ml-auto mt-1.5 shrink-0 text-primary transition-transform group-hover:translate-x-1 dark:text-brand-300" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white px-4 py-16 dark:bg-background md:px-8 lg:px-16" aria-labelledby="metodo-title">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">Aprender fazendo</p>
            <h2 id="metodo-title" className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground md:text-4xl">Um caminho claro da compreensão ao uso real</h2>
            <p className="mt-4 leading-7 text-muted-foreground dark:text-muted-foreground">Cada etapa da aula tem um papel: eu preparo, a gente estuda junto e você usa o inglês de verdade.</p>
          </div>
          <ol className="mt-8 max-w-3xl space-y-0 divide-y divide-border border-y border-border">
            {[
              { icon: Lightbulb, title: "Engage", text: "A gente começa pelo que você já sabe: eu conecto o tema à sua realidade antes de apresentar qualquer conteúdo novo." },
              { icon: BookOpen, title: "Study", text: "Eu explico vocabulário, gramática e pronúncia em contexto — não é lista solta, é dentro de frases que você vai usar — e você pratica com atividades guiadas — nas aulas ao vivo, com correção minha na hora; nas atividades enviadas pelo painel (como gravações de speaking), com devolutiva minha depois, pelo próprio painel." },
              { icon: Mic2, title: "Activate", text: "Você usa o inglês em tarefas de fala e escrita e em situações reais, no seu ritmo." },
            ].map(({ icon: Icon, title, text }, index) => (
              <li key={title} className="flex items-start gap-5 py-5">
                <span className="text-2xl font-semibold text-primary dark:text-brand-300">0{index + 1}</span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-black text-foreground dark:text-foreground">{title}<Icon className="text-primary dark:text-brand-300" size={18} aria-hidden="true" /></span>
                  <span className="mt-1 block text-base leading-6 text-muted-foreground dark:text-muted-foreground">{text}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-5 flex items-start gap-2 text-base leading-6 text-muted-foreground dark:text-muted-foreground">
            <RotateCcw className="mt-1 shrink-0 text-primary dark:text-brand-300" size={16} aria-hidden="true" />
            A reflexão sobre o aprendizado ajuda você a reconhecer avanços e planejar os próximos passos.
          </p>
        </div>
      </section>

      <section id="trilhas" className="scroll-mt-24 border-y border-border bg-muted/60 px-4 py-16 dark:bg-background md:px-8 lg:px-16" aria-labelledby="trilhas-title">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">2 · Trilhas por nível</p>
            <h2 id="trilhas-title" className="mt-3 text-3xl font-black tracking-tight text-foreground md:text-4xl">Do A1 ao B2, um passo de cada vez</h2>
            <p className="mt-4 leading-7 text-muted-foreground">As aulas vão do A1 ao B2. A biblioteca de materiais pode avançar até C1 e C2, conforme o objetivo. Não sabe seu nível? Faça o teste gratuito e confirme na experimental online de cerca de 30 minutos.</p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { level: "A1", title: "Primeiros passos", text: "Apresentações, rotina, pedidos e frases para se virar." },
              { level: "A2", title: "Autonomia básica", text: "Passado, planos, trabalho e situações do dia a dia." },
              { level: "B1", title: "Conversação", text: "Opiniões, histórias, viagens e trabalho com mais fluidez." },
              { level: "B2", title: "Confiança", text: "Argumentação, entrevistas e comunicação profissional." },
            ].map((item) => (
              <article key={item.level} className="surface-card p-5">
                <p className="text-3xl font-black text-primary dark:text-brand-300">{item.level}</p>
                <h3 className="mt-2 font-black text-foreground">{item.title}</h3>
                <p className="mt-2 text-base leading-6 text-muted-foreground">{item.text}</p>
              </article>
            ))}
          </div>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/teste-de-nivel" className="btn-primary inline-flex min-h-12 items-center justify-center">Fazer o teste de nível gratuito</Link>
            <Link href="/niveis" className="btn-secondary inline-flex min-h-12 items-center justify-center">Entender os níveis A1–B2</Link>
            <Link href="/salvador" className="btn-secondary inline-flex min-h-12 items-center justify-center">Presencial em Salvador e online</Link>
            <Link href="/planos" className="btn-secondary inline-flex min-h-12 items-center justify-center">Ver planos e preços</Link>
          </div>
        </div>
      </section>

      {/* Cursos */}
      <section id="catalogo-cursos" className="scroll-mt-24 bg-white px-4 py-20 dark:bg-background md:px-8 lg:px-16">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12">
            <span className="section-kicker">{cursos.length > 0 ? "3 · Formatos e catálogo" : "3 · Formatos e trilhas"}</span>
            <h2 className="mt-4 text-4xl font-black text-foreground dark:text-foreground md:text-5xl">
              Escolha como estudar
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

      {/* CTA Section */}
      <section className="on-brand py-20 px-4 md:px-8 lg:px-16 bg-primary dark:bg-[#B5121B]">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <h2 className="text-4xl md:text-5xl font-bold text-white">
            Não sabe por onde começar? Me chama no WhatsApp e a gente descobre seu nível juntos.
          </h2>
          <p className="text-lg text-brand-100">
            Me chama no WhatsApp: a gente conversa sobre seu nível, seu objetivo e o melhor formato para você.
          </p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <TrackedWhatsAppLink href={CONTACT_WHATSAPP_HOMEPAGE_URL} placement="cursos-cta" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-white px-8 py-4 text-lg font-semibold text-primary transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-600">
              <MessageCircle size={20} aria-hidden="true" />
              Conversar sobre meu nível
            </TrackedWhatsAppLink>
            {cursos.length > 0 && (
              <Link href="#catalogo-cursos" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-white/70 px-8 py-4 text-lg font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                Ver cursos
              </Link>
            )}
            <Link href="/planos" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/70 px-8 py-4 text-lg font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              Ver planos e preços
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
