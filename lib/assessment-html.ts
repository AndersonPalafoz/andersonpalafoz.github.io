import type { Config } from "dompurify";

/**
 * Lista de permissões do HTML do enunciado de avaliação (Item 12).
 *
 * O editor de questões (`app/admin/avaliacoes/page.tsx`) produz HTML via
 * `document.execCommand` (negrito, itálico, sublinhado, riscado, lista,
 * título h3) e insere imagens com `buildAssessmentImageHtml`
 * (`lib/assessment-image.ts`). Só isso — e o que um colar no editor
 * trouxer de equivalente — pode sobreviver. Todo o resto (script,
 * iframe, form, event handlers, `javascript:`, estilos perigosos) é
 * removido pelo DOMPurify.
 *
 * A MESMA configuração é usada nos dois lados (defesa em profundidade):
 * - servidor: `lib/sanitize-assessment-html.ts` (sanitize-html, sem jsdom),
 *   antes de salvar em `app/api/admin/activities/route.ts`;
 * - cliente: `dompurify` direto em `app/admin/avaliacoes/page.tsx`,
 *   antes de renderizar com `dangerouslySetInnerHTML`.
 */
export const ASSESSMENT_HTML_CONFIG: Config = {
  ALLOWED_TAGS: [
    "p",
    "div",
    "span",
    "br",
    "b",
    "strong",
    "i",
    "em",
    "u",
    "s",
    "strike",
    "h3",
    "h4",
    "ul",
    "ol",
    "li",
    "a",
    "img",
    "blockquote",
    "sub",
    "sup",
    "code",
    "pre",
  ],
  ALLOWED_ATTR: ["href", "src", "alt", "title", "target", "rel", "style"],
  FORBID_TAGS: [
    "form",
    "input",
    "button",
    "select",
    "textarea",
    "script",
    "style",
    "iframe",
    "object",
    "embed",
    "link",
    "meta",
    "base",
    "title",
    "video",
    "audio",
    "source",
  ],
  FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "onfocus", "onblur"],
  // URIs: usa o padrão do DOMPurify, que já bloqueia `javascript:`,
  // `data:text/html` e afins, e permite http(s), mailto e URLs relativas
  // (as imagens do upload são URLs públicas https do Supabase).
};
