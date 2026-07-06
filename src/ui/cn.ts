/** Tiny classNames joiner — filters falsy values and joins with spaces. Later
 *  classes win by convention (append your overrides last). */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}
