// One class's pictures (and three late bosses') apart from the page (BACKLOG 265b, QUESTIONS Q199): what only the 枪手, only the 魔法师 or only the 刺客 (BACKLOG 282) is drawn with goes into
// a file of its own, fetched once the title is up (src/render/kits.ts). The source knows nothing of it: everywhere else imports these files as
// ever, and in dev and in the unit tests that is what happens. Only in the built page does a file outside a kit get a stand-in instead,
// with the same names: functions that do nothing and values that are undefined until the kit is in and fills them (an imported name
// always shows what it holds now). So a file outside must not use a kit's name while it loads, only in a function: tests/sim/kits265b.test.ts.
import fs from 'node:fs';
import path from 'node:path';
import { parseSync } from 'vite';

/** Files of src/render/ by class. One that is wanted elsewhere too (render/batch.ts, summons.ts, thunderFx.ts) stays in the page. */
export const KITS = {
  gunner: ['boonGun', 'cannonOutfit', 'chamber', 'clockOutfit', 'epicGuns', 'exosuit', 'gunFire', 'gunMasters', 'gunYard', 'gunner', 'gunnerOutfit', 'heat', 'machines', 'machinesBig', 'muster', 'pistolGear', 'pistolOutfit', 'shadowGuns'],
  mage: ['arcane', 'bondFx', 'boonMage', 'chronoGear', 'chronoOutfit', 'corridor', 'element', 'elementGear', 'elementOutfit', 'epicStaffs', 'fold', 'mage', 'mageMasters', 'mageOutfit', 'mageSets', 'net', 'orbs', 'pastFx', 'reactFx', 'shadowStaffs', 'spirits', 'staffCards', 'staffMarks', 'stag', 'summonGear', 'summonOutfit', 'wandYard', 'weather'],
  assassin: ['boonKnife', 'epicKnives', 'imprint', 'knifeCards', 'knifeMasters', 'knifeOutfit', 'knifeSets', 'knifeYard', 'knives', 'ravenOutfit', 'shadowKnives', 'shade', 'shadeArts', 'traps', 'twinShade', 'nest', 'ravenGear', 'venomGear', 'venomArts', 'venomFx', 'venomOutfit', 'chase', 'hunterGear', 'huntFx', 'hunterArts', 'hunterCards', 'hunterOutfit'],
  knight: ['altar', 'bigDragon', 'epicShields', 'shieldSets', 'dragonCards', 'dragonDrill', 'dragonGear', 'dragonOutfit', 'wingKit', 'wings', 'mount', 'mountKit', 'mountCards', 'mountLight', 'might', 'pet', 'petArt', 'holy', 'holyGround', 'holyOutfit', 'judgeGear', 'judgeOutfit', 'knightMasters', 'nightCards', 'nightOutfit', 'oneBody', 'paladinGear', 'shieldCards', 'shieldOutfit', 'shieldYard', 'sentence', 'sinArts', 'sins'],
  late: ['augustine', 'selene', 'victor'], // nobody's: bosses of the second chapter, never seen before the title's buttons (BACKLOG 270, 273)
};
const DIR = path.resolve(import.meta.dirname, '../../src/render'), PARTS = path.join(DIR, 'kitParts.ts');
const KIT = 'kit:' /* (the file's name comes from it: no \0, which would be written as _) */, SLOT = '\0slot:';
/** Stands for a kit's file in the code until its name is known. */
const ADDRESS = '__KIT__';
const file = (n) => path.join(DIR, `${n}.ts`);
/** The kit the file at `id` belongs to; undefined for one of the page's own. */
export const kitOf = (id) => { const p = path.normalize(id.split('?')[0]); return Object.keys(KITS).find((k) => KITS[k].some((n) => file(n) === p)); };

/** What a file hands out when it runs: name → whether it is a function. */
export function exportsOf(code, name = 'a.ts') {
  const out = {};
  for (const s of parseSync(name, code).program.body) {
    if (s.type !== 'ExportNamedDeclaration' && s.type !== 'ExportAllDeclaration' && s.type !== 'ExportDefaultDeclaration') continue;
    if (s.exportKind === 'type') continue;
    const d = s.declaration;
    if (d?.type === 'FunctionDeclaration') out[d.id.name] = true;
    else if (d?.type === 'VariableDeclaration') for (const v of d.declarations) out[v.id.name] = v.init?.type === 'ArrowFunctionExpression';
    else throw new Error(`${name}: a file of a kit exports only functions and constants of its own (scripts/build/kits.mjs)`);
  }
  return out;
}
/** The stand-in for one file: `fill` takes what the file really has, in the same order. */
export function slotCode(names) {
  const all = Object.keys(names), of = (n) => (names[n] ? `${n} = none` : n);
  return `const none = () => undefined;\nexport let ${all.map(of).join(', ')};\nexport const fill = (${all.map((_, i) => `v${i}`).join(', ')}) => { ${all.map((n, i) => `${n} = v${i};`).join(' ')} };`;
}

export const kits = {
  name: 'kits', apply: 'build', enforce: 'pre',
  resolveId(source, importer) {
    if (source.startsWith(KIT) || source.startsWith(SLOT)) return source;
    if (!importer || !source.startsWith('.') || importer.startsWith('\0')) return undefined;
    const to = path.resolve(path.dirname(importer.split('?')[0]), `${source}.ts`), k = kitOf(to);
    return k && kitOf(importer) !== k ? SLOT + path.basename(to, '.ts') : undefined;
  },
  load(id) {
    // a browser may keep a fetch that failed and never ask for that address again (as CI's Chromium seems to): each further try goes to another
    if (path.normalize(id) === PARTS) return `export default [${Object.keys(KITS).map((k) => `(n) => n ? import(/* @vite-ignore */ '${ADDRESS}${k}?' + n) : import('${KIT}${k}')`).join(', ')}];`;
    if (id.startsWith(SLOT)) { const f = file(id.slice(SLOT.length)); return { code: slotCode(exportsOf(fs.readFileSync(f, 'utf8'), f)), moduleType: 'js' }; }
    if (!id.startsWith(KIT)) return undefined;
    // one after another by name: a namespace object for each would bring a helper file along
    const all = KITS[id.slice(KIT.length)].map((n, i) => ({ n, i, names: Object.keys(exportsOf(fs.readFileSync(file(n), 'utf8'), file(n))) }));
    return { moduleType: 'js', moduleSideEffects: true, code: [
      ...all.map(({ n, i, names }) => `import { ${names.map((x) => `${x} as ${x}_${i}`).join(', ')} } from ${JSON.stringify(file(n))};\nimport { fill as fill${i} } from '${SLOT.replace('\0', '\\0')}${n}';`),
      ...all.map(({ i, names }) => `fill${i}(${names.map((x) => `${x}_${i}`).join(', ')});`),
    ].join('\n') };
  },
  generateBundle(_options, bundle) {
    const all = Object.values(bundle).filter((f) => f.type === 'chunk');
    for (const f of all) f.code = f.code.replace(/__KIT__(\w+)/g, (_, k) => `./${path.basename(all.find((c) => c.facadeModuleId === KIT + k).fileName)}`);
  },
};
