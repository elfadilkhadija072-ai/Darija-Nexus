import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "wine" | "secondary" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-cherry text-paper border border-cherry hover:bg-wine hover:border-wine shadow-sm",
  wine: "bg-wine text-paper border border-wine hover:opacity-95 shadow-sm",
  secondary:
    "bg-paper text-ink border border-line hover:bg-surface/40 shadow-sm",
  ghost: "bg-transparent text-ink border border-transparent hover:bg-surface/50",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-sm rounded-xl",
  md: "px-4 py-2 text-sm font-medium rounded-xl",
  lg: "px-6 py-3 text-base font-medium rounded-2xl",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 transition-colors duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
