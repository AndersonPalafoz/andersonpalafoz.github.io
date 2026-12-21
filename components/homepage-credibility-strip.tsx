export function HomepageCredibilityStrip() {
  return (
    <div className="border-t border-border">
      <h2 id="homepage-credibility-title" className="sr-only">
        Formação e percurso de aprendizagem
      </h2>
      <p
        aria-labelledby="homepage-credibility-title"
        className="mx-auto max-w-7xl px-5 py-4 text-base leading-7 text-muted-foreground sm:px-8 lg:px-12"
      >
        <strong className="font-black text-foreground">Licenciado em Letras — UFBA</strong>
        <span aria-hidden="true"> · </span>
        Professor de inglês em Salvador (SIMAL e MegaWorks)
        <span aria-hidden="true"> · </span>
        Aulas do A1 ao B2; materiais até C1 e C2
      </p>
    </div>
  );
}
