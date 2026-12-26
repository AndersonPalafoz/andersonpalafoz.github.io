import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");
const privacidade = read("app/politica-privacidade/page.tsx");
const acessibilidade = read("app/acessibilidade/page.tsx");
const sobre = read("app/sobre/page.tsx");

describe("P1/P2 LGPD, menores, acessibilidade e autorais", () => {
  it("tabela de cookies: aviso 1 ano, sessão NextAuth, localStorage e analytics sem publicidade com DNT/GPC", () => {
    expect(privacidade).toContain("Cookies e armazenamento local usados neste site");
    expect(privacidade).toContain("site-cookie-consent");
    expect(privacidade).toContain("Até 1 ano");
    expect(privacidade).toContain("__Secure-next-auth.session-token");
    expect(privacidade).toContain("cookie essencial de sessão do NextAuth");
    expect(privacidade).toContain("localStorage");
    expect(privacidade).toContain("Vercel Web Analytics e Speed Insights (medição agregada, sem cookie de publicidade)");
    expect(privacidade).toContain("Do Not Track (DNT)");
    expect(privacidade).toContain("Global Privacy Control (GPC)");
    expect(privacidade).toContain("opt-out da medição");
  });

  it("Marco Civil: logs 6 meses sob sigilo, denúncia e remoção no fórum", () => {
    expect(privacidade).toContain("Marco Civil da Internet, Lei nº 12.965/2014");
    expect(privacidade).toContain("prazo legal de 6 meses (art. 15)");
    expect(privacidade).toContain("só são fornecidos por ordem judicial");
    expect(privacidade).toContain('assunto \\"Denúncia\\"');
    expect(privacidade).toContain("removemos o que violar a lei");
  });

  it("CSV com guarda/descarte e certificado público mínimo com limite de tentativas", () => {
    expect(privacidade).toContain("descartada com exclusão do arquivo");
    expect(privacidade).toContain("em até 30 dias após o uso");
    expect(privacidade).toContain("verificação pública de certificado");
    expect(privacidade).toContain("Não aparecem e-mail, telefone, CPF, notas, frequência");
    expect(privacidade).toContain("limite de tentativas por endereço IP");
  });

  it("videochamada, dicionário só com a palavra e Resend somente quando ativo", () => {
    expect(privacidade).toContain("videochamada de aula online pelo WhatsApp ou pelo Google Meet");
    expect(privacidade).toContain("OpenDictionary, ao DictionaryAPI ou ao Datamuse");
    expect(privacidade).toContain("reserva quando o Datamuse não responde, ao ConceptNet");
    expect(privacidade).toContain("o conteúdo enviado é somente a palavra consultada");
    expect(privacidade).toContain("somente quando o envio automático estiver ativo");
    expect(privacidade).toContain("nenhum dado é enviado ao Resend");
  });

  it("transferência sem região inventada e incidente com plano, prazo ANPD e registro", () => {
    expect(privacidade).toContain("Não indicamos país ou região que não esteja confirmado");
    expect(privacidade).toContain("art. 33 da LGPD");
    expect(privacidade).toContain("Plano de incidentes");
    expect(privacidade).toContain("em até 3 dias úteis contados da ciência do incidente");
    expect(privacidade).toContain("registramos internamente");
    expect(privacidade).not.toMatch(/servidores (nos|na|em) (Estados Unidos|Europa|Irlanda)/);
  });

  it("revisão de decisão automatizada e marketing só com opt-in, opt-out e sem menor", () => {
    expect(privacidade).toContain("art. 20 da LGPD");
    expect(privacidade).toContain("Revisão de decisão automatizada");
    expect(privacidade).toContain("somente com o seu opt-in separado");
    expect(privacidade).toContain("Você pode sair a qualquer momento (opt-out)");
    expect(privacidade).toContain("Não enviamos marketing direcionado a criança ou adolescente");
  });

  it("idoso hipervulnerável, exportação exata com reautenticação", () => {
    expect(privacidade).toContain("Pessoa idosa tem atenção reforçada");
    expect(privacidade).toContain("hipervulnerável");
    expect(privacidade).toContain("arquivo JSON com exatamente estes dados");
    expect(privacidade).toContain("exportar exige reautenticação recente");
    expect(privacidade).toContain("sessão aberta sozinha não baixa o arquivo");
  });

  it("criança até 12 x adolescente, anti-bullying com denúncia e sem perfilamento", () => {
    expect(privacidade).toContain("Criança (até 12 anos incompletos) e adolescente (de 12 a 18 anos incompletos)");
    expect(privacidade).toContain("Proteção contra bullying e assédio");
    expect(privacidade).toContain("sem retaliação contra quem denunciou");
    expect(privacidade).toContain("sem publicidade direcionada, sem perfilamento");
  });

  it("acessibilidade reforça texto no rodapé, menu rotulado, canal humano e autorais do formato acessível", () => {
    expect(acessibilidade).toContain("Você não precisa procurar um símbolo");
    expect(acessibilidade).toContain('link com o texto \\"Acessibilidade\\" fica no rodapé');
    expect(acessibilidade).toContain("Opções de tema e acessibilidade");
    expect(acessibilidade).toContain("canal de atendimento é humano");
    expect(acessibilidade).toContain("Pessoa idosa e quem tem dificuldade com tecnologia");
    expect(acessibilidade).toContain("a adaptação não transfere direitos autorais");
  });

  it("sobre declara curso próprio independente, sem endosso UFBA/SIMAL/MegaWorks, e direitos autorais", () => {
    expect(sobre).toContain("Curso próprio, sem endosso de instituições");
    expect(sobre).toContain("não significa endosso, parceria, patrocínio, certificação ou responsabilidade dessas instituições");
    expect(sobre).toContain("UFBA, no SIMAL e na MegaWorks");
    expect(sobre).toContain("não podem ser copiados, redistribuídos ou comercializados sem a minha autorização");
    expect(sobre).not.toContain("AndersonEdu");
  });
});
