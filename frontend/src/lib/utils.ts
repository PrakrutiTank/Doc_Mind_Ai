import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

/**
 * Merge Tailwind class names dynamically, resolving conflicting styles.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
