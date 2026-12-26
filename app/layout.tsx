import "./globals.css";
import "./accessibility.css";
import { ThemeProvider } from "@/components/theme-provider";
import { SessionProviderWrapper } from "@/components/session-provider";
import dynamic from "next/dynamic";
import { Footer } from "@/components/footer";

// Ilhas que o visitante deslogado não usa de imediato: fora do bundle
// inicial das rotas públicas (B8). Toast/Inactivity só agem após interação/login.
const ToastProvider = dynamic(() => import("@/components/toast-provider").then((m) => m.ToastProvider));
const InactivityMonitor = dynamic(() => import("@/components/inactivity-monitor").then((m) => m.InactivityMonitor));
import { SiteFrame } from "@/components/site-frame";
import type { Metadata } from "next";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { PrivacyAwareSpeedInsights } from "@/components/speed-insights";
import { PrivacyAwareAnalytics } from "@/components/privacy-aware-analytics";
import { CookieNotice } from "@/components/cookie-notice";
import { safeJsonLd } from "@/lib/json-ld";
import { andersonPersonSchema, LATTES_URL, LINKEDIN_URL } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL || "https://andersonpalafoz.vercel.app"),
  title: "Anderson Palafoz | Professor de Inglês em Salvador e Online",
  description:
    "Aulas de inglês do básico ao intermediário com Anderson Palafoz, professor licenciado pela UFBA em Salvador: online, presencial e turma online, com materiais autorais.",
  keywords: [
    "professor de inglês em Salvador",
    "aula de inglês online",
    "aula particular de inglês",
    "inglês para entrevista de emprego",
    "aulas de inglês A1 B2",
    "Anderson Palafoz",
  ],
  authors: [{ name: "Anderson Palafoz" }],
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "https://andersonpalafoz.vercel.app",
    siteName: "Anderson Palafoz",
    images: [{ url: BRAND_ASSETS.og, width: 1200, height: 630, alt: "Anderson Palafoz — Professor de Inglês" }],
  },
  twitter: { card: "summary_large_image", title: "Anderson Palafoz | Professor de Inglês em Salvador e Online", description: "Aulas de inglês do básico ao intermediário: online, presencial em Salvador e turma online.", images: [BRAND_ASSETS.og] },
  icons: {
    icon: [
      { url: BRAND_ASSETS.faviconLight, type: "image/png", sizes: "512x512" },
      { url: BRAND_ASSETS.faviconDark, type: "image/png", sizes: "512x512", media: "(prefers-color-scheme: dark)" },
    ],
    shortcut: [{ url: BRAND_ASSETS.faviconIco, type: "image/x-icon" }],
    apple: [{ url: BRAND_ASSETS.appleTouchIcon, type: "image/png", sizes: "180x180" }],
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    andersonPersonSchema(),
    {
      "@type": "LocalBusiness",
      name: "Anderson Palafoz — Professor de Inglês",
      description:
        "Aulas de inglês do básico ao intermediário com Anderson Palafoz, professor licenciado pela UFBA: individual online, individual presencial na residência do aluno em Salvador e turma online.",
      url: "https://andersonpalafoz.vercel.app",
      telephone: "+55-71-99122-2257",
      email: "palafozanderson@gmail.com",
      founder: { "@id": "https://andersonpalafoz.vercel.app/sobre#anderson-palafoz" },
      address: { "@type": "PostalAddress", addressLocality: "Salvador", addressRegion: "BA", addressCountry: "BR" },
      areaServed: ["Salvador", "Brasil (online)"],
      sameAs: [LATTES_URL, LINKEDIN_URL],
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const mode = localStorage.getItem("themeMode");
                const root = document.documentElement;
                root.classList.add("js");
                root.classList.remove("dark", "high-contrast");
                if (mode === "contrast") {
                  root.classList.add("high-contrast", "dark");
                } else if (mode === "dark") {
                  root.classList.add("dark");
                } else if (mode === "light") {
                  // O estado limpo representa o modo claro.
                } else {
                  // Sem preferência salva vale o sistema já no primeiro
                  // paint (B15): nada de flash claro -> escuro.
                  if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
                    root.classList.add("dark");
                  }
                }
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body className={`site-shell font-sans text-foreground antialiased`}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(structuredData) }} />
        <SessionProviderWrapper>
          <ThemeProvider>
            <CookieNotice />
            <SiteFrame footer={<Footer />}>{children}</SiteFrame>
            <ToastProvider />
            <InactivityMonitor />
            <PrivacyAwareSpeedInsights />
            <PrivacyAwareAnalytics />
          </ThemeProvider>
        </SessionProviderWrapper>
      </body>
    </html>
  );
}
