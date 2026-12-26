// Capa própria da marca, desenhada em CSS/SVG: sem foto externa,
// sem imagem genérica e sem dependência de licença de terceiros.
export function CourseCover({
  title,
  level,
  format,
  category,
}: {
  title: string;
  level: string;
  format: string;
  category?: string | null;
}) {
  return (
    <div
      role="img"
      aria-label={`Capa própria do curso ${title}, nível ${level}, formato ${format}`}
      className="relative flex h-36 w-full shrink-0 overflow-hidden rounded-lg bg-[#0B1F3A] text-white sm:h-40 sm:w-56"
    >
      <svg viewBox="0 0 224 160" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="224" height="160" fill="#0B1F3A" />
        <path d="M0 118 C48 92 76 132 118 108 C160 84 188 104 224 82 L224 160 L0 160 Z" fill="#12325E" />
        <path d="M0 136 C52 112 88 148 132 124 C172 102 198 120 224 104 L224 160 L0 160 Z" fill="#B5121B" />
        <circle cx="188" cy="34" r="25" fill="none" stroke="#FCA5A5" strokeWidth="3" opacity="0.75" />
        <path d="M28 116 C48 104 68 104 88 116 C108 104 128 104 148 116 L148 138 C128 126 108 126 88 138 C68 126 48 126 28 138 Z" fill="#FFFFFF" opacity="0.94" />
        <path d="M88 116 L88 138" stroke="#0B1F3A" strokeWidth="3" />
        <path d="M40 120 C54 113 68 113 80 120 M96 120 C110 113 124 113 136 120" stroke="#B5121B" strokeWidth="3" strokeLinecap="round" fill="none" />
      </svg>
      <div className="relative z-10 flex w-full flex-col justify-between p-4">
        <div className="flex items-start justify-between gap-3">
          <span className="rounded-md bg-white px-2.5 py-1 text-base font-black text-[#0B1F3A]">{level}</span>
          <span className="rounded-md bg-[#B5121B] px-2.5 py-1 text-base font-black text-white">AP</span>
        </div>
        <div>
          <p className="text-base font-black uppercase tracking-wide text-[#FCA5A5]">{format}</p>
          {category && <p className="mt-0.5 line-clamp-1 text-base font-bold text-white">{category}</p>}
        </div>
      </div>
    </div>
  );
}
