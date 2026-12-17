import type { ReactNode } from "react";

type BadgeVariant = "neutral" | "wine" | "blossom" | "surface";

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral: "bg-paper text-ink border border-line",
  wine: "bg-wine text-paper border border-wine",
  blossom: "bg-blossom/60 text-wine border border-blossom",
  surface: "bg-surface text-ink border border-line",
};

export function Badge({
  children,
  variant = "neutral",
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded-full ${BADGE_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
