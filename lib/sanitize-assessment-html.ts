import DOMPurify from "isomorphic-dompurify";
import { ASSESSMENT_HTML_CONFIG } from "./assessment-html";

/**
 * Sanitiza o HTML do enunciado de avaliação no SERVIDOR, antes de salvar.
 * Usa `isomorphic-dompurify` (DOMPurify + jsdom no servidor) com a mesma
 * lista de permissões da renderização (`lib/assessment-html.ts`).
 *
 * Conteúdo legítimo (formatação do editor e imagens do upload) passa;
 * script, iframe, event handlers e URIs perigosas são removidos.
 */
export function sanitizeAssessmentHtml(dirty: string): string {
  return DOMPurify.sanitize(dirty, ASSESSMENT_HTML_CONFIG);
}
