import type { ReactNode } from "react";

interface ArchFrameProps {
  children: ReactNode;
  className?: string;
}

export function ArchFrame({ children, className = "" }: ArchFrameProps) {
  return (
    <div
      className={`arch-frame bg-paper border border-line/80 shadow-[0_12px_32px_rgba(38,54,74,0.08)] ${className}`}
    >
      {children}
    </div>
  );
}
