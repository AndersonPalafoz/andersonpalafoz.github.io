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
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
          // Isola a janela de aberturas cross-origin sem quebrar popup de
          // login/pagamento (allow-popups mantém o fluxo atual).
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          {
            key: "Content-Security-Policy-Report-Only",
            value: [
              "default-src 'self'",
              "base-uri 'self'",
              "object-src 'none'",
              "frame-ancestors 'self'",
              "form-action 'self' https://checkout.stripe.com",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: blob: https:",
              "media-src 'self' blob: https:",
              "font-src 'self' data: https://fonts.gstatic.com",
              "connect-src 'self' https: wss:",
              "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://www.youtube.com https://www.youtube-nocookie.com",
              "worker-src 'self' blob:",
              "manifest-src 'self'",
            ].join("; "),
          },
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
      { source: "/objetivos", destination: "/cursos", permanent: false },
      { source: "/experimental", destination: "/contato#experimental", permanent: false },
      { source: "/precos", destination: "/planos", permanent: true },
      { source: "/valores", destination: "/planos", permanent: true },
      { source: "/teste", destination: "/teste-de-nivel", permanent: true },
      { source: "/entrar", destination: "/login", permanent: true },
      { source: "/certificado", destination: "/verificar", permanent: false },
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
