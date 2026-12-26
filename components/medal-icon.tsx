import { useId } from "react";
import {
  AudioLines, Award, BookOpen, Brain, CalendarCheck2, Compass, Crown, Ear,
  Feather, Flag, Flame, GraduationCap, Handshake, Languages, Map, MessagesSquare,
  Mic, Mountain, Music, PenLine, RefreshCcw, Rocket, Sparkles, Star, Target,
  BadgeCheck, BookMarked, CalendarDays, Footprints, Gem, Library, Lightbulb,
  MessagesSquare as Chat, NotebookPen, Route, Sprout, Sunrise, TrendingUp,
  Trophy, Zap, type LucideIcon,
} from "lucide-react";

/**
 * Ícone de medalha desenhado (SVG), no lugar do emoji solto.
 *
 * Anatomia: fita em V nas cores da marca (azul-marinho #0B1F3A e vermelho
 * #B5121B), medalhão metálico por nível (bronze/prata/ouro) com borda
 * serrilhada de moeda, disco interno azul-marinho e símbolo da conquista em
 * branco — contraste garantido nos temas claro e escuro. Bloqueada ganha
 * versão dessaturada, sem depender só de cor para comunicar o estado (o
 * selo "Bloqueada" com cadeado continua ao lado, no cartão).
 */

const GLYPH_BY_CODE: Record<string, LucideIcon> = {
  "primeiro-passo": Rocket,
  "trilha-iniciada": Compass,
  "metade-do-caminho": Mountain,
  "quatro-habilidades": Target,
  "voz-em-pratica": Mic,
  "voz-confiante": AudioLines,
  "escuta-em-pratica": Ear,
  "primeira-escrita": PenLine,
  "escrita-em-destaque": Feather,
  "revisao-que-fortalece": RefreshCcw,
  "leitor-em-pratica": BookOpen,
  "explorador-do-vocabulario": Languages,
  "mestre-da-gramatica": Brain,
  "constancia-na-trilha": Flame,
  "constancia-de-um-mes": CalendarCheck2,
  "curso-concluido": Flag,
  "conquista-certificada": Award,
  "voz-fluente": MessagesSquare,
  "escuta-atenta": Music,
  "mente-afiada": Zap,
  "participacao-destacada": Star,
  "colaborador-da-turma": Handshake,
  "dez-aulas": Footprints,
  "vinte-e-cinco-aulas": Route,
  "quase-la": TrendingUp,
  "leitor-assiduo": BookMarked,
  "tesouro-de-palavras": Library,
  "escritor-em-ritmo": NotebookPen,
  "tres-dias-seguidos": Sunrise,
  "duas-semanas-de-ritmo": CalendarDays,
  "sessenta-dias-de-constancia": Trophy,
  "precisao-maxima": Gem,
  "coragem-para-falar": Chat,
  "ideia-brilhante": Lightbulb,
  "presenca-exemplar": BadgeCheck,
  "superacao": Sprout,
};

const GLYPH_BY_CATEGORY: Record<string, LucideIcon> = {
  achievement: Map,
  academic: GraduationCap,
  streak: Flame,
  mastery: Crown,
  manual: Sparkles,
};

type TierPalette = { light: string; mid: string; dark: string; edge: string };

const TIER_PALETTES: Record<string, TierPalette> = {
  bronze: { light: "#F0C08A", mid: "#C47B3A", dark: "#8A4E1D", edge: "#6E3C14" },
  prata: { light: "#F4F7FA", mid: "#B9C4D1", dark: "#7C8A9C", edge: "#5B6879" },
  ouro: { light: "#FFE9A8", mid: "#E9B93C", dark: "#B07F14", edge: "#8A6108" },
};

export interface MedalIconProps {
  code?: string | null;
  category?: string | null;
  tier?: string | null;
  /** Emoji legado de medalha personalizada: vira o símbolo dentro do medalhão. */
  fallbackGlyph?: string | null;
  unlocked?: boolean;
  /** Largura em px (altura proporcional, ~1.12x). */
  size?: number;
  className?: string;
  title?: string;
}

