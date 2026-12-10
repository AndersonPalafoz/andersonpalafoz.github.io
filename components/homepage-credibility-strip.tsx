const credibilityPoints = [
  {
    title: "Licenciado em Letras — UFBA",
    description: "Formação docente voltada ao ensino da língua inglesa.",
  },
  {
    title: "Professor na rede pública em Salvador",
    description: "Sala de aula em Salvador, além do PROFICI, do SIMAL e da MegaWorks.",
  },
  {
    title: "Aulas do A1 ao B2; materiais até C1 e C2",
    description: "Percurso por nível, com materiais de apoio até C1 e C2.",
  },
];

export function HomepageCredibilityStrip() {
  return (
    <section
      aria-labelledby="homepage-credibility-title"
      className="border-y border-border bg-white dark:border-border dark:bg-background"
    >
      <div className="mx-auto max-w-7xl px-5 py-6 sm:px-8 lg:px-12">
        <h2 id="homepage-credibility-title" className="sr-only">
          Formação e percurso de aprendizagem
        </h2>
        <ul className="grid gap-4 sm:grid-cols-3 sm:gap-0">
          {credibilityPoints.map(({ title, description }, index) => (
            <li
              key={title}
              className={`border-l-2 border-primary py-2 pl-4 sm:px-5 ${index === 0 ? "sm:pl-0" : ""} ${index === credibilityPoints.length - 1 ? "sm:pr-0" : ""}`}
            >
              <h3 className="text-sm font-black text-foreground dark:text-foreground">
                {title}
              </h3>
              <p className="mt-1 text-sm leading-6 text-muted-foreground dark:text-muted-foreground">
                {description}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
