import type { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  variant?: "paper" | "surface";
}

export function Card({
  children,
  variant = "paper",
  className = "",
  ...props
}: CardProps) {
  const bgClass = variant === "surface" ? "bg-surface/80" : "bg-paper";
  return (
    <div
      className={`${bgClass} border border-line/70 rounded-2xl shadow-[0_8px_24px_rgba(38,54,74,0.06)] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
