import React from "react";
import { publicMetadata } from "@/lib/seo";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  Heart,
  Languages,
  Lightbulb,
  MonitorSmartphone,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";

export const metadata = publicMetadata({ title: "Sobre Anderson Bacelar Palafoz | Professor de Inglês e Pesquisador", description: "Conheça a trajetória, formação acadêmica na UFBA e a proposta de aulas de inglês do A1 ao B2, com materiais que podem avançar até os níveis C1 e C2.", path: "/sobre" });

const timelineEvents = [
  {
    period: "2019–2021 — UFBA/CNPq",
    titulo: "Iniciação científica em linguística",
    descricao:
      "Pesquisa em morfossintaxe na UFBA, com apresentações acadêmicas sobre a estrutura da língua — base que hoje aparece nas minhas explicações de gramática em aula.",
  },
  {
    period: "2021–2022 — Salvador",
    titulo: "Professor de inglês na Prepara Cursos",
    descricao:
      "Atuei como professor freelancer de inglês em duas unidades da Prepara Cursos em Salvador, com turmas de jovens e adultos.",
  },
  {
    period: "2021–2023 — NUPEL/UFBA",
    titulo: "Professor de inglês no NUPEL/UFBA",
    descricao:
      "Lecionei inglês no Núcleo Permanente de Extensão em Letras (NUPEL) da UFBA, programa de extensão que oferece cursos de línguas à comunidade.",
  },
  {
    period: "Licenciatura em Letras — UFBA",
    titulo: "Licenciatura em Letras com Inglês pela UFBA",
    descricao:
      "Sou licenciado em Letras com Inglês pela UFBA, com formação em linguística aplicada, morfossintaxe e metodologias de ensino de segunda língua.",
  },
  {
    period: "Desde 2025 — SIMAL",
    titulo: "Professor de inglês no SIMAL",
    descricao:
      "Dou aula no SIMAL, projeto que atua dentro de uma escola da rede municipal de Salvador, com turmas do básico ao intermediário.",
  },
  {
    period: "2025–2026 — PROFICI/UFBA",
    titulo: "Professor no PROFICI/UFBA",
    descricao:
      "Já lecionei no Programa de Proficiência em Língua Estrangeira (PROFICI) da UFBA, no âmbito do Idiomas sem Fronteiras (IsF).",
  },
  {
    period: "MegaWorks — aos sábados",
    titulo: "Aulas de inglês na MegaWorks",
    descricao:
      "Aos sábados, dou aula na MegaWorks para turmas de jovens e adolescentes, do básico ao intermediário.",
  },
  {
    period: "Bacharelado em Inglês — UFBA, em curso",
    titulo: "Bacharelado em Inglês na UFBA",
    descricao:
      "Estou cursando o bacharelado em Inglês na UFBA, com conclusão prevista para 2027, aprofundando literatura, sintaxe e produção acadêmica.",
  },
  {
    period: "Plataforma própria",
    titulo: "Plataforma digital com cursos e materiais",
    descricao:
      "Escrevo meus próprios materiais e organizo trilhas e worksheets neste site, sempre com prática de verdade em aula.",
  },
];

const researchInterests = [
  {
    icon: Languages,
    titulo: "Morfologia e Sintaxe",
    descricao: "Estrutura frasal e verbos inacusativos e inergativos na aquisição do inglês.",
  },
  {
    icon: Users,
    titulo: "Linguística Aplicada e Autoetnografia",
    descricao: "Pesquisa sobre minha experiência como professor no Idiomas sem Fronteiras (IsF), com olhar autoetnográfico para o ensino de inglês para objetivos específicos. Minha identidade cristã faz parte da minha posicionalidade como professor e pesquisador, com respeito à liberdade de cada aluno — sem proselitismo em sala.",
  },
  {
    icon: MonitorSmartphone,
    titulo: "Tecnologia e Ferramentas Digitais na Educação",
    descricao: "Ferramentas digitais para personalizar o estudo de cada aluno.",
  },
  {
    icon: BookOpen,
    titulo: "Quadrinhos como Ferramenta Pedagógica",
    descricao: "Narrativas visuais e quadrinhos para dinamizar a leitura e a compreensão de vocabulário.",
  },
];

