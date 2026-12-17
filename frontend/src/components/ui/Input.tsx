import type { InputHTMLAttributes } from "react";
import { getTextDirection, hasArabic } from "../../utils/rtl";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export function Input({
  label,
  value,
  className = "",
  ...props
}: InputProps) {
  const strValue = typeof value === "string" ? value : "";
  const dir = getTextDirection(strValue);
  const arabicFont = hasArabic(strValue) ? "font-arabic" : "font-sans";

  return (
    <label className="block w-full">
      {label && (
        <span className="block mb-1.5 text-xs font-medium uppercase tracking-wider text-ink/80">
          {label}
        </span>
      )}
      <input
        dir={dir}
        value={value}
        className={`w-full px-4 py-2.5 bg-paper text-ink placeholder:text-ink/50 border border-line rounded-2xl focus:outline-none focus:border-wine transition-colors duration-200 ${arabicFont} ${className}`}
        {...props}
      />
    </label>
  );
}
