import React from "react";

export function Skeleton({ className = "", ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-muted/70 dark:bg-muted/30 ${className}`}
      {...props}
    />
  );
}
