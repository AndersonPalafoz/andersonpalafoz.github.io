import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read=(p:string)=>readFileSync(p,"utf8");
describe("site visual contract",()=>{
 it("uses Arial, bold italic headings and readable body",()=>{const css=read("app/globals.css");expect(css).toContain("font-family: Arial, Helvetica, sans-serif");expect(css).toContain("font-style: italic");expect(css).toContain("font-size: 18px");expect(css).not.toContain("Poppins");expect(read("app/layout.tsx")).not.toContain("Poppins")});
 it("keeps red identity, white footer and verse without invented brand",()=>{expect(read("app/globals.css")).toContain("#B5121B");const footer=read("components/footer.tsx");expect(footer).toContain("bg-white");expect(footer).toContain("Colossenses 3:23");expect(footer).not.toContain("AndersonEdu")});
 it("uses 12px radius (fase 2C opcao C) and hard offset shadow instead of glass lift",()=>{const css=read("app/globals.css");expect(css).toContain("--radius: 0.75rem");expect(css).toContain("6px 6px 0 rgba(181, 18, 27");expect(css).not.toContain("backdrop-filter: blur(18px)")});
 it("fase 2C opcao C: raio medio 12px na area interna, pill so selo/chip/avatar",()=>{const css=read("app/globals.css");expect(css).toContain(".dashboard-frame {");expect(css).toContain(".dashboard-frame .rounded-xl");expect(css).toContain(".dashboard-frame button:not");expect(css).toContain("border-radius: var(--radius)")});
 it("fase 2C expandida: raio 12 publico+interno, pill so funcao, sem transicao universal",()=>{const css=read("app/globals.css");const tw=read("tailwind.config.ts");expect(tw).toContain('xl: "var(--radius)"');expect(tw).toContain('"3xl": "var(--radius)"');expect(css).not.toContain("*, *::before, *::after {");expect(read("components/ui/tabs.tsx")).not.toContain("rounded-full");expect(read("components/navbar.tsx")).not.toContain("min-h-12 rounded-full");expect(css).toContain("backdrop-filter: none")});
});
