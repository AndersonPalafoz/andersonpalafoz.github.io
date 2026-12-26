import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // O preview gerenciado e o builder nativo do Vercel precisam compartilhar o diretório padrão.
  // Artefatos `.next` são ignorados pelo Git e nunca devem ser enviados ao repositório.
  distDir: ".next",
  // O indicador/devtools de segmentos do Next 15.5 pode gerar um Client Manifest inconsistente no preview gerenciado.
  devIndicators: false,
  // Compressão de HTML/JSON no servidor (padrão do Next, explícito aqui
  // para não regredir sem perceber): em celular fraco/rede lenta é o
  // ganho mais barato, sem tocar em qualidade de imagem ou fonte.
  compress: true,
  images: {
    formats: ["image/avif", "image/webp"],
    // 80 é a qualidade pedida no rodapé (components/footer.tsx): fora da
    // allowlist o Next 16 coage para o valor permitido mais próximo,
    // servindo qualidade diferente da pretendida. 70/75/85 seguem.
    qualities: [70, 75, 80, 85, 100],
    // Larguras extras para celular fraco (ex.: Galaxy A14, ~360px CSS):
    // 540 (1,5x) e 720 (2x) evitam baixar o degrau de 750/828 quando o
    // aparelho pede menos — mesma qualidade, menos bytes no aparelho que
    // mais sofre. Teto em 1920: a maior exibição real é o hero (~580px
    // CSS), então 1920 cobre mais de 3x sem perda visível e nenhum
    // aparelho baixa degrau maior que isso.
    deviceSizes: [540, 640, 720, 750, 828, 1080, 1200, 1920],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Capas versionadas da vitrine (/api/capas/*.jpg?v=1, B17): o Next 16
    // exige localPatterns para imagem local com query. O padrão /** sem
    // query preserva todas as imagens locais atuais; ao subir a versão de
    // uma capa (lib/material-covers.ts), adicione o novo ?v=N aqui.
    localPatterns: [
      { pathname: "/**", search: "" },
      { pathname: "/api/capas/**", search: "?v=1" },
    ],
    remotePatterns: [
      { protocol: "https", hostname: "hebbkx1anhila5yf.public.blob.vercel-storage.com", pathname: "/**" },
      { protocol: "https", hostname: "img.youtube.com", pathname: "/vi/**" },
      { protocol: "https", hostname: "lh3.googleusercontent.com", pathname: "/**" },
    ],
  },
  experimental: {
    // Só pacotes de barrel import usados de verdade no cliente:
    // lucide-react (ícones em ~todas as telas) e recharts (gráficos do
    // admin). Carrega só os módulos usados, sem mudar API nem visual.
    optimizePackageImports: ["lucide-react", "recharts"],
  },
  typescript: {
    tsconfigPath: "./tsconfig.json",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
          // Isola a janela de aberturas cross-origin sem quebrar popup de
          // login/pagamento (allow-popups mantém o fluxo atual).
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          {
            // Efetiva endurecida (Lote 6, 26/12/2026): Stripe.js e Google
            // Fonts não carregam no cliente (checkout é redirect, fonte é
            // local) e toda chamada fetch do cliente é same-origin
            // (/api/*, inclusive dicionário) — script/style/font/connect/
            // frame fechados no que é usado. 'unsafe-inline' fica: scripts
            // inline do Next (RSC/tema/JSON-LD), janelas de impressão e
            // style={{}} do React dependem dele; nonce exigiria layout
            // dinâmico (custo no A14/cache) — etapa futura. Sem
            // 'unsafe-eval' em produção. img/media https: ficam: imagem e
            // mídia editorial externa (blog/aula) têm host aberto por
            // desenho; fechar exige allowlist de conteúdo, não só CSP.
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "base-uri 'self'",
              "object-src 'none'",
              "frame-ancestors 'self'",
              "form-action 'self' https://checkout.stripe.com",
              `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: https:",
              "media-src 'self' blob: https:",
              "font-src 'self' data:",
              `connect-src 'self'${process.env.NODE_ENV === "development" ? " ws:" : ""}`,
              "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
              "worker-src 'self' blob:",
              "manifest-src 'self'",
              "report-uri /api/csp-report",
              "report-to csp",
            ].join("; "),
          },
          {
            // Candidata estrita, só relatório: sem hosts sem uso (Stripe.js e
            // Google Fonts não carregam no cliente), connect só same-origin e
            // img/media só hosts conhecidos. Apertar a efetiva só com 2-4
            // semanas de relatórios limpos em /api/csp-report.
            key: "Content-Security-Policy-Report-Only",
            value: [
              "default-src 'self'",
              "base-uri 'self'",
              "object-src 'none'",
              "frame-ancestors 'self'",
              "form-action 'self' https://checkout.stripe.com",
              `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: https://hebbkx1anhila5yf.public.blob.vercel-storage.com https://img.youtube.com https://lh3.googleusercontent.com https://*.supabase.co https://upload.wikimedia.org",
              "media-src 'self' blob: https://hebbkx1anhila5yf.public.blob.vercel-storage.com https://*.supabase.co https://api.dictionaryapi.dev https://api.opendictionary.dev https://upload.wikimedia.org",
              "font-src 'self' data:",
              "connect-src 'self'",
              "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
              "worker-src 'self' blob:",
              "manifest-src 'self'",
              "report-uri /api/csp-report",
              "report-to csp",
            ].join("; "),
          },
          { key: "Reporting-Endpoints", value: 'csp="/api/csp-report"' },
        ],
      },
      {
        source: "/materiais/:path*.pdf",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
      {
        source: "/:path*(png|jpg|jpeg|gif|webp|avif|svg|ico|woff|woff2)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/about", destination: "/sobre", permanent: true },
      { source: "/aulas", destination: "/cursos", permanent: true },
      { source: "/aulas-de-ingles-salvador", destination: "/salvador", permanent: true },
      { source: "/niveis-de-ingles", destination: "/niveis", permanent: true },
      { source: "/privacidade", destination: "/politica-privacidade", permanent: true },
      { source: "/courses", destination: "/cursos", permanent: true },
      { source: "/materials", destination: "/materiais", permanent: true },
      { source: "/contact", destination: "/contato", permanent: true },
      { source: "/objetivos", destination: "/cursos", permanent: true },
      { source: "/experimental", destination: "/aula-experimental", permanent: true },
      { source: "/precos", destination: "/planos", permanent: true },
      { source: "/valores", destination: "/planos", permanent: true },
      { source: "/teste", destination: "/teste-de-nivel", permanent: true },
      { source: "/entrar", destination: "/login", permanent: true },
      { source: "/certificado", destination: "/verificar", permanent: true },
      { source: "/dashboard/courses", destination: "/dashboard/cursos", permanent: true },
      { source: "/dashboard/activities", destination: "/dashboard/atividades", permanent: true },
      { source: "/dashboard/library", destination: "/dashboard/biblioteca", permanent: true },
      { source: "/dashboard/calendar", destination: "/dashboard/calendario", permanent: true },
      { source: "/dashboard/certificates", destination: "/dashboard/certificados", permanent: true },
      { source: "/dashboard/profile", destination: "/dashboard/perfil", permanent: true },
      { source: "/dashboard/materiais", destination: "/dashboard/biblioteca", permanent: true },
      { source: "/admin/artigos", destination: "/admin/blog", permanent: true },
      { source: "/professor/progresso", destination: "/professor/progresso-aulas", permanent: true },
      { source: "/professor/speaking", destination: "/professor/progresso-aulas", permanent: true },
      { source: "/professor/turmas-externas/gerenciar", destination: "/professor/turmas-externas", permanent: true },
      { source: "/dashboard/ia-teste", destination: "/dashboard/speaking", permanent: true },
      { source: "/dashboard/aluno-externo/perfil", destination: "/dashboard/perfil", permanent: true },
      // Links antigos/cache: perfil na raiz e "Provas e questões" apontavam
      // para rotas inexistentes (404 logado em 24/12/2026).
      { source: "/perfil", destination: "/dashboard/perfil", permanent: true },
      { source: "/admin/provas", destination: "/admin/avaliacoes", permanent: true },
      // Rota antiga de guia (404 logado em 25/12/2026): o passado simples
      // é coberto pelo guia gratuito de tempos verbais do passado.
      { source: "/materiais/guia/gramatica-simple-past", destination: "/materiais/vitrine/guia-tempos-verbais-passado", permanent: true },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/favicon.ico", destination: "/api/brand/favicon-v4.ico" },
        { source: "/favicon-v1.png", destination: "/api/brand/favicon-v4.png" },
        { source: "/logo-horizontal.png", destination: "/api/brand/logo-horizontal-v5.png" },
        { source: "/logo-principal.png", destination: "/api/brand/logo-principal-v5.png" },
        { source: "/logo-monocromatica.png", destination: "/api/brand/logo-monocromatica-v2.png" },
      ],
    };
  },
  skipTrailingSlashRedirect: true,
  onDemandEntries: {
    maxInactiveAge: 60 * 1000,
    pagesBufferLength: 5,
  },
  // Disable static generation for error pages to avoid build issues
  staticPageGenerationTimeout: 120,
};

export default nextConfig;
