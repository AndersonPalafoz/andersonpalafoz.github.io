import { CheckCircle2 } from "lucide-react";

interface CompletionBadgeProps {
  completed: boolean;
  percentage?: number;
  size?: "sm" | "md" | "lg";
}

export function CompletionBadge({
  completed,
  percentage = 0,
  size = "md",
}: CompletionBadgeProps) {
  const sizeClasses = {
    sm: "text-xs px-2 py-1",
    md: "text-sm px-3 py-1.5",
    lg: "text-base px-4 py-2",
  };

  const iconSizes = {
    sm: 14,
    md: 16,
    lg: 20,
  };

  if (completed) {
    return (
      <div
        className={`flex items-center gap-2 bg-success-50 text-success-700 dark:bg-success-950/40 dark:text-success-300 rounded-full font-medium ${sizeClasses[size]}`}
      >
        <CheckCircle2 size={iconSizes[size]} />
        Curso Concluído
      </div>
    );
  }

  if (percentage > 0) {
    return (
      <div
        className={`flex items-center gap-2 bg-brand-50 text-brand-700 rounded-full font-medium ${sizeClasses[size]}`}
      >
        <span className="w-4 h-4 rounded-full bg-brand-700 text-white text-xs flex items-center justify-center">
          {Math.round(percentage)}%
        </span>
        Em Progresso
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-2 bg-muted text-foreground rounded-full font-medium ${sizeClasses[size]}`}
    >
      <span className="w-4 h-4 rounded-full bg-muted" />
      Não Iniciado
    </div>
  );
}
