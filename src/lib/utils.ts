export { cn } from "cn";

/**
 * Presentation-only title case for person names stored in upper case.
 * Stored values are never changed; addresses and codes must not use this.
 */
export function toDisplayName(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .trim()
    .split(/\s+/)
    .map((word) => {
      const lower = word.toLocaleLowerCase("vi");
      return lower.charAt(0).toLocaleUpperCase("vi") + lower.slice(1);
    })
    .join(" ");
}
