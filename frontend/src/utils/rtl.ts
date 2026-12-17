const ARABIC_RE = /[\u0600-\u06FF]/;

export function hasArabic(text: string): boolean {
  return ARABIC_RE.test(text);
}

export function getTextDirection(text: string): "rtl" | "ltr" {
  return hasArabic(text) ? "rtl" : "ltr";
}
