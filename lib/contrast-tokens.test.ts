import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Fase 2B expandida: contraste automatizado dos tokens de tema (claro e
// escuro). Texto normal precisa de 4,5:1 (WCAG AA); anel de foco, 3:1.
// Borda decorativa fica fora: não carrega informação sozinha.
const css = readFileSync(resolve(process.cwd(), "app/globals.css"), "utf8");

function bloco(seletor: string) {
  const inicio = css.indexOf(seletor);
  return css.slice(inicio, css.indexOf("}", inicio));
}
function variaveis(texto: string) {
  const saida: Record<string, string> = {};
  for (const match of texto.matchAll(/--([\w-]+):\s*([^;]+);/g)) saida[match[1]] = match[2].trim();
  return saida;
}
function hslParaRgb(valor: string) {
  const [h, s, l] = valor.split(/\s+/).map((parte) => parseFloat(parte));
  const saturacao = s / 100;
  const luz = l / 100;
  const c = (1 - Math.abs(2 * luz - 1)) * saturacao;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = luz - c / 2;
  const rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return rgb.map((canal) => (canal + m) * 255);
}
function luminancia([r, g, b]: number[]) {
  const linear = (canal: number) => {
    const v = canal / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}
function contraste(a: string, b: string) {
  const [maior, menor] = [luminancia(hslParaRgb(a)), luminancia(hslParaRgb(b))].sort((x, y) => y - x);
  return (maior + 0.05) / (menor + 0.05);
}

const claro = variaveis(bloco(":root"));
const escuro = { ...claro, ...variaveis(bloco(".dark")) };

const paresTexto: Array<[string, string]> = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["muted-foreground", "background"],
  ["muted-foreground", "muted"],
  ["accent-foreground", "accent"],
  ["destructive-foreground", "destructive"],
];

describe("contraste dos tokens de tema (WCAG AA)", () => {
  for (const [tema, tokens] of [["claro", claro], ["escuro", escuro]] as const) {
    it(`tema ${tema}: pares de texto >= 4,5:1`, () => {
      for (const [frente, fundo] of paresTexto) {
        expect(contraste(tokens[frente], tokens[fundo]), `${tema}: ${frente} sobre ${fundo}`).toBeGreaterThanOrEqual(4.5);
      }
    });
    it(`tema ${tema}: anel de foco >= 3:1 sobre o fundo`, () => {
      expect(contraste(tokens.ring, tokens.background)).toBeGreaterThanOrEqual(3);
    });
  }
});
