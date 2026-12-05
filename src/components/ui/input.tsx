import * as React from "react"
import { cn } from "cn"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  function Input({ className, type, onInvalid, onInput, ...props }, ref) {
    // Browsers show validation text in their own language; keep the app consistently Vietnamese.
    function showVietnameseValidity(event: React.FormEvent<HTMLInputElement>) {
      if (event.currentTarget.validity.valueMissing) event.currentTarget.setCustomValidity("Vui lòng nhập thông tin này.")
      onInvalid?.(event)
    }
    function clearCustomValidity(event: React.InputEvent<HTMLInputElement>) {
      event.currentTarget.setCustomValidity("")
      onInput?.(event)
    }
    return (
      <input
        ref={ref}
        type={type}
        onInvalid={showVietnameseValidity}
        onInput={clearCustomValidity}
        data-slot="input"
        className={cn(
          "min-h-[var(--control-height)] w-full min-w-0 rounded-[var(--radius-control)] border border-input bg-card px-3 py-3 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm",
          className
        )}
        {...props}
      />
    )
  },
)

export { Input }
