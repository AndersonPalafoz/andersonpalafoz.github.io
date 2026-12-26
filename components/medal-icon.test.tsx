import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MedalIcon } from "@/components/medal-icon";
import { PILOT_MEDALS } from "@/lib/medal-pilot-catalog";

describe("MedalIcon", () => {
  it("desenha medalha SVG com fita da marca para todo o catálogo", () => {
    for (const medal of PILOT_MEDALS) {
      const html = renderToStaticMarkup(
        <MedalIcon code={medal.code} category={medal.category} tier={medal.tier} fallbackGlyph={medal.icon} title={medal.title} />,
      );
      expect(html).toContain("<svg");
      expect(html).toContain("#0B1F3A"); // fita azul-marinho
      expect(html).toContain("#B5121B"); // fita vermelha
      expect(html).toContain(`aria-label="${medal.title}"`);
      expect(html).not.toContain(medal.icon); // símbolo desenhado, não emoji
    }
  });

  it("diferencia bronze, prata e ouro pela paleta metálica", () => {
    const bronze = renderToStaticMarkup(<MedalIcon code="primeiro-passo" tier="bronze" />);
    const prata = renderToStaticMarkup(<MedalIcon code="metade-do-caminho" tier="prata" />);
    const ouro = renderToStaticMarkup(<MedalIcon code="curso-concluido" tier="ouro" />);
    expect(bronze).toContain("#C47B3A");
    expect(prata).toContain("#B9C4D1");
    expect(ouro).toContain("#E9B93C");
  });

  it("bloqueada é dessaturada e medalha personalizada mantém o símbolo escolhido", () => {
    const locked = renderToStaticMarkup(<MedalIcon code="primeiro-passo" tier="bronze" unlocked={false} />);
    expect(locked).toContain("grayscale");
    const custom = renderToStaticMarkup(<MedalIcon code="minha-medalha" category="manual" fallbackGlyph="🌟" />);
    expect(custom).toContain("🌟");
    expect(custom).toContain("<svg");
  });
});
