import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const shell = readFileSync(resolve(root, "app/dashboard/dashboard-shell.tsx"), "utf8");
const dashboardLayout = readFileSync(resolve(root, "app/dashboard/layout.tsx"), "utf8");
const professorLayout = readFileSync(resolve(root, "app/professor/layout.tsx"), "utf8");
const adminLayout = readFileSync(resolve(root, "app/admin/layout.tsx"), "utf8");
const siteFrame = readFileSync(resolve(root, "components/site-frame.tsx"), "utf8");
const adminPage = readFileSync(resolve(root, "app/admin/page.tsx"), "utf8");
const professorPage = readFileSync(resolve(root, "app/professor/page.tsx"), "utf8");
const profilePage = readFileSync(resolve(root, "app/dashboard/perfil/page.tsx"), "utf8");
const styles = readFileSync(resolve(root, "app/globals.css"), "utf8");

describe("navegação lateral unificada", () => {
  it("organiza menu lateral por aprendizagem, docência, administração e superadministração", () => {
    expect(shell).toContain('label: "Começar agora"');
    expect(shell).toContain('label: "Meus estudos"');
    expect(shell).toContain('label: "Conta"');
    expect(shell).toContain('label: "Conquistas"');
    expect(shell).toContain('label: "Docência — hoje"');
    expect(shell).toContain('label: "Administração — hoje"');
    expect(shell).toContain('label: "Superadministração"');
    expect(shell).toContain("visibleRole === \"superadmin\"");
    expect(shell).toContain("canAdminister");
  });

  it("reutiliza a mesma moldura lateral em dashboard, professor e admin", () => {
    expect(dashboardLayout).toContain("DashboardShell");
    expect(professorLayout).toContain("DashboardShell");
    expect(adminLayout).toContain("DashboardShell");
    expect(dashboardLayout).toContain("RolePreviewProvider");
  });

  it("mantém a visualização por papel apenas como controle de interface", () => {
    expect(shell).toContain("RolePreviewToolbar");
    expect(shell).toContain('actualRole === "superadmin"');
  });

  it("remove o cabeçalho público das áreas protegidas para ampliar a área útil do painel", () => {
    expect(siteFrame).toContain('pathname?.startsWith("/dashboard")');
    expect(siteFrame).toContain('pathname?.startsWith("/professor")');
    expect(siteFrame).toContain('pathname?.startsWith("/admin")');
    expect(siteFrame).toContain("min-h-[100dvh]");
  });

  it("usa cabeçalhos com ações agrupadas e uma quebra segura para telas estreitas", () => {
    expect(adminPage).toContain("Ações frequentes");
    expect(professorPage).toContain("Organize por área");
    expect(professorPage).toContain("Turmas externas");
    expect(adminPage).toContain("xl:grid-cols");
    expect(professorPage).toContain("sm:grid-cols-3 xl:grid-cols-1");
    expect(styles).toContain("@media (max-width: 420px)");
    expect(styles).toContain("grid-template-columns: minmax(0, 1fr)");
  });

  it("protege o hero administrativo contra palavras longas e encurta os rótulos da navegação mobile", () => {
    expect(adminPage).toContain("admin-dashboard-hero");
    expect(adminPage).toContain("[overflow-wrap:anywhere]");
    expect(adminPage).toContain("quickActionGroups");
    expect(adminPage).toContain("md:grid-cols-3");
    expect(shell).toContain('mobileLabel: "Admin"');
    expect(shell).toContain("item.mobileLabel || item.label");
    expect(styles).toContain(".admin-dashboard-hero h1");
  });

  it("prioriza os controles exclusivos de superadmin na navegação mobile sem expô-los a outros papéis", () => {
    expect(shell).not.toContain('mobileLabel: "CMS"');
    expect(shell).not.toContain('href: "/admin/cms"');
    expect(shell).toContain('mobileLabel: "Cupons"');
    expect(shell).toContain('mobileLabel: "Blog"');
    expect(shell).toContain('mobileLabel: "Auditoria"');
    expect(shell).toContain('pickNav(adminNavItems, ["/admin", "/admin/usuarios", "/admin/mensagens", "/admin/relatorios-academicos"])');
    expect(shell).toContain("Superadministração");
  });

  it("mantém as medalhas acessíveis por atalho do aluno, menu completo administrativo e perfil", () => {
    expect(shell).toContain('href: "/dashboard/perfil#medals-title", label: "Medalhas"');
    expect(shell).toContain('href: "/admin/medalhas", label: "Medalhas do sistema"');
    expect(shell).toContain("mobileOverflowItems");
    expect(shell).toContain('pickNav(studentNavItems, ["/dashboard", "/dashboard/cursos", "/dashboard/atividades", "/dashboard/calendario"])');
    expect(profilePage).toContain('href="#medals-title"');
    expect(profilePage).toContain("Ver minhas medalhas e emblemas");
  });

  it("mantém a moldura do painel na altura integral da janela no desktop", () => {
    expect(shell).toContain("md:h-[100dvh] md:overflow-hidden");
    expect(shell).toContain("h-[100dvh] w-[17.5rem]");
    expect(shell).toContain("max-w-[88vw]");
  });

  it("oferece retorno explícito à página inicial no cabeçalho mobile", () => {
    expect(shell).toContain('href="/"');
    expect(shell).toContain('aria-label="Voltar para a página inicial do site"');
    expect(shell).toContain('title="Página inicial do site"');
    expect(shell).toContain('>\n            Ver site\n          </Link>');
    expect(shell).toContain('className="dashboard-topbar flex items-center justify-between');
  });

  it("expõe o menu completo na barra inferior sem duplicar atalhos nem ampliar permissões", () => {
    expect(shell).toContain("const mobileOverflowItems = allNavItems.filter");
    expect(shell).toContain('aria-label="Abrir todas as funções disponíveis"');
    expect(shell).toContain('aria-label="Atalhos e menu principal mobile"');
    expect(shell).toContain("setSidebarOpen(true)");
    expect(shell).toContain('pickNav(teacherNavItems, ["/professor", "/professor/turmas-internas", "/professor/alunos", "/professor/tarefas"])');
  });

  it("oferece o menu principal público dentro do drawer mobile do dashboard", () => {
    expect(shell).toContain("const publicNavItems");
    expect(shell).toContain('aria-label="Menu principal do site"');
    // Integração 24/12: menu público recolhível (admin D3/D15), sem a frase de ajuda antiga.
    expect(shell).toContain('aria-expanded={Boolean(openSections["Menu principal do site"])}');
    expect(shell).toContain('href: "/sobre", label: "Sobre"');
    expect(shell).toContain('href: "/cursos", label: "Cursos"');
    expect(shell).toContain('href: "/materiais", label: "Materiais"');
    expect(shell).toContain('href: "/blog", label: "Blog"');
    expect(shell).toContain('href: "/contato", label: "Contato"');
  });
});
