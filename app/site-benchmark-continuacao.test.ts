import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("continuação do benchmark — experimental guiada e funil", () => {
  it("página própria da experimental oferece formulário guiado sem prometer horário", () => {
    const contato = read("./contato/page.tsx");
    const experimental = read("./aula-experimental/page.tsx");
    const form = read("../components/trial-request-form.tsx");

    expect(contato).toContain('href="/aula-experimental"');
    expect(contato).not.toContain("<TrialRequestForm");
    expect(experimental).toContain('id="agendar"');
    expect(experimental).toContain("<TrialRequestForm />");
    expect(experimental).toContain("Aula experimental gratuita");
    expect(form).toContain("Sempre online, cerca de 30 minutos");
    expect(form).toContain("Nenhum horário é reservado automaticamente");
    expect(form).toContain("Terças e sábados não entram nas opções dos cursos próprios");
    expect(form).toContain("buildWhatsAppUrl");
    expect(form).toContain('track("trial_request_whatsapp"');
  });

  it("visitante encontra CTA de experimental no cabeçalho e no menu móvel", () => {
    const navbar = read("../components/navbar.tsx");

    expect(navbar).toContain('href="/aula-experimental"');
    expect(navbar).not.toContain("/contato#experimental");
    expect(navbar).toContain("Experimental gratuita");
    expect(navbar).toContain("Aula experimental gratuita");
    expect(navbar).toContain('track("trial_cta_click", { placement: "header" })');
    expect(navbar).toContain('track("trial_cta_click", { placement: "mobile-menu" })');
  });

  it("formulário de contato mede envio sem registrar dados pessoais", () => {
    const form = read("../components/contact-form.tsx");

    expect(form).toContain('track("contact_form_submit"');
    expect(form).toContain('track("contact_whatsapp_click"');
    expect(form).not.toContain('track("contact_form_submit", { name');
    expect(form).not.toContain('track("contact_form_submit", { email');
    expect(form).not.toContain('track("contact_form_submit", { message');
  });
});
