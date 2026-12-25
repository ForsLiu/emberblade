// Names the game's own code writes hundreds of times: `Math.round` (BACKLOG 224), the page's and the canvas's own (`e.textContent`, `g.globalAlpha`) and the
// colours it paints with most (225). In the built page (vite.config.ts) each file takes them from one small module instead, and the minifier gives them
// names of a letter or two: some 4 KB of the page's 480, zipped. The functions do not mind what they are called on, and `g[name]` is `g.name`. Only
// names that no check of the data uses: a call by such a name is no longer known to change nothing, so what nobody asks for would stay in.
// Math.random is left as it is: tests may put another in its place.
import fs from 'node:fs';
import path from 'node:path';

const NAMES = ['round', 'max', 'min', 'abs', 'floor', 'ceil', 'sign', 'hypot', 'sin', 'cos', 'sqrt', 'PI'];
const PROPS = ['globalAlpha', 'globalCompositeOperation', 'beginPath', 'closePath', 'strokeStyle', 'fillStyle', 'lineWidth', 'quadraticCurveTo', 'lineTo', 'translate', 'restore', 'addColorStop', 'createRadialGradient', 'createLinearGradient',
  'textContent', 'createElement', 'append', 'addEventListener', 'push', 'forEach', 'filter', 'splice'];
const ID = 'virtual:math', PAINT = /\/src\/render\/.*\.ts$/, HEX = /(['"])#([0-9a-f]{6})\1/g;
const own = (n) => `math_${n}`;
/** The colours written more than eight times in src/render. */
const colours = (() => {
  const dir = path.join(import.meta.dirname, '../../src/render'), n = new Map();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.ts')).sort()) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(HEX)) n.set(m[2], (n.get(m[2]) ?? 0) + 1);
  return new Set([...n].filter((x) => x[1] > 8).map((x) => x[0]));
})();

export const mathModule = [...NAMES.map((n) => `export const ${own(n)} = Math.${n};`), ...PROPS.map((n) => `export const at_${n} = '${n}';`), ...[...colours].map((c) => `export const col_${c} = '#${c}';`)].join('\n');
/** The code of one file with the short names in it (`paint`: a file that draws, its colours too); null when it uses none. */
export function shortMath(code, paint = false) {
  const used = new Set(), use = (n) => { used.add(n); return n; };
  let out = code.replace(/(?<![\w$.])Math\.(\w+)\b/g, (m, n) => (NAMES.includes(n) ? use(own(n)) : m)).replace(/(?<=[\w$)\]])\.(\w+)\b/g, (m, n) => (PROPS.includes(n) ? `[${use(`at_${n}`)}]` : m));
  if (paint) out = out.replace(HEX, (m, _, c) => (colours.has(c) ? use(`col_${c}`) : m));
  return used.size ? `import { ${[...used].join(', ')} } from '${ID}';\n${out}` : null;
}
export const mathNames = {
  name: 'math-names', apply: 'build',
  resolveId: (id) => (id === ID ? '\0' + ID : undefined),
  load: (id) => (id === '\0' + ID ? mathModule : undefined),
  transform(code, id) {
    const f = id.split('?')[0]; if (!/\/src\/.*\.ts$/.test(f)) return undefined;
    const out = shortMath(code, PAINT.test(f)); return out === null ? undefined : { code: out, map: null };
  },
};
