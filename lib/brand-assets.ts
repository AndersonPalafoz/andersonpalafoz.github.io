/**
 * Ativos oficiais da marca Anderson Palafoz.
 * As imagens aprovadas ficam codificadas em texto em lib/brand-data e são
 * servidas como PNG/ICO por /api/brand, porque o conector GitHub usado nas
 * publicações só aceita arquivos UTF-8. Os caminhos antigos são reescritos
 * para a mesma rota em next.config.ts. As URLs v2-v4 de horizontal/
 * compacta/principal servem o desenho v5 aprovado e os contornos v1-v4
 * servem o v6 (aliases em app/api/brand/[asset]/route.ts; módulos v3 e
 * contorno v1-v4 removidos). Ícone azul/favicon/apple-touch v2-v4 servem
 * o desenho v3 vigente dessas variações.
 *
 * V2 intencionais (sem versão v3 gerada, variações aprovadas): monocromática,
 * fundo vermelho, símbolo fundo vermelho, ícone vermelho, ícone P branco em
 * vermelho e favicon P branco em vermelho. Elas ficam só como opção de marca;
 * nenhuma tela do site as usa como logo principal.
 */
export const BRAND_ASSETS = {
  horizontal: "/api/brand/logo-horizontal-v5.png",
  vertical: "/api/brand/logo-principal-v5.png",
  principal: "/api/brand/logo-principal-v5.png",
  monochrome: "/api/brand/logo-monocromatica-v2.png",
  faviconLight: "/api/brand/favicon-v4.png",
  faviconDark: "/api/brand/favicon-v4.png",
  compact: "/api/brand/logo-compacta-v5.png",
  // Centros das letras vazados (v5); contorno branco suavizado seguindo o
  // desenho por fora E por dentro dos centros O/A/P/D/R, só fundo
  // escuro/vermelho/marinho, miolo do centro continua vazado (menor).
  // v4: divisória com contorno ponta a ponta e menos serrilhado.
  // v6: contorno de PROFESSOR DE INGLÊS refeito, natural e legível,
  // uniões parciais, I unido ao resto sem precisar ser 100% unido
  // (Anderson, 23/12/2026).
  compactOutline: "/api/brand/logo-compacta-contorno-v6.png",
  horizontalOutline: "/api/brand/logo-horizontal-contorno-v6.png",
  iconOutline: "/api/brand/logo-icone-contorno-v1.png",
  symbol: "/api/brand/logo-icone-azul-v4.png",
  redBackground: "/api/brand/logo-fundo-vermelho-v2.png",
  symbolRedBackground: "/api/brand/logo-simbolo-fundo-vermelho-v2.png",
  iconBlue: "/api/brand/logo-icone-azul-v4.png",
  iconRed: "/api/brand/logo-icone-vermelho-v2.png",
  iconPWhiteRed: "/api/brand/logo-icone-p-branco-vermelho-v2.png",
  faviconPWhiteRed: "/api/brand/favicon-p-branco-vermelho-v2.png",
  appleTouchIcon: "/api/brand/apple-touch-icon-v4.png",
  faviconIco: "/api/brand/favicon-v4.ico",
  faviconPWhiteRedIco: "/api/brand/favicon-p-branco-vermelho.ico",
  og: "/api/brand/og-anderson-palafoz.png",
} as const;

export const BRAND_ASSET_URLS = BRAND_ASSETS;

/**
 * Dimensões reais (px) dos PNGs servidos, já com a margem transparente do
 * recorte revisado em 23/12/2026. Quem declara width/height (navbar, footer,
 * login, dashboard, recibo, OG/SEO) usa estes valores; o teste de contrato
 * confere contra o IHDR dos arquivos em lib/brand-data.
 */
export const BRAND_ASSET_DIMENSIONS = {
  horizontal: { width: 1024, height: 335 },
  principal: { width: 1024, height: 335 },
  compact: { width: 820, height: 200 },
  iconBlue: { width: 528, height: 493 },
  favicon: { width: 512, height: 512 },
  appleTouchIcon: { width: 180, height: 180 },
} as const;

export const BRAND_LOGO_OPTIONS = [
  {
    name: "Logo horizontal oficial",
    description: "Cabeçalho, rodapé e aplicações institucionais horizontais",
    url: BRAND_ASSETS.horizontal,
    previewUrl: BRAND_ASSETS.horizontal,
  },
  {
    name: "Logo principal vertical",
    description: "Capa, apresentações e aplicações com composição vertical",
    url: BRAND_ASSETS.principal,
    previewUrl: BRAND_ASSETS.principal,
  },
  {
    name: "Logo monocromática",
    description: "Versão oficial para documentos e impressos em escala de cinza",
    url: BRAND_ASSETS.monochrome,
    previewUrl: BRAND_ASSETS.monochrome,
  },
  {
    name: "Logo compacta sem divisões",
    description: "Cabeçalho do site e aplicações horizontais compactas",
    url: BRAND_ASSETS.compact,
    previewUrl: BRAND_ASSETS.compact,
  },
  {
    name: "Símbolo sem texto",
    description: "Celular, selo e avatar em fundo claro",
    url: BRAND_ASSETS.symbol,
    previewUrl: BRAND_ASSETS.symbol,
  },
  {
    name: "Logo branca em fundo vermelho",
    description: "Capa, banner e rodapé vermelho",
    url: BRAND_ASSETS.redBackground,
    previewUrl: BRAND_ASSETS.redBackground,
  },
  {
    name: "Ícone A branco em fundo azul",
    description: "Favicon, aplicativo e avatar",
    url: BRAND_ASSETS.iconBlue,
    previewUrl: BRAND_ASSETS.iconBlue,
  },
  {
    name: "Ícone P branco em fundo vermelho",
    description: "Favicon alternativo, aplicativo e avatar",
    url: BRAND_ASSETS.iconPWhiteRed,
    previewUrl: BRAND_ASSETS.iconPWhiteRed,
  },
];
