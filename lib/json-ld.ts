/** JSON-LD seguro para <script>: escapa <, > e & para conteúdo dinâmico
 *  (título de artigo etc.) nunca fechar a tag nem injetar HTML. */
export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}
