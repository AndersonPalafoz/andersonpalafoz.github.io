import sanitizeHtml from "sanitize-html";
import { ASSESSMENT_HTML_CONFIG } from "./assessment-html";

/**
 * Sanitiza o HTML do enunciado de avaliação no SERVIDOR, antes de salvar.
 *
 * Não usar `isomorphic-dompurify` aqui: ele carrega `jsdom` no topo da rota
 * e, em produção (Next/Turbopack + Node 24), o jsdom quebra ao carregar
 * (`ERR_REQUIRE_ESM` em html-encoding-sniffer/@exodus/bytes). Como o import
 * era estático, até o GET de listagem de `/api/admin/activities` morria
 * antes de consultar o banco — a tela "Provas e atividades" não carregava.
 *
 * `sanitize-html` é JS puro (htmlparser2), sem DOM, e aplica a mesma lista
 * de permissões da renderização (`lib/assessment-html.ts`): formatação do
 * editor e imagens do upload passam; script, iframe, form, event handlers
 * e URIs perigosas são removidos. O cliente continua sanitizando de novo
 * com DOMPurify antes de renderizar (defesa em profundidade).
 */
const SAFE_STYLE_VALUE = /^(?!.*(?:url|expression|javascript|behavior|-moz-binding))[a-z0-9\s#%.,()/-]+$/i;

export function sanitizeAssessmentHtml(dirty: string): string {
  return sanitizeHtml(dirty, {
    allowedTags: [...(ASSESSMENT_HTML_CONFIG.ALLOWED_TAGS ?? [])],
    allowedAttributes: {
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "title", "style"],
      p: ["style"],
      div: ["style"],
      span: ["style"],
      h3: ["style"],
      h4: ["style"],
      li: ["style"],
      blockquote: ["style"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["http", "https"] },
    allowProtocolRelative: false,
    allowedStyles: {
      "*": {
        width: [SAFE_STYLE_VALUE],
        "max-width": [SAFE_STYLE_VALUE],
        height: [SAFE_STYLE_VALUE],
        "border-radius": [SAFE_STYLE_VALUE],
        margin: [SAFE_STYLE_VALUE],
        "text-align": [/^(left|right|center|justify)$/],
        "font-weight": [SAFE_STYLE_VALUE],
        "font-style": [/^(normal|italic|oblique)$/],
        "text-decoration": [SAFE_STYLE_VALUE],
        color: [SAFE_STYLE_VALUE],
        "background-color": [SAFE_STYLE_VALUE],
      },
    },
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs:
          attribs.target === "_blank"
            ? { ...attribs, rel: "noopener noreferrer" }
            : attribs,
      }),
    },
    disallowedTagsMode: "discard",
    enforceHtmlBoundary: true,
  });
}
