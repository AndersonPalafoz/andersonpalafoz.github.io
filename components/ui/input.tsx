import * as React from "react"

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={`flex min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-base placeholder:text-muted-foreground aria-[invalid=true]:border-[#B5121B] aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-[#B5121B]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 ${className || ""}`}
      ref={ref}
      {...props}
    />
  )
)
Input.displayName = "Input"

export { Input }