export function MedalIcon({
  code,
  category,
  tier,
  fallbackGlyph,
  unlocked = true,
  size = 64,
  className,
  title,
}: MedalIconProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const palette = TIER_PALETTES[tier ?? ""] ?? TIER_PALETTES.ouro;
  const Glyph = (code && GLYPH_BY_CODE[code]) || (category && GLYPH_BY_CATEGORY[category]) || Trophy;
  const showEmoji = !(code && GLYPH_BY_CODE[code]) && Boolean(fallbackGlyph?.trim());
  const height = Math.round(size * 1.12);

  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 64 72"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={className}
      style={unlocked ? undefined : { filter: "grayscale(0.85)", opacity: 0.55 }}
    >
      <defs>
        <linearGradient id={`medal-metal-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.light} />
          <stop offset="45%" stopColor={palette.mid} />
          <stop offset="100%" stopColor={palette.dark} />
        </linearGradient>
        <linearGradient id={`medal-disc-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#12325E" />
          <stop offset="100%" stopColor="#0B1F3A" />
        </linearGradient>
      </defs>

      {/* Fita em V: marinho à esquerda, vermelho à direita, fio claro no meio */}
      <path d="M14 2 L32 26 L24 30 L8 8 Z" fill="#0B1F3A" />
      <path d="M50 2 L32 26 L40 30 L56 8 Z" fill="#B5121B" />
      <path d="M14 2 L32 26 L29.5 27.4 L11.5 4.5 Z" fill="#FFFFFF" opacity="0.28" />
      <path d="M50 2 L32 26 L34.5 27.4 L52.5 4.5 Z" fill="#FFFFFF" opacity="0.22" />

      {/* Medalhão metálico com borda serrilhada de moeda */}
      <circle cx="32" cy="46" r="23" fill={`url(#medal-metal-${uid})`} stroke={palette.edge} strokeWidth="1.6" />
      <circle cx="32" cy="46" r="20.5" fill="none" stroke={palette.edge} strokeWidth="2.4" strokeDasharray="2.2 2.6" opacity="0.55" />
      <circle cx="32" cy="46" r="16.5" fill={`url(#medal-disc-${uid})`} stroke={palette.light} strokeWidth="1.2" />

      {/* Brilho superior do metal */}
      <ellipse cx="24" cy="33" rx="9" ry="4.5" fill="#FFFFFF" opacity="0.35" transform="rotate(-24 24 33)" />

      {/* Louros discretos nas laterais do disco */}
      <path d="M17.5 56 Q15 46 18.5 37" fill="none" stroke={palette.light} strokeWidth="1.6" strokeLinecap="round" strokeDasharray="0.1 3.4" />
      <path d="M46.5 56 Q49 46 45.5 37" fill="none" stroke={palette.light} strokeWidth="1.6" strokeLinecap="round" strokeDasharray="0.1 3.4" />

      {showEmoji ? (
        <text x="32" y="52.5" textAnchor="middle" fontSize="16" aria-hidden="true">
          {fallbackGlyph}
        </text>
      ) : (
        <g transform="translate(21 35)" color="#FFFFFF">
          <Glyph size={22} strokeWidth={2.1} aria-hidden="true" />
        </g>
      )}

      {/* Estrela de destaque no topo do medalhão (só ouro desbloqueado) */}
      {unlocked && tier === "ouro" && (
        <path
          d="M32 21.5 l1.7 3.6 3.9.5 -2.9 2.7 .8 3.9 -3.5-1.9 -3.5 1.9 .8-3.9 -2.9-2.7 3.9-.5 Z"
          fill={palette.light}
          stroke={palette.edge}
          strokeWidth="0.7"
        />
      )}
    </svg>
  );
}
