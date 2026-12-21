// Capas dos 4 guias gratuitos que faltavam na vitrine, no mesmo formato
// 3:1 das capas JPEG existentes. SVG tipográfico determinístico (data URI
// UTF-8): fundo claro, vermelho #B5121B e azul vivo da identidade do site,
// só com título e nível já publicados na vitrine — nenhum texto novo.
const VERMELHO = "#B5121B";
const AZUL = "#1E6FDB";
const FUNDO = "#FFF8F3";
const TINTA = "#1A1A2E";

function capaSvg(linhasTitulo: string[], nivel: string, motivo: string): string {
  const titulo = linhasTitulo
    .map(
      (linha, i) =>
        `<text x="56" y="${118 + i * 62}" font-family="Arial, sans-serif" font-size="54" font-weight="bold" font-style="italic" fill="${TINTA}">${linha}</text>`,
    )
    .join("");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="300" viewBox="0 0 900 300">` +
    `<rect width="900" height="300" fill="${FUNDO}"/>` +
    `<rect width="18" height="300" fill="${VERMELHO}"/>` +
    `<circle cx="838" cy="-30" r="130" fill="${AZUL}" opacity="0.14"/>` +
    `<circle cx="872" cy="322" r="110" fill="${VERMELHO}" opacity="0.12"/>` +
    motivo +
    titulo +
    `<rect x="56" y="232" width="118" height="40" rx="20" fill="${VERMELHO}"/>` +
    `<text x="115" y="259" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" font-weight="bold" fill="#FFFFFF">${nivel}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// TH gigante em balão de fala, com a língua entre os dentes indicada pela
// faixa vermelha — o gesto do som, sem palavra nova.
export const capaGuiaPronunciaTh = capaSvg(
  ["Guia de Pronúncia", "do TH"],
  "A1–B2",
  `<g><rect x="612" y="52" width="232" height="150" rx="36" fill="#FFFFFF" stroke="${AZUL}" stroke-width="7"/>` +
    `<path d="M660 202 L640 252 L712 202 Z" fill="#FFFFFF" stroke="${AZUL}" stroke-width="7" stroke-linejoin="round"/>` +
    `<text x="728" y="158" text-anchor="middle" font-family="Arial, sans-serif" font-size="92" font-weight="bold" font-style="italic" fill="${VERMELHO}">TH</text>` +
    `<rect x="664" y="172" width="128" height="12" rx="6" fill="${AZUL}"/></g>`,
);

// Linha do tempo voltando: seta curva para trás sobre três marcos.
export const capaGuiaTemposVerbaisPassado = capaSvg(
  ["Tempos Verbais:", "Passado"],
  "A2–B1",
  `<g fill="none" stroke-linecap="round">` +
    `<path d="M846 96 A118 118 0 1 0 846 204" stroke="${AZUL}" stroke-width="13"/>` +
    `<path d="M846 58 L846 112 L800 84 Z" fill="${VERMELHO}" stroke="none"/>` +
    `<line x1="728" y1="150" x2="728" y2="92" stroke="${TINTA}" stroke-width="11"/>` +
    `<line x1="728" y1="150" x2="782" y2="178" stroke="${VERMELHO}" stroke-width="11"/>` +
    `<circle cx="728" cy="150" r="13" fill="${TINTA}" stroke="none"/></g>`,
);

// Balança de pesos: os modais pesando obrigação, permissão e possibilidade.
export const capaGuiaVerbosModais = capaSvg(
  ["Verbos", "Modais"],
  "B1–B2",
  `<g stroke-linecap="round">` +
    `<line x1="728" y1="52" x2="728" y2="222" stroke="${TINTA}" stroke-width="11"/>` +
    `<line x1="618" y1="78" x2="838" y2="78" stroke="${AZUL}" stroke-width="11"/>` +
    `<circle cx="728" cy="52" r="14" fill="${VERMELHO}"/>` +
    `<path d="M618 78 L576 150 M618 78 L660 150" stroke="${TINTA}" stroke-width="6"/>` +
    `<path d="M562 150 A56 30 0 0 0 674 150 Z" fill="${VERMELHO}"/>` +
    `<path d="M838 78 L796 150 M838 78 L880 150" stroke="${TINTA}" stroke-width="6"/>` +
    `<path d="M782 150 A56 30 0 0 0 894 150 Z" fill="${AZUL}"/>` +
    `<line x1="668" y1="238" x2="788" y2="238" stroke="${TINTA}" stroke-width="13"/></g>`,
);

// Árvore sintática: nós ligados descendo do tronco, sem rótulos inventados.
export const capaGuiaSintaxeAvancada = capaSvg(
  ["Sintaxe Avançada", "e Subjuntivo"],
  "C1–C2",
  `<g stroke="${AZUL}" stroke-width="7" stroke-linecap="round">` +
    `<line x1="728" y1="66" x2="640" y2="138"/><line x1="728" y1="66" x2="728" y2="138"/><line x1="728" y1="66" x2="816" y2="138"/>` +
    `<line x1="640" y1="138" x2="600" y2="212"/><line x1="640" y1="138" x2="682" y2="212"/>` +
    `<line x1="816" y1="138" x2="776" y2="212"/><line x1="816" y1="138" x2="858" y2="212"/></g>` +
    `<g><circle cx="728" cy="58" r="24" fill="${VERMELHO}"/>` +
    `<circle cx="640" cy="140" r="19" fill="${AZUL}"/><circle cx="728" cy="140" r="19" fill="${AZUL}"/><circle cx="816" cy="140" r="19" fill="${AZUL}"/>` +
    `<circle cx="600" cy="220" r="15" fill="${TINTA}"/><circle cx="682" cy="220" r="15" fill="${TINTA}"/>` +
    `<circle cx="728" cy="220" r="15" fill="${VERMELHO}"/>` +
    `<circle cx="776" cy="220" r="15" fill="${TINTA}"/><circle cx="858" cy="220" r="15" fill="${TINTA}"/></g>`,
);
