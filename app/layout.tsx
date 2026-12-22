import "./globals.css";
import "./accessibility.css";
import { ThemeProvider } from "@/components/theme-provider";
import { SessionProviderWrapper } from "@/components/session-provider";
import { ToastProvider } from "@/components/toast-provider";
import { InactivityMonitor } from "@/components/inactivity-monitor";
import { SiteFrame } from "@/components/site-frame";
import type { Metadata } from "next";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { PrivacyAwareSpeedInsights } from "@/components/speed-insights";
import { PrivacyAwareAnalytics } from "@/components/privacy-aware-analytics";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL || "https://andersonpalafoz.vercel.app"),
  title: "Anderson Palafoz | Professor de Inglês em Salvador e Online",
  description:
    "Aulas de inglês do A1 ao B2 com Anderson Palafoz, professor licenciado pela UFBA em Salvador: online, presencial e turma online, com materiais autorais.",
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
    images: [{ url: BRAND_ASSETS.horizontal, width: 1511, height: 506, alt: "Anderson Palafoz — Professor de Inglês" }],
  },
  twitter: { card: "summary_large_image", title: "Anderson Palafoz | Professor de Inglês em Salvador e Online", description: "Aulas de inglês do A1 ao B2: online, presencial em Salvador e turma online.", images: [BRAND_ASSETS.horizontal] },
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
    {
      "@type": "Person",
      name: "Anderson Bacelar Palafoz",
      jobTitle: "Professor de inglês",
      alumniOf: { "@type": "CollegeOrUniversity", name: "Universidade Federal da Bahia (UFBA)" },
      knowsLanguage: ["pt-BR", "en"],
      url: "https://andersonpalafoz.vercel.app/sobre",
      sameAs: [
        "https://instagram.com/andersonpalafoz",
        "https://www.threads.net/@andersonpalafoz",
        "https://lattes.cnpq.br/9659285158215541",
        "https://www.linkedin.com/in/andersonpalafoz/",
        "https://www.facebook.com/APalafoz/",
      ],
    },
    {
      "@type": "LocalBusiness",
      name: "Anderson Palafoz — Professor de Inglês",
      url: "https://andersonpalafoz.vercel.app",
      telephone: "+55-71-99122-2257",
      email: "palafozanderson@gmail.com",
      address: { "@type": "PostalAddress", addressLocality: "Salvador", addressRegion: "BA", addressCountry: "BR" },
      areaServed: ["Salvador", "Brasil (online)"],
      priceRange: "R$ 75–R$ 450",
      makesOffer: [
        { "@type": "Offer", name: "Aula individual online de inglês (1 hora)", price: "75.00", priceCurrency: "BRL", url: "https://andersonpalafoz.vercel.app/planos" },
        { "@type": "Offer", name: "Aula individual presencial de inglês em Salvador (1 hora)", price: "100.00", priceCurrency: "BRL", url: "https://andersonpalafoz.vercel.app/planos" },
        { "@type": "Offer", name: "Turma online de inglês (mensalidade)", price: "450.00", priceCurrency: "BRL", url: "https://andersonpalafoz.vercel.app/planos" },
      ],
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
        <link rel="icon" href={BRAND_ASSETS.faviconLight} type="image/png" />
        <link rel="alternate icon" href={BRAND_ASSETS.faviconDark} type="image/png" media="(prefers-color-scheme: dark)" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const mode = localStorage.getItem("themeMode");
                const root = document.documentElement;
                root.classList.remove("dark", "high-contrast");
                if (mode === "contrast") {
                  root.classList.add("high-contrast", "dark");
                } else if (mode === "dark") {
                  root.classList.add("dark");
                } else if (mode === "light") {
                  // O estado limpo representa o modo claro.
                } else if (mode === "system") {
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
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
        <SessionProviderWrapper>
          <ThemeProvider>
            <SiteFrame>{children}</SiteFrame>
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
