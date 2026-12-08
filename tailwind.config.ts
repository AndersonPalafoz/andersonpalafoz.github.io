import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-poppins)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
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
        story: {
          cream: "#FAF6EE",
          paper: "#FFFDF7",
          ink: "#2E2118",
          red: "#C1272D",
          reddark: "#9E1B23",
          bright: "#D62828",
          navy: "#1D3557",
          navylight: "#2E5A88",
        },
        /* Azul-marinho da identidade (inglês), em tons — usado no lugar dos
           azuis genéricos do Tailwind (blue/sky/indigo). */
        navy: {
          50: "#EEF2F7",
          100: "#DCE6F0",
          200: "#B9CBE0",
          300: "#8FA9C6",
          400: "#5B7FA6",
          500: "#3E6491",
          600: "#2E5A88",
          700: "#1D3557",
          800: "#16263F",
          900: "#101C2E",
          950: "#0B1524",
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
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [],
};

export default config;
