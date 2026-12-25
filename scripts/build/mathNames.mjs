// `Math.round` and the like stand in the game's own code some four thousand times. In the built page (vite.config.ts, BACKLOG 224) each file takes
// them from one small module instead, and the minifier gives them names of a letter or two: some 2 KB of the page's 480, zipped. None of them minds
// what it is called on. Math.random is left as it is: tests may put another in its place.
const NAMES = ['round', 'max', 'min', 'abs', 'floor', 'ceil', 'sign', 'hypot', 'sin', 'cos', 'sqrt', 'PI'];
const ID = 'virtual:math', own = (n) => `math_${n}`;

export const mathModule = NAMES.map((n) => `export const ${own(n)} = Math.${n};`).join('\n');
/** The code of one file with the names in place of `Math.x`; null when it uses none. */
export function shortMath(code) {
  const used = new Set();
  const out = code.replace(/(?<![\w$.])Math\.(\w+)\b/g, (m, n) => { if (!NAMES.includes(n)) return m; used.add(n); return own(n); });
  return used.size ? `import { ${[...used].map(own).join(', ')} } from '${ID}';\n${out}` : null;
}
export const mathNames = {
  name: 'math-names', apply: 'build',
  resolveId: (id) => (id === ID ? '\0' + ID : undefined),
  load: (id) => (id === '\0' + ID ? mathModule : undefined),
  transform(code, id) {
    if (!/\/src\/.*\.ts$/.test(id.split('?')[0])) return undefined;
    const out = shortMath(code); return out === null ? undefined : { code: out, map: null };
  },
};
