// Capa própria da marca, desenhada em CSS/SVG: sem foto externa,
// sem imagem genérica e sem dependência de licença de terceiros.
// Desenho limpo (26/12/2026): nível + formato uma vez só, título legível
// na área marinho e livro aberto pequeno na faixa vermelha — nada de
// círculo vazio nem texto sobre o livro.
export function CourseCover({
  title,
  level,
  format,
}: {
  title: string;
  level: string;
  format: string;
  category?: string | null;
}) {
  const levelName = level === "A1" ? "Básico 1" : level === "A2" ? "Básico 2" : level === "B1" ? "Intermediário" : level === "B2" ? "Intermediário Superior" : level.startsWith("C") ? "Avançado" : level;
  return (
    <div
      role="img"
      aria-label={`Capa própria do curso ${title}, nível ${level}, formato ${format}`}
      className="relative flex h-40 w-full shrink-0 overflow-hidden rounded-lg bg-[#0B1F3A] text-white sm:h-44 sm:w-60"
    >
      <svg viewBox="0 0 240 176" className="absolute inset-0 h-full w-full" aria-hidden="true" preserveAspectRatio="none">
        <rect width="240" height="176" fill="#0B1F3A" />
        <path d="M0 132 C54 112 92 142 138 122 C178 105 208 118 240 102 L240 176 L0 176 Z" fill="#12325E" />
        <path d="M0 150 C58 130 96 156 142 138 C184 122 212 132 240 120 L240 176 L0 176 Z" fill="#B5121B" />
        {/* Livro aberto pequeno, só na faixa inferior, sem texto por cima. */}
        <g transform="translate(176 132)">
          <path d="M0 10 C10 3 20 3 30 10 C40 3 50 3 60 10 L60 30 C50 23 40 23 30 30 C20 23 10 23 0 30 Z" fill="#FFFFFF" />
          <path d="M30 10 L30 30" stroke="#0B1F3A" strokeWidth="2.5" />
          <path d="M7 13 C14 9 20 9 25 13 M35 13 C42 9 48 9 53 13" stroke="#B5121B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </g>
      </svg>
      <div className="relative z-10 flex w-full flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <span className="rounded-md bg-white px-2.5 py-1 leading-none text-[#0B1F3A]"><span className="block text-base font-black">{levelName}</span><span className="mt-0.5 block text-base font-bold text-[#595959]">CEFR {level}</span></span>
          <span className="rounded-md bg-[#B5121B] px-2.5 py-1 text-base font-black leading-none text-white">AP</span>
        </div>
        <p className="mt-3 line-clamp-2 max-w-[15rem] text-lg font-black italic leading-tight text-white">{title}</p>
        <p className="mt-auto pr-16 text-base font-black uppercase leading-tight tracking-wide text-white">{format}</p>
      </div>
    </div>
  );
}
