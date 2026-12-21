"use client"

import * as React from "react"
import { Eye, EyeOff } from "lucide-react"
import { useTranslations } from "next-intl"
import { cn } from "cn"

import { Button } from "@/components/shared/kit/button"

const inputClasses =
  "h-11 w-full min-w-0 rounded-lg border border-control-border bg-transparent px-2.5 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-0 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-0 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80"

interface IInputProps extends React.ComponentProps<"input"> {
  /** A password field with an eye button that shows what was typed; the value names the button for screen readers. */
  reveal?: "password" | "code"
}

function Input({ className, type, reveal, ...props }: IInputProps) {
  if (reveal && type === "password") {
    return <RevealableInput className={className} reveal={reveal} {...props} />
  }
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(inputClasses, className)}
      {...props}
    />
  )
}

function RevealableInput({
  className,
  reveal,
  disabled,
  ...props
}: Omit<IInputProps, "type"> & { reveal: "password" | "code" }) {
  const t = useTranslations("app")
  const [isVisible, setIsVisible] = React.useState(false)
  const handleToggle = React.useCallback(() => setIsVisible((visible) => !visible), [])

  return (
    <div className="relative w-full">
      <input
        type={isVisible ? "text" : "password"}
        data-slot="input"
        disabled={disabled}
        className={cn(inputClasses, "pe-12", className)}
        {...props}
      />
      <Button
        variant="outline"
        tone="neutral"
        iconOnly
        icon={isVisible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
        aria-label={reveal === "code" ? t("showCode") : t("showPassword")}
        aria-pressed={isVisible}
        disabled={disabled}
        onClick={handleToggle}
        className="absolute inset-y-0 end-0 rounded-s-none rounded-e-lg shadow-none"
      />
    </div>
  )
}

export { Input }
