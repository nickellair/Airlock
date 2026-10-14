import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merge class names, letting the caller's classes win.
 *
 * tailwind-merge is the load-bearing half: without it a caller's `className`
 * loses to the component's own class whenever CSS source order says so, which
 * produces "why won't this override" bugs. The prototype built classes with
 * template literals and had no answer for this.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
