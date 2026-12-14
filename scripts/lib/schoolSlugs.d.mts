// Types for schoolSlugs.mjs, so the game's tests can import it.

export interface AddressSchool {
  id: string;
  name: string;
  city?: string;
}

export const ADDRESS_PATTERN: RegExp;
export function slugify(text: string): string;
export function idTail(state: string, id: string): string;
export function assignSchoolSlugs(
  states: { state: string; schools: AddressSchool[] }[],
  lock: Record<string, Record<string, string>>
): { added: number; exceptions: Record<string, Record<string, string>> };
