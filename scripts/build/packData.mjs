// How data/*.json goes into the built page (vite.config.ts, BACKLOG 223): as plain objects all the way down (Vite writes the big ones inside as strings
// for JSON.parse, every quote and all), and the equipment list column by column, its keys written once. Some 1.5 KB of the page's 480, zipped.
/** @type {(v: unknown) => string} */
const lit = (v) => (v === null || typeof v !== 'object' ? JSON.stringify(v) : Array.isArray(v) ? `[${v.map(lit).join(',')}]`
  : `{${Object.entries(v).map(([k, x]) => `${/^[A-Za-z_$][\w$]*$/.test(k) && k !== '__proto__' ? k : JSON.stringify(k)}:${lit(x)}`).join(',')}}`);
/** @type {(rows: Record<string, unknown>[]) => string} A list of rows as one list a column, put together again as the page starts; a hole: the row has none. */
const columns = (rows) => {
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))], col = (k) => `${rows.map((r) => (k in r ? lit(r[k]) : '')).join(',')}${k in rows.at(-1) ? '' : ','}`;
  return `((c)=>c.${keys[0]}.map((_,i)=>Object.fromEntries(Object.entries(c).flatMap(([k,l])=>i in l?[[k,l[i]]]:[]))))({${keys.map((k) => `${k}:[${col(k)}]`).join(',')}})`;
};
/** @type {(name: string, json: string) => string} The expression that makes what file `name` holds. */
export const packData = (name, json) => { const v = JSON.parse(json); return name === 'equipment' ? columns(v) : lit(v); };
