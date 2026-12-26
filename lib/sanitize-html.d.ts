declare module "sanitize-html" {
  interface SanitizeHtmlOptions {
    allowedTags?: string[];
    allowedAttributes?: Record<string, string[]>;
    allowedSchemes?: string[];
    allowedSchemesByTag?: Record<string, string[]>;
    allowProtocolRelative?: boolean;
    allowedStyles?: Record<string, Record<string, RegExp[]>>;
    transformTags?: Record<
      string,
      (
        tagName: string,
        attribs: Record<string, string>,
      ) => { tagName: string; attribs: Record<string, string> }
    >;
    disallowedTagsMode?: "discard" | "escape" | "recursiveEscape";
    enforceHtmlBoundary?: boolean;
  }

  function sanitizeHtml(dirty: string, options?: SanitizeHtmlOptions): string;
  export default sanitizeHtml;
}