export default function SobrePage() {
  return (
    <div className="w-full bg-background text-foreground transition-colors duration-300">
      {/* Hero Section */}
      <section className="public-hero relative px-4 py-20 sm:px-6 md:px-8 lg:px-16 lg:py-28 border-b border-border dark:border-border">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16">
            <div className="space-y-6">
              <PageHeader
                kicker="Minha trajetória"
                title={
                  <>
                    Sobre
                    <span className="block text-primary dark:text-brand-300">Anderson Bacelar Palafoz</span>
                  </>
                }
                lede={
                  <>
                    Professor de inglês licenciado e graduando em Letras com Inglês pela <strong className="font-semibold text-foreground dark:text-foreground">Universidade Federal da Bahia (UFBA)</strong>. Pesquisador em Linguística Aplicada, com interesse em autoetnografia da experiência docente no Idiomas sem Fronteiras (IsF) e no ensino de inglês para objetivos específicos. Como pai de duas meninas pequenas, vejo em casa o que aplico nas aulas: inglês se aprende com histórias, envolvimento e comunicação de verdade — com estrutura e rigor.
                  </>
                }
                actions={
                  <>
                    <Link
                      href="/cursos"
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary hover:bg-primary/90 px-6 py-3 font-bold text-white transition-all shadow-[4px_4px_0_rgba(181,18,27,0.25)] active:scale-[0.98] dark:bg-[#B5121B]"
                    >
                      Conhecer cursos
                      <ArrowRight size={18} aria-hidden="true" />
                    </Link>
                    <Link
                      href="/materiais"
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-border dark:border-border bg-white dark:bg-muted px-6 py-3 font-bold text-foreground dark:text-foreground transition-all hover:bg-muted dark:hover:bg-muted active:scale-[0.98]"
                    >
                      Explorar Materiais
                    </Link>
                  </>
                }
              />
              <p className="max-w-2xl rounded-lg border border-border dark:border-border bg-muted dark:bg-card px-4 py-3 text-base leading-6 text-muted-foreground dark:text-muted-foreground">
                As aulas são organizadas do <strong>A1 ao B2</strong>; a biblioteca de materiais pode avançar até os níveis <strong>C1 e C2</strong>, conforme o objetivo de estudo.
              </p>
            </div>

            <div className="relative">
              <div className="surface-card p-8 sm:p-10">
                <p className="text-xs font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">Resumo Profissional</p>
                <h2 className="mt-3 text-2xl font-black text-foreground dark:text-foreground">O que eu faço, na prática</h2>
                <p className="mt-4 leading-7 text-muted-foreground dark:text-muted-foreground text-base">
                  Sou licenciado em Letras com Inglês pela UFBA e dou aula no SIMAL e na MegaWorks — o SIMAL é um projeto que atua dentro de uma escola da rede municipal de Salvador. Já lecionei no PROFICI/UFBA (2025–2026) e, antes, no NUPEL/UFBA e na Prepara Cursos em Salvador. Estou cursando o bacharelado em Inglês, com conclusão prevista para 2027, e escrevo meus próprios materiais de aula.
                </p>
                <div className="mt-8 grid grid-cols-2 gap-6 border-t border-border dark:border-border pt-6">
                  <div>
                    <p className="text-3xl font-black text-primary dark:text-brand-300">UFBA</p>
                    <p className="mt-1 text-base font-semibold text-muted-foreground dark:text-muted-foreground">Letras com Inglês</p>
                  </div>
                  <div>
                    <p className="text-3xl font-black text-primary dark:text-brand-300">ESA</p>
                    <p className="mt-1 text-base font-semibold text-muted-foreground dark:text-muted-foreground">Modelo Metodológico</p>
                  </div>
                </div>
                <div className="mt-8 flex flex-wrap gap-3 border-t border-border dark:border-border pt-6">
                  <a href="https://lattes.cnpq.br/9659285158215541" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border dark:border-border px-4 py-2 text-base font-bold text-foreground dark:text-foreground transition hover:bg-muted dark:hover:bg-muted">Currículo Lattes</a>
                  <a href="https://instagram.com/andersonpalafoz" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border dark:border-border px-4 py-2 text-base font-bold text-foreground dark:text-foreground transition hover:bg-muted dark:hover:bg-muted">Instagram</a>
                  <a href="https://www.threads.net/@andersonpalafoz" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border dark:border-border px-4 py-2 text-base font-bold text-foreground dark:text-foreground transition hover:bg-muted dark:hover:bg-muted">Threads</a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Academic Background Section */}
      <section className="bg-card px-4 py-16 sm:px-6 md:px-8 lg:px-16 lg:py-24 border-b border-border dark:border-border">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 text-center sm:mb-16">
            <p className="mb-3 text-xs font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">Base Universitária</p>
            <h2 className="text-3xl font-black sm:text-4xl text-foreground dark:text-foreground">Formação Acadêmica e Pesquisa</h2>
            <p className="mx-auto mt-3 max-w-2xl text-muted-foreground dark:text-muted-foreground text-base">
              Trajetória na UFBA, da licenciatura ao bacharelado em curso, com pesquisa em linguística.
            </p>
          </div>

          <div className="mx-auto max-w-3xl divide-y divide-border border-y border-border">
            <div className="flex items-start gap-5 py-6">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                <GraduationCap size={24} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-xl font-black text-foreground dark:text-foreground">Licenciatura em Letras com Inglês</h3>
                <p className="mt-1 text-xs font-black text-primary dark:text-brand-300 uppercase">Universidade Federal da Bahia (UFBA)</p>
                <p className="mt-3 leading-7 text-muted-foreground dark:text-muted-foreground text-base">
                  Formação com habilitação específica no ensino da língua inglesa, englobando fonética, fonologia, morfologia, sintaxe, pragmática e teorias contemporâneas de aquisição de linguagem.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-5 py-6">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                <BookOpen size={24} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-xl font-black text-foreground dark:text-foreground">Bacharelado em Inglês</h3>
                <p className="mt-1 text-xs font-black text-primary dark:text-brand-300 uppercase">Universidade Federal da Bahia (UFBA)</p>
                <p className="mt-3 leading-7 text-muted-foreground dark:text-muted-foreground text-base">
                  Aprofundamento na literatura, na estrutura formal da língua e em pesquisas acadêmicas voltadas para a análise morfossintática e o uso de recursos textuais autênticos.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-5 py-6">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                <Languages size={24} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-xl font-black text-foreground dark:text-foreground">Formação complementar selecionada</h3>
                <p className="mt-1 text-xs font-black text-primary dark:text-brand-300 uppercase">UFRB · IFBA · UFBA</p>
                <ul className="mt-3 space-y-2 leading-7 text-muted-foreground dark:text-muted-foreground text-base">
                  <li>Practical Teaching Course — UFRB (48h)</li>
                  <li>Capacitação de Professores de Língua Inglesa — IFBA (40h)</li>
                  <li>Curso de Língua Inglesa — IFBA (400h)</li>
                  <li>Extensão em Língua Francesa — UFBA (180h)</li>
                </ul>
                <p className="mt-3 leading-7 text-muted-foreground dark:text-muted-foreground text-base">
                  O percurso completo está no meu <a href="https://lattes.cnpq.br/9659285158215541" target="_blank" rel="noopener noreferrer" className="font-bold text-primary dark:text-brand-300 underline underline-offset-4">Currículo Lattes</a>.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Timeline Section */}
      <section className="bg-muted/60 dark:bg-card/60 px-4 py-16 sm:px-6 md:px-8 lg:px-16 lg:py-24 border-b border-border dark:border-border">
        <div className="mx-auto max-w-5xl">
          <div className="mb-12 text-center sm:mb-16">
            <p className="mb-3 text-xs font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">Evolução</p>
            <h2 className="text-3xl font-black sm:text-4xl text-foreground dark:text-foreground">Linha do Tempo Profissional</h2>
            <p className="mx-auto mt-3 max-w-2xl text-muted-foreground dark:text-muted-foreground text-base">
              Os passos da minha formação e do meu trabalho, em ordem.
            </p>
          </div>

          <ol className="mx-auto max-w-3xl space-y-0 divide-y divide-border border-y border-border">
            {timelineEvents.map((item, index) => (
              <li key={index} className="flex items-start gap-5 py-6">
                <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-base font-black text-primary dark:text-brand-300" aria-hidden="true">
                  {index + 1}
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-primary dark:text-brand-300">
                    {item.period}
                  </p>
                  <h3 className="mt-1 text-xl font-black text-foreground dark:text-foreground">{item.titulo}</h3>
                  <p className="mt-2 leading-7 text-muted-foreground dark:text-muted-foreground text-base">{item.descricao}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Research & Interests */}
      <section className="bg-card px-4 py-16 sm:px-6 md:px-8 lg:px-16 lg:py-24 border-b border-border dark:border-border">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 text-center sm:mb-16">
            <p className="mb-3 text-xs font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">Investigação e Prática</p>
            <h2 className="text-3xl font-black sm:text-4xl text-foreground dark:text-foreground">Áreas de Pesquisa e Interesse</h2>
            <p className="mx-auto mt-3 max-w-2xl text-muted-foreground dark:text-muted-foreground text-base">
              Temas que fundamentam a curadoria de materiais, artigos e metodologias aplicadas por aqui.
            </p>
          </div>

          <div className="mx-auto max-w-3xl divide-y divide-border border-y border-border">
            {researchInterests.map((item) => (
              <div key={item.titulo} className="flex items-start gap-5 py-6">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                  <item.icon size={22} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-black text-foreground dark:text-foreground">{item.titulo}</h3>
                  <p className="mt-1 text-base leading-6 text-muted-foreground dark:text-muted-foreground">{item.descricao}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Teaching Philosophy */}
      <section className="bg-muted/60 dark:bg-card/60 px-4 py-16 sm:px-6 md:px-8 lg:px-16 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="mb-3 text-xs font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">Metodologia ESA</p>
              <h2 className="text-3xl font-black leading-tight sm:text-4xl text-foreground dark:text-foreground">
                Como eu ensino
              </h2>
              <p className="mt-4 leading-7 text-muted-foreground dark:text-muted-foreground text-base">
                Você fala inglês em toda aula, não só estuda regra. Eu uso o modelo <strong className="font-semibold text-foreground dark:text-foreground">Engage, Study, Activate (ESA)</strong>: aquecimento, estudo em contexto e uso real — a morfologia e a sintaxe entram a serviço da comunicação.
              </p>
              <ul className="mt-6 space-y-3 text-muted-foreground dark:text-muted-foreground text-base">
                <li className="flex items-center gap-3">
                  <span className="h-2 w-2 rounded-full bg-primary" />
                  <span>Aulas estruturadas com objetivos explícitos e mensuráveis.</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="h-2 w-2 rounded-full bg-primary" />
                  <span>Materiais didáticos originais, worksheets e leituras contextualizadas.</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="h-2 w-2 rounded-full bg-primary" />
                  <span>Integração de tecnologia e ferramentas de produtividade acadêmica.</span>
                </li>
              </ul>
            </div>

            <div className="surface-card p-8 sm:p-10 space-y-6">
              <h3 className="text-2xl font-black text-foreground dark:text-foreground">Valores e Princípios</h3>
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                    <Lightbulb size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <h4 className="font-bold text-foreground dark:text-foreground text-base">Clareza e Transparência</h4>
                    <p className="mt-1 text-base text-muted-foreground dark:text-muted-foreground">Explicações diretas e objetivas, sem complexidade desnecessária.</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                    <Users size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <h4 className="font-bold text-foreground dark:text-foreground text-base">Respeito à Diversidade</h4>
                    <p className="mt-1 text-base text-muted-foreground dark:text-muted-foreground">Respeito a cada aluno, à sua história, às suas crenças e ao seu ritmo de aprendizagem.</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                    <Heart size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <h4 className="font-bold text-foreground dark:text-foreground text-base">Dedicação ao Aluno</h4>
                    <p className="mt-1 text-base text-muted-foreground dark:text-muted-foreground">Acompanhamento contínuo do progresso para garantir autonomia.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Professor e pai: aprender brincando */}
      <section className="bg-card px-4 py-16 sm:px-6 md:px-8 lg:px-16 lg:py-24 border-b border-border">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="section-kicker mb-3">Professor e pai</p>
              <h2 className="text-3xl font-black leading-tight sm:text-4xl text-foreground">
                Ensinar brincando também é ensinar com rigor
              </h2>
              <p className="mt-4 text-base leading-7 text-muted-foreground">
                Ser pai de duas meninas pequenas mudou o meu jeito de ensinar. A convivência em família me mostra todos os dias que criança — e adulto também — aprende melhor quando está envolvido de verdade: com uma história, um jogo, um desafio.
              </p>
              <p className="mt-4 text-base leading-7 text-muted-foreground">
                Histórias e brincadeiras fazem parte da nossa rotina em casa e carregam o mesmo método das minhas aulas: narrativas que dão sentido ao vocabulário, jogos que transformam a prática em diversão e comunicação real, no ritmo de quem aprende.
              </p>
              <p className="mt-4 text-base leading-7 text-muted-foreground">
                Essa experiência com crianças e famílias também guia o meu trabalho com jovens e adultos: ninguém precisa decorar inglês — é preciso viver o inglês, com estrutura, conversa e propósito.
              </p>
            </div>
            <div className="surface-card p-8 sm:p-10 space-y-6">
              <h3 className="text-2xl font-black text-foreground">O que brincar me ensinou sobre ensinar</h3>
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                    <BookOpen size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <h4 className="font-bold text-foreground text-base">Histórias antes de regras</h4>
                    <p className="mt-1 text-base text-muted-foreground">O vocabulário entra pela narrativa — e fica, porque faz sentido.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                    <Heart size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <h4 className="font-bold text-foreground text-base">Aprender sem medo de errar</h4>
                    <p className="mt-1 text-base text-muted-foreground">No jogo, errar é parte do caminho — na aula, também.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                    <Users size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <h4 className="font-bold text-foreground text-base">Família junto no processo</h4>
                    <p className="mt-1 text-base text-muted-foreground">Quando a família participa, o aprendizado continua fora da aula.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="border-y border-border bg-primary px-4 py-14 text-white dark:border-border sm:px-6 lg:px-16 lg:py-18 dark:bg-[#B5121B]">
        <div className="mx-auto flex max-w-7xl flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-brand-300">Próximo passo</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Quer começar? Me chama e a gente descobre seu nível.</h2>
            <p className="mt-3 leading-7 text-white/85">Conheça as aulas ou me chama no WhatsApp — a gente descobre seu nível juntos.</p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Link href="/cursos" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 py-3 font-bold text-primary transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Conhecer cursos <ArrowRight size={18} aria-hidden="true" /></Link>
            <Link href="/contato" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-white/70 px-6 py-3 font-bold text-white transition hover:border-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Falar comigo</Link>
          </div>
        </div>
      </section>


    </div>
  );
}
