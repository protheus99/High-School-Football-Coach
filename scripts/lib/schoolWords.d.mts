// Types for schoolWords.mjs, so the game's tests can import it.

export function headlineName(name: string): string;
export function saysHighSchool(name: string): boolean;
export function buttonName(name: string, shortName?: string): string;
export function readLegends(root: string): Map<string, 'RECLAIM' | 'POWERHOUSE'>;
export function readLevels(root: string): Map<string, number>;
export function jobGroup(school: { prestige: number; level: number; legend?: string }): 'POWER' | 'CONTEND' | 'RECLAIM' | 'REBUILD';
