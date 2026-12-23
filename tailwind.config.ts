import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontSize: {
        xs: ["1rem", "1.5rem"],
        sm: ["1rem", "1.5rem"],
      },
      fontFamily: {
        sans: ["Arial", "Helvetica", "sans-serif"],
        display: ["Arial", "Helvetica", "sans-serif"],
      },
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: "hsl(var(--card))",
        "card-foreground": "hsl(var(--card-foreground))",
        popover: "hsl(var(--popover))",
        "popover-foreground": "hsl(var(--popover-foreground))",
        muted: "hsl(var(--muted))",
        "muted-foreground": "hsl(var(--muted-foreground))",
        secondary: "hsl(var(--secondary))",
        "secondary-foreground": "hsl(var(--secondary-foreground))",
        accent: "hsl(var(--accent))",
        "accent-foreground": "hsl(var(--accent-foreground))",
        destructive: "hsl(var(--destructive))",
        "destructive-foreground": "hsl(var(--destructive-foreground))",
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        primary: "hsl(var(--primary))",
        "primary-foreground": "hsl(var(--primary-foreground))",
        /* Vermelho da marca, em tons: #B5121B como vermelho principal
           (fixo, aprovado), #A81E1E para títulos/hover e tons claros
           suaves para fundos e selos. Vermelho é a cor de ação; o
           azul-marinho abaixo é a cor de estrutura. Ver
           docs/marca-anderson-palafoz.md. */
        brand: {
          50: "#FDECEC",
          100: "#FBE3E3",
          200: "#F6C9C9",
          300: "#EF9E9E",
          400: "#E45A5A",
          500: "#B5121B",
          600: "#9C0F17",
          700: "#A81E1E",
          800: "#7F1D1D",
          900: "#5F1515",
          950: "#3D0E0E",
        },
        /* Azul-marinho da marca (logo aprovada em 22/12/2026): estrutura,
           sidebar interna e fundo escuro. Token para não espalhar hex
           solto (#0B1F3A) pelo código; #12325E é o apoio/info escuro. */
        navy: {
          800: "#12325E",
          900: "#0B1F3A",
        },
        /* Azul de informação (#2563EB), para uso SOMENTE onde o
           significado é "info" — nunca como cor de destaque ou fundo. */
        info: {
          50: "#EFF6FF",
          100: "#DBEAFE",
          200: "#BFDBFE",
          300: "#93C5FD",
          400: "#60A5FA",
          500: "#2563EB",
          600: "#1D4ED8",
          700: "#1E40AF",
          800: "#1E3A8A",
          900: "#172554",
          950: "#0F1E4A",
        },
        /* Verde de sucesso da identidade (sálvia contido), no lugar do
           emerald genérico. */
        success: {
          50: "#EFF6F1",
          100: "#DDECE1",
          200: "#BFD9C7",
          300: "#9CC3A8",
          400: "#6FA382",
          500: "#4A7A5B",
          600: "#3E6850",
          700: "#33543F",
          800: "#2A4434",
          900: "#223729",
          950: "#121F16",
        },
        /* Âmbar de aviso da identidade (dourado quente), no lugar do amber
           genérico em alertas. O dourado continua só nas estrelas/chamas. */
        warn: {
          50: "#FDF6E7",
          100: "#FAEBCB",
          200: "#F5D795",
          300: "#EDBE5C",
          400: "#E3A82F",
          500: "#D97706",
          600: "#B45309",
          700: "#92400E",
          800: "#78350F",
          900: "#451A03",
          950: "#2A1203",
        },
      },
      borderRadius: {
        /* Fase 2C expandida: raio único de 12px (opção C) em card,
           painel, botão e campo, público e interno. xl/2xl/3xl
           legados apontam para o mesmo token; md/sm seguem derivados
           para elemento interno pequeno. Pill só por função. */
        xl: "var(--radius)",
        "2xl": "var(--radius)",
        "3xl": "var(--radius)",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [typography],
};

export default config;
