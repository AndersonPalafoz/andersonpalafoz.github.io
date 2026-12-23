import * as React from "react";
import { Slot } from "@radix-ui/react-slot";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: "default" | "secondary" | "dark" | "outline" | "ghost" | "destructive";
  size?: "sm" | "md" | "lg";
}

/**
 * Botões da marca Anderson Palafoz.
 * Primário vermelho #B5121B (hover escurece para #8F0E15, nunca clareia),
 * secundário azul-marinho da logo, destrutivo contornado que só preenche
 * no hover — excluir nunca parece o CTA principal. Foco visível vem da
 * regra global (:focus-visible 3px), sem anel duplicado. Toque mínimo
 * 44px em todos os tamanhos; disabled legível, sem sumir.
 */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "md", asChild = false, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    const baseStyles =
      "inline-flex items-center justify-center gap-2 rounded-lg font-semibold leading-snug transition-colors duration-200 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-60";
    const variants = {
      default:
        "bg-[#B5121B] text-white shadow-[3px_3px_0_rgba(11,31,58,0.22)] hover:bg-[#8F0E15] active:bg-[#7F1D1D]",
      secondary:
        "border-2 border-[#0B1F3A] bg-transparent text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white active:bg-[#12325E] dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]",
      dark: "bg-[#0B1F3A] text-white shadow-[3px_3px_0_rgba(181,18,27,0.28)] hover:bg-[#12325E] active:bg-[#0B1F3A]",
      outline:
        "border border-border bg-card text-card-foreground shadow-sm hover:border-[#B5121B]/50 hover:bg-accent hover:text-accent-foreground",
      ghost: "bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground",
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
