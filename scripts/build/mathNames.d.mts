/** What the small module holds. */
export const mathModule: string;
/** The code of one file with short names in place of `Math.x` and the page's and canvas's most used names (`paint`: and colours); null when it uses none. */
export function shortMath(code: string, paint?: boolean): string | null;
/** The build's plugin. */
export const mathNames: { name: string; apply: 'build'; resolveId(id: string): string | undefined; load(id: string): string | undefined; transform(code: string, id: string): { code: string; map: null } | undefined };
