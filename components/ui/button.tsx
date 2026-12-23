import * as React from "react";
import { Slot } from "@radix-ui/react-slot";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: "default" | "secondary" | "dark" | "outline" | "ghost" | "destructive";
  size?: "sm" | "md" | "lg";
}

/**
 * Botões no visual aprovado de antes (Anderson preferiu o antes em
 * 23/12/2026); destrutivo contornado que só preenche no hover — excluir
 * nunca parece o CTA principal. Foco visível vem da
 * regra global (:focus-visible 3px), sem anel duplicado. Toque mínimo
 * 44px em todos os tamanhos; disabled legível, sem sumir.
 */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "md", asChild = false, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    const baseStyles =
      "inline-flex items-center justify-center gap-2 rounded-lg font-semibold leading-snug transition-colors duration-200 ease-out focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#7F1D1D] dark:focus-visible:outline-[#FCA5A5] active:scale-[0.98] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-60";
    const variants = {
      default: "bg-primary text-primary-foreground shadow-sm shadow-primary/10 hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-md hover:shadow-primary/20",
      secondary:
        "border border-[#B5121B] bg-transparent text-[#B5121B] shadow-sm hover:-translate-y-0.5 hover:bg-gray-100 dark:border-[#EF9E9E] dark:text-[#EF9E9E] dark:hover:bg-white/10",
      dark: "bg-[#333333] text-white shadow-sm shadow-[#262626]/20 hover:-translate-y-0.5 hover:bg-[#1F1F1F] hover:shadow-md",
      outline: "border border-border bg-card text-card-foreground shadow-sm hover:-translate-y-0.5 hover:border-primary/25 hover:bg-accent hover:text-accent-foreground",
      ghost: "text-foreground hover:bg-muted hover:text-primary",
      destructive:
        "border-2 border-[#8F0E15] bg-transparent text-[#8F0E15] hover:bg-[#8F0E15] hover:text-white active:bg-[#7F1D1D] dark:border-[#EF9E9E] dark:text-[#EF9E9E] dark:hover:bg-[#8F0E15] dark:hover:text-white",
    };
    const sizes = {
      sm: "min-h-11 px-3.5 text-base",
      md: "min-h-11 px-5 text-base",
      lg: "min-h-12 px-6 text-lg",
    };

    // Link (asChild) não aceita `disabled`: vira aria-disabled e sai do
    // foco, para não parecer clicável nem ser acionado pelo teclado.
    const stateProps = asChild
      ? disabled
        ? { "aria-disabled": true, tabIndex: -1 }
        : {}
      : { disabled };

    return (
      <Comp
        className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className || ""}`}
        ref={ref}
        {...stateProps}
        {...props}
      />
    );
  },
);

Button.displayName = "Button";

export { Button };
