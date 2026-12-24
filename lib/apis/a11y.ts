/**
 * axe (MPL-2.0) é ferramenta de TESTE, não código de produção:
 * entra como devDependency (@axe-core/playwright) só com aprovação de
 * instalação, rodando nas rotas públicas em CI. Enquanto isso, esta
 * checagem estática guarda o piso do A14 nos componentes novos:
 * fonte funcional >= 16px e alvo de toque >= 44px.
 */
export const A11Y_FLOOR = { minFontPx: 16, minTouchPx: 44 } as const;

export const AXE_ROUTES = [
  "/", "/cursos", "/planos", "/materiais", "/blog", "/contato",
  "/salvador", "/niveis",
] as const;

export type A11yViolation = { rule: string; detail: string };

/** Varre CSS/TSX em busca de font-size/min-height abaixo do piso. */
export function auditCssFloor(source: string): A11yViolation[] {
  const violations: A11yViolation[] = [];
  for (const match of source.matchAll(/font-?size\s*[:=]\s*"?(\d+(?:\.\d+)?)px/gi)) {
    if (Number(match[1]) < A11Y_FLOOR.minFontPx) {
      violations.push({ rule: "fonte-minima-16", detail: match[0] });
    }
  }
  for (const match of source.matchAll(/min-?height\s*[:=]\s*"?(\d+(?:\.\d+)?)px/gi)) {
    if (Number(match[1]) < A11Y_FLOOR.minTouchPx) {
      violations.push({ rule: "toque-minimo-44", detail: match[0] });
    }
  }
  return violations;
}
