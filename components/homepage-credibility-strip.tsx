const credentials = [
  ["Licenciado em Letras — UFBA", "Formação em Letras com Inglês"],
  ["SIMAL e MegaWorks", "Aulas em Salvador, do básico ao intermediário"],
  ["Aulas do básico ao intermediário", "Materiais autorais que podem avançar até C1 e C2"],
];

export function HomepageCredibilityStrip() {
  return (
    <div className="border-t border-border">
      <h2 id="homepage-credibility-title" className="sr-only">
        Formação e percurso de aprendizagem
      </h2>
      <ul
        aria-labelledby="homepage-credibility-title"
        className="mx-auto grid max-w-7xl gap-4 px-5 py-6 sm:grid-cols-3 sm:px-8 lg:px-12"
      >
        {credentials.map(([title, detail]) => (
          <li key={title} className="border-l-2 border-primary pl-4">
            <strong className="block text-base font-black leading-6 text-[#0B1F3A] dark:text-[#F3F4F6]">{title}</strong>
            <span className="mt-1 block text-base leading-6 text-[#595959] dark:text-[#C4C4C4]">{detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
