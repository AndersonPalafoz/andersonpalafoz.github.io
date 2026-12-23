import * as React from "react";
import { Slot } from "@radix-ui/react-slot";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: "default" | "dark" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "md", asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    const baseStyles = "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 active:scale-[0.98] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50";
    const variants = {
      default: "bg-primary text-primary-foreground shadow-sm shadow-primary/10 hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-md hover:shadow-primary/20",
      dark: "bg-[#333333] text-white shadow-sm shadow-[#262626]/20 hover:-translate-y-0.5 hover:bg-[#1F1F1F] hover:shadow-md",
      outline: "border border-border bg-card text-card-foreground shadow-sm hover:-translate-y-0.5 hover:border-primary/25 hover:bg-accent hover:text-accent-foreground",
      ghost: "text-foreground hover:bg-muted hover:text-primary",
    };
    const sizes = {
      sm: "min-h-11 px-3 text-base",
      md: "min-h-11 px-4 text-base",
      lg: "h-12 px-6 text-base",
    };

    return <Comp className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className || ""}`} ref={ref} {...props} />;
  },
);

Button.displayName = "Button";

export { Button };
