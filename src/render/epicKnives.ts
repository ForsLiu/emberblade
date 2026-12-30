// The 刺客's 通用 史诗 in hand (BACKLOG 292, docs/ART.md 刺客的史诗武器): a pair of 匕首 in the plain ones' place (render/heroSprite.ts `tooth`: +x along the
// blade, the grip about the origin, about 11 px), the near one in full, the other in its shade. A 毒牙's keep the drop on the point; a 猎人's are bound to the two ends
// of the bow (render/hunterOutfit.ts longBow). Their pictures as equipment icons (render/gearIcons.ts), and what 星钉 and 燕子 leave in the air (render/epicFx.ts).
import { game, save, W } from '../logic/state';
import { epicsNow } from '../logic/epics';
import { epicHeld } from '../logic/sets';
import { thunderFlawNow } from '../logic/thunderFlaw';
import { clamp } from '../logic/util';
import { lampAge } from '../logic/ravenGear';
import { tailReady } from '../logic/venomGear';
import { venomHud } from '../logic/venom';
import { SORT_COL } from './venomFx';
import type { BowLook } from './hunterOutfit';
import { g, px, hang } from './gfx';

const STAR = '#fff6d8', STAR_WG = '#ffe9b0', GOLD = '#ffd36b', GOLD_DK = '#b08d57', IVORY = '#efe3c8', IVORY_DK = '#a59c86', IRON = '#b9c0cc', IRON_LT = '#e6ebf2', IRON_DK = '#6e7686';
const TOXIN = '#b6e04a', TOXIN_DK = '#6f9430', VIOLET = '#c08ae0', EMBER = '#ff8a2a', RAG_LT = '#8b8a80', RAG_DK = '#5f6058';
const STONE = '#6a6a7a', STONE_DK = '#4a4a5a', STONE_LT = '#a8a8b8', CHAR = '#4a2414', CHAR_DK = '#2a1610', CHAR_LT = '#8a4a24', INDIGO = '#3a4a8a', INDIGO_DK = '#232a4a', NIGHT = '#1c2034', DULL = '#3a4060', WINE = '#6e1a2a', WINE_LT = '#a03048';
const STAR_INK = '#0b0d18', BARK = '#9a7044', BARK_DK = '#5a3a22', NET_GREEN = '#4a6b3a', NET = '#cfd3d6', NET_DK = '#8b9096', LEAD = '#8a90a0';
/** How long 袖里刀 flares when an interrupt lands (s). */
const FLARE = 0.15;
const flares = (): boolean => { const f = thunderFlawNow().flare; return f >= 0 && f < FLARE; };
const swings = (): boolean => W.hero?.state === 'move';

/** The bends of 旱雷's blade, from the grip on. */
const ZIG: readonly (readonly [number, number])[] = [[3, -1], [4, -3], [5, -4], [6, -2], [7, 0], [8, 1], [9, -1], [10, -3], [11, -4]];
/** One blade: `far`: the other hand's, a shade darker, no light of its own; `t` the time. */
type Look = (far: boolean, t: number) => void;
const BLADES: Record<string, Look> = {
  // 星钉: a four-sided nail as thick at the blunt point as at the grip, no guard, a four-pointed star for a pommel; a mote drips from it in a swing
  meteorRain: (far, t) => {
    const c = far ? GOLD_DK : GOLD; px(-7, -1, 5, 1, c); px(-5, -3, 1, 5, c); px(-6, -2, 3, 3, c); px(-5, -1, 1, 1, far ? GOLD : '#ffffff'); px(-2, -1, 4, 2, STONE_DK);
    px(2, -2, 10, 1, far ? IRON : '#ffffff'); px(2, -1, 10, 1, far ? IRON_DK : IRON); px(2, 0, 10, 1, far ? STONE_DK : IRON_DK); px(11, -2, 1, 3, far ? IRON : GOLD);
    if (swings() && !far) { const u = (t * 5) % 1; px(12 - u * 5, 1 + u * 7, 2, 2, u < 0.5 ? STAR : GOLD); }
  },
  // 旱雷: the blade goes on in wide bends, like a bolt; burnt cloth round the grip, its end hanging; now and then a jump of light along the edge
  thunder: (far, t) => {
    px(-3, -1, 5, 2, CHAR); px(-2, -1, 1, 2, CHAR_LT); px(0, -1, 1, 2, CHAR_LT); px(-4, 1, 1, 3, CHAR); px(2, -2, 1, 4, CHAR_DK); const m = far ? STONE : STONE_LT, l = far ? STONE_LT : IVORY;
    for (const [x, y] of ZIG) { px(x, y, 2, 2, m); px(x, y, 1, 1, l); }
    const f = Math.floor(t * 12); if (!far && f % 9 < 3) for (let i = f % 2; i < ZIG.length; i += 2) px(ZIG[i][0], ZIG[i][1] - 1, 2, 1, '#ffffff');
  },
  // 燕子: forked from the middle on like a swallow's tail, a thin wing at each side of the slender grip; a small arc follows it in a swing
  orbit: (far) => {
    const m = far ? INDIGO_DK : INDIGO, b = far ? IVORY_DK : IVORY; px(-3, -1, 5, 1, m); px(-3, 0, 5, 1, INDIGO_DK); px(1, -3, 2, 2, m); px(0, -4, 1, 2, m); px(1, 1, 2, 2, m); px(0, 2, 1, 2, m);
    px(3, -1, 4, 2, b); px(6, -2, 3, 1, b); px(8, -3, 4, 1, b); px(6, 1, 3, 1, far ? IVORY_DK : '#d8ccb0'); px(8, 2, 4, 1, far ? IVORY_DK : '#d8ccb0');
    if (swings() && !far) { const a = g.globalAlpha; for (let i = 0; i < 4; i++) { g.globalAlpha = a * (0.8 - i * 0.18); px(12 - i, 4 + i, 2, 1, GOLD); } g.globalAlpha = a; }
  },
  // 袖里刀: at rest there is nothing in the hand but the strap, the blade lies along the forearm (sleeveBlade); it is out for a blow, no guard, nearly black; an interrupt lights the whole of it once
  flaw: (far) => {
    const on = flares(); px(-2, -1, 3, 2, NIGHT); px(-1, -1, 1, 2, far ? WINE : WINE_LT); if (!swings() && !on) return;
    if (on) { px(-3, -2, 15, 1, GOLD); px(1, -1, 11, 1, '#ffffff'); px(1, 0, 10, 1, STAR); } else { px(1, -1, 11, 1, far ? NIGHT : DULL); px(1, 0, 9, 1, NIGHT); }
  },
  // 影之牙 (BACKLOG 300): one of real steel, curved like a fang; the other its flat shadow, a thin line of star gold along the edge; in a swing they change hands and back
  shadowFang: (far) => {
    const shade = far !== (swings() && Math.floor((W.hero?.mt ?? 0) / 0.1) % 2 === 1), at: readonly (readonly [number, number, number])[] = [[2, -3, 5], [4, -3, 5], [6, -3, 4], [8, -2, 3], [10, -1, 2], [12, 0, 1]];
    if (shade) { px(-4, -1, 6, 2, INDIGO_DK); px(1, -4, 1, 7, INDIGO); for (const [x, y, l] of at) { px(x, y, 2, l, INDIGO); px(x, y - 1, 2, 1, GOLD); if (l < 4) px(x, y + l, 2, 1, GOLD); } } // flat: no inside to it
    else { px(-4, -1, 6, 2, STONE_DK); px(-3, -1, 1, 2, STONE_LT); px(-1, -1, 1, 2, STONE_LT); px(1, -4, 1, 7, GOLD_DK); for (const [x, y, l] of at) { px(x, y, 2, l, IRON); px(x, y, 2, 1, '#ffffff'); if (l > 2) px(x, y + l - 1, 2, 1, IRON_DK); } }
  },
  // 无灯巷 (BACKLOG 300): dull all along, nothing shines on it; the grip a narrow house plate of old gold, a little lamp on it, out; 影杀 fells somebody: it is lit a moment
  darkAlley: (far) => {
    const on = lampAge() < LAMP; px(1, -3, 12, 5, STAR_INK); px(1, -2, 10, 1, far ? '#6e7686' : '#9aa0b0'); px(11, -1, 1, 1, far ? '#6e7686' : '#9aa0b0'); /* dull, but an edge: without one there was no blade in his hand (305) */ px(1, -1, 10, 2, NIGHT); px(9, 0, 3, 1, far ? NIGHT : DULL); px(-8, -3, 9, 6, STAR_INK); px(-8, -3, 8, 6, GOLD_DK); px(-7, -2, 6, 4, far ? IVORY_DK : IVORY); px(-6, -1, 1, 2, NIGHT); px(-4, -1, 1, 2, NIGHT); px(-3, 0, 1, 1, NIGHT); /* a pale plate with its number: dark on dark was no plate (305) */
    px(-2, -6, 4, 4, on ? '#ff8a2a' : STONE_DK); px(-2, -7, 4, 1, GOLD_DK); if (on) { px(-1, -5, 2, 2, STAR); const a = g.globalAlpha; g.globalAlpha = a * 0.45 * (1 - lampAge() / LAMP); px(-6, -10, 12, 12, '#ff8a2a'); g.globalAlpha = a; }
  },
  // 蝎尾 (BACKLOG 301): bent back into a hook, joint by joint like a scorpion's tail, old cord round the grip; a drop on the sting, lit up as the next blow is the fifth
  scorpion: (far) => {
    const m = far ? WINE : WINE_LT; px(-4, -1, 6, 2, CHAR_LT); px(-3, -1, 1, 2, IVORY_DK); px(-1, -1, 1, 2, IVORY_DK); px(1, -1, 1, 2, IVORY_DK);
    for (const [x, y, s] of SEGS) { px(x - 1, y - 1, s + 1, s + 1, '#3a0e18'); px(x, y, s, s, m); px(x, y + s - 1, s, 1, far ? CHAR_DK : WINE); px(x, y, 1, 1, far ? m : '#d8788a'); } /* a dark seam between joints (305b) */
    px(6, -12, 3, 1, TOXIN_DK); px(5, -12, 2, 1, TOXIN); if (far) return; const on = tailReady(); px(4, -11, 2, 2, on ? '#ffffff' : TOXIN); if (on) { const a = g.globalAlpha; g.globalAlpha = a * 0.5; px(2, -13, 6, 6, TOXIN); g.globalAlpha = a; px(4, -11, 2, 2, '#ffffff'); }
  },
  // 药罐子 (BACKLOG 301): short and broad like a spatula; at the butt, clear of the fist, a little glass jar, a layer in it for each 异常 on the nearest one
  medicineJar: (far) => {
    const l = venomHud()?.sorts ?? []; px(-4, -1, 7, 2, STONE_DK); px(2, -9, 7, 7, INDIGO_DK); px(3, -12, 5, 4, INDIGO_DK); px(3, -8, 5, 5, far ? '#4a5274' : '#a9c0b8'); px(4, -10, 3, 2, far ? '#4a5274' : '#a9c0b8'); px(4, -12, 3, 2, far ? CHAR_LT : '#c08a4a'); /* a neck and a cork: empty, it was a broad green shovel (305d) */ if (!l.length && !far) px(3, -4, 5, 1, '#5f7a72'); l.forEach((s, i) => px(3 + i, -8, 1, 5, SORT_COL[s])); if (!far) px(3, -8, 1, 2, '#ffffff'); /* the jar on the back of the blade, clear of the fist, the arm and the face (305b) */ px(3, -3, 7, 5, far ? RAG_DK : RAG_LT); px(4, -3, 6, 1, far ? RAG_LT : IRON_LT); px(10, -2, 1, 3, far ? RAG_LT : IRON_LT); px(5, 0, 4, 1, TOXIN_DK);
  },
};
/** The joints of 蝎尾, from the grip on: where, how large. */
const SEGS: readonly (readonly [number, number, number])[] = [[2, -2, 4], [6, -4, 3], [9, -7, 3], [8, -11, 2]];
/** How long the lamp of 无灯巷 is lit, s. */
const LAMP = 1.1;
/** The same four bound to one end of a bow, from the wood (0, 0) outward along +x, 5 px. */
const ENDS: Record<string, Look> = {
  meteorRain: (far) => { px(-2, 0, 5, 1, GOLD); px(0, -2, 1, 5, GOLD); px(-1, -1, 3, 3, GOLD); px(0, 0, 1, 1, '#ffffff'); px(3, -1, 4, 1, IRON_LT); px(3, 0, 4, 1, IRON); px(3, 1, 4, 1, IRON_DK); px(6, -1, 1, 3, far ? IRON : GOLD); }, // the star where it is bound on: the wood's own ends are as pale
  thunder: (_far, t) => { px(-2, -1, 2, 4, CHAR); px(-1, -1, 1, 4, CHAR_LT); px(0, 0, 2, 2, STONE_LT); px(1, -2, 2, 2, IVORY); px(3, 0, 2, 2, STONE_LT); px(4, 2, 2, 2, STONE_LT); px(5, 0, 2, 2, IVORY); if (Math.floor(t * 12) % 9 < 3) { px(1, -3, 2, 1, '#ffffff'); px(5, -1, 1, 1, '#ffffff'); } },
  orbit: () => { px(-1, -2, 1, 6, INDIGO); px(0, 0, 2, 2, IVORY); px(2, -1, 4, 1, IVORY); px(2, 2, 4, 1, '#d8ccb0'); },
  flaw: () => { const on = flares(); px(-1, -1, 1, 4, WINE_LT); px(0, 0, 6, 1, on ? '#ffffff' : DULL); px(0, 1, 5, 1, on ? STAR : NIGHT); },
};
const pick = (of: Record<string, Look>): Look | undefined => { const b = save.bag[save.worn.weapon]; return b && W.D.equipment[b.id]?.cls === 'assassin' ? of[epicHeld() ?? ''] : undefined; };
/** The 史诗 匕首 worn, null: none (the caller draws the plain one). */
export function epicKnife(): ((far?: boolean) => void) | null { const f = pick(BLADES); return f ? (far = false) => f(far, game.atime) : null; }
/** Where a 毒牙's drop hangs on it: on the point, on the upper one of 燕子's two (between them it would close the fork); null: 袖里刀 is not out. */
export const dropAt = (): [number, number] | null => { const fx = epicHeld(); if (fx === 'scorpion' /* its own, on the sting */ || (fx === 'flaw' && !swings() && !flares())) return null; return fx === 'orbit' ? [11, -5] : fx === 'thunder' ? [11, -5] : [11, -2]; };
/** 袖里刀 at rest: along the forearm from the fist at `hand` past the elbow at `elbow`, strapped on twice; nothing for any other, nor while it is out. */
export function sleeveBlade(hand: readonly [number, number], elbow: readonly [number, number], far: boolean): void {
  if (epicHeld() !== 'flaw' || !epicKnife()) return; const out = swings() || flares(), n = Math.hypot(elbow[0] - hand[0], elbow[1] - hand[1]);
  g.save(); g.translate(hand[0], hand[1]); g.rotate(Math.atan2(elbow[1] - hand[1], elbow[0] - hand[0])); if (!out) { px(1, -2, n + 4, 2, NIGHT); px(2, -2, n + 2, 1, far ? NIGHT : DULL); px(n + 4, -2, 2, 1, far ? STONE_DK : STONE_LT); }
  for (const u of [2, n - 1]) px(u, -2, 1, 5, far ? WINE : WINE_LT); g.restore();
}
/** The two bows that are no 匕首 at all (BACKLOG 302, docs/ART.md 追星, 罗网): their wood in the plain one's place, along +x, its back towards +y. */
const BOWS: Record<string, BowLook> = {
  // 追星: bent like a falling star's way: the head of it a stout short limb, the other a tail that thins out in gold; a chip of star in the grip; drawn, three points of light on the string
  starChaser: {
    wood: (at, pull) => {
      for (let u = -13; u <= 13; u++) { const v = (u + 13) / 26, w = u < -6 ? 1 : u < 3 ? 2 : 3, y = at(u) + (u < 0 ? Math.round((u / 13) ** 2 * 5) : 0) /* the tail swept on */; px(u, y - 1, 1, w + 2, STAR_INK); px(u, y, 1, w, v < 0.2 ? STAR_WG : v < 0.38 ? GOLD : u < 0 && u % 3 === 0 ? GOLD : BARK); if (w > 1) px(u, y + w - 1, 1, 1, v < 0.38 ? GOLD_DK : BARK_DK); }
      const end = at(-13) + 5; for (let i = 1; i <= 6; i++) { const y = end + Math.round(i * 0.5), f = Math.sin(game.atime * 9 - i) > -0.3; px(-13 - i, y, 1, i < 4 ? 2 : 1, i < 3 ? STAR : i < 5 ? GOLD : GOLD_DK); if (i % 3 === 0 && f) px(-13 - i, y + 3, 1, 1, GOLD); } // … and on past the wood in sparks (BACKLOG 305c), not down to the floor like a rope (305d)
      const y = at(0); px(-2, y - 2, 5, 5, STAR_INK); px(-1, y - 1, 3, 3, GOLD); px(0, y - 2, 1, 5, STAR); px(-2, y, 5, 1, STAR); px(0, y, 1, 1, '#ffffff'); if (pull > 0) return; const a = g.globalAlpha; g.globalAlpha = a * (0.5 + 0.3 * Math.sin(game.atime * 3)); px(-3, y - 3, 1, 1, GOLD); px(3, y + 2, 1, 1, GOLD); g.globalAlpha = a;
    },
    string: (y) => { for (const v of [-8, 0, 8]) { const u = Math.round(v ? y * 0.38 : y * 0.7); /* on the two halves of the string and on the shaft: the nock itself is under his hand */ px(u - 2, v - 2, 5, 5, STAR_INK); px(u - 1, v - 1, 3, 3, GOLD); px(u, v, 1, 1, '#ffffff'); } },
  },
  // 罗网: moss green, a fine net folded round it, a little lead weight on a thread at either end; let go, all of it shakes
  castNet: {
    wood: (at) => {
      const h = W.hero, d = h?.state === 'move' ? h.move : null, t0 = d?.knives?.[0].t ?? d?.brand?.t ?? d?.rainOf?.t ?? d?.hits?.[0]?.t, since = t0 === undefined ? -1 : h!.mt - t0, jolt = since > 0 && since < 0.2 ? Math.round(Math.sin(since * 70) * 2) : 0;
      for (let u = -13; u <= 13; u++) { const y = at(u), folded = Math.abs(u) > 2 && Math.abs(u) < 11; if (folded) { px(u, y - 1 + (jolt > 0 ? 1 : 0), 1, 5, STAR_INK); px(u, y, 1, 3, NET_GREEN); px(u, y + ((u + 40) % 4 < 2 ? (u + 40) % 2 : 2 - ((u + 40) % 2)), 1, 1, NET); px(u, y + 3 + (u % 2 ? jolt : 0), 1, 1, u % 2 ? NET : NET_DK); } else { px(u, y, 1, 2, Math.abs(u) < 3 ? BARK_DK : NET_GREEN); } }
      const [fx, fy] = hang(); for (const s of [-1, 1]) { const x0 = s * 12, y0 = at(12) + 3, L = 6 + (jolt ? 1 : 0), x = Math.round(x0 + fx * L) + jolt, y = Math.round(y0 + fy * L); for (let i = 0; i < L; i++) px(x0 + fx * i, y0 + fy * i, 1, 1, NET); px(x - 2, y - 2, 4, 4, STAR_INK); px(x - 1, y - 1, 3, 3, LEAD); px(x - 1, y - 1, 1, 1, IRON_LT); } // whichever way he holds it they hang (BACKLOG 305c)
    },
  },
};
export const epicBow = (): BowLook | undefined => { const b = save.bag[save.worn.weapon]; return b && W.D.equipment[b.id]?.cls === 'assassin' ? BOWS[epicHeld() ?? ''] : undefined; };
/** … and as the ends of a bow (`far`: the lower one). */
export function epicEnds(): ((far: boolean) => void) | undefined { const f = pick(ENDS); return f && ((far) => f(far, game.atime)); }

/** As an equipment icon, 12×12: colours and rows of its own. */
export const KNIFE_LOOK: Record<string, { col: Record<string, string>; rows: readonly string[] }> = {
  meteorRain: { col: { a: GOLD, b: STAR, L: IRON_LT, S: IRON, s: IRON_DK, D: STONE }, rows: ['.a........LS', 'aba......LSs', '.aDD....LSs.', '..DLS..LSs..', '...SLSLSs...', '....SLSs....', '....LSLS....', '...LSsSLS...', '..DSs..SLS..', '.aDD....SLS.', 'aba......SLb', '.a........bb'] },
  thunder: { col: { K: CHAR, k: CHAR_DK, G: STONE_DK, L: STONE_LT, S: STONE, a: IVORY }, rows: ['KK.......aL.', 'KkK......LS.', '.KKG...aLS..', '..GaL..LS...', '...LSaL.....', '....SLS.....', '...aLSLa....', '..LS...LS...', '..aL..aLS...', '.GLS..LS....', 'KKG....aL...', 'kK......LSa.'] },
  orbit: { col: { W: INDIGO, D: INDIGO_DK, g: GOLD, L: IVORY, S: '#d8ccb0' }, rows: ['WD......L..L', 'DWDg...LS.LS', '.DWD...LSLS.', '.gDL..LLSS..', '....LLLS....', '....LLL.....', '...LLSLL....', '.gLLS..LS.LL', '.DWD...LLLS.', 'DWDg...LS...', 'WD......LS..', '.........L..'] },
  flaw: { col: { R: WINE, W: WINE_LT, N: '#5a6496', n: DULL, a: STAR }, rows: ['...........a', '.R........NN', 'RWR......Nn.', '.RWR....Nn..', '..RNn..Nn...', '...nNnNn....', '....nNn.....', '....NnNn....', '..RNn.nNn...', '.RWR...nNn..', 'RWR.....nN..', '.R........N.'] },
  shadowFang: { col: { L: '#ffffff', S: IRON, s: IRON_DK, G: GOLD_DK, K: STONE_DK, D: INDIGO, d: INDIGO_DK, a: GOLD }, rows: ['.a........LL', 'aDa......LSs', 'aDda....LSS.', '.aDda..LSSs.', '..aDdaLSSs..', '...aDLSSs...', '....LSSsa...', '..GLSSsDda..', '..KGSs.aDGd.', '.KK.G...GdD.', 'KK.......DDd', 'K.........dd'] },
  darkAlley: { col: { N: NIGHT, n: DULL, G: GOLD_DK, g: GOLD, k: '#4a5278', o: '#c86a2a', D: STONE_DK }, rows: ['kk........kk', 'kNk......kNk', '.kNk....kNk.', '..kNk..kNk..', '...kNkkNk...', '....kNNk....', '...kNkkNk...', '.GkNk..kNkG.', 'GgGk....kGgG', 'GDGG....GGDG', 'GoG......GoG', '.G........G.'] },
  scorpion: { col: { W: WINE_LT, w: WINE, K: CHAR_LT, k: IVORY_DK, T: TOXIN, t: TOXIN_DK }, rows: ['.tTT....TTt.', 'tw..T..T..wt', 'Ww........wW', 'wWw......wWw', '.wWw....wWw.', '..wWw..wWw..', '...wWwwWw...', '....KWWK....', '...KkwwkK...', '..KkK..KkK..', '.KkK....KkK.', '.KK......KK.'] },
  medicineJar: { col: { L: IRON_LT, S: RAG_LT, s: RAG_DK, D: STONE_DK, g: '#7f9a92', G: GOLD_DK, a: TOXIN, b: VIOLET, c: EMBER }, rows: ['SLL......LLS', 'SSSL....LSSS', '.sSSL..LSSs.', '..sSSLLSSs..', '...sSDDSs...', '.GGGGDsD....', 'gLgggDDsD...', 'gLaaag.DDD..', 'gLbbbg..DD..', 'gLcccg......', 'gcccgg......', '.GGGG.......'] },
  starChaser: { col: { B: BARK, b: BARK_DK, G: GOLD, g: GOLD_DK, a: STAR, l: IRON_LT }, rows: ['..........GG', '.......GGG.l', '.....GGg...l', '...BBb....l.', '..BBb.....l.', '.aBB.....l..', 'aaab.....l..', '.aBBb...l...', '..BBBb..l...', '..BBBBbl....', '...BBBBb....', '....BBb.....'] },
  castNet: { col: { W: NET_GREEN, w: '#86a35c', n: NET, b: BARK_DK, L: LEAD, i: IRON_LT, l: '#7f8798' }, rows: ['.....WW....n', '...WnWn...iL', '..WnWn...lLL', '..nWn....l..', '.WnW.....l..', '.nbb.....l..', '.Wbb.....l..', '.nWn.....l..', '..WnW....l..', '..nWnW...lLL', '...nWnW..iLL', '.....WW..nL.'] },
};

// ---- what they leave in the air (docs/ART.md 套装和史诗的特效·刺客的)

/** 星钉: how long one falls, from how high, how long it stands before it is sand, and how long that is seen (s, px). */
const FALL = 0.1, UP = 70, STAND = 0.4, SAND = 0.2;
/** A nail of light upright, its point at (x, y), `h` px of it out of the floor. */
function nail(x: number, y: number, h: number, a: number): void {
  g.globalAlpha = a * 0.3; px(x - 3, y - h - 1, 6, h + 1, GOLD); g.globalAlpha = a; px(x - 2, y - h, 4, h, GOLD_DK); px(x - 1, y - h, 2, h, STAR_WG); px(x - 1, y - h, 1, h, '#ffffff'); px(x - 3, y - h - 2, 6, 2, GOLD); px(x - 3, y - h - 2, 6, 1, STAR); px(x - 1, y - 2, 2, 2, GOLD); // a flat head right on the shaft: no guard, no grip, or it is a sword
}
/** Five nails driven in one after another, each its own knock, sand in the end. */
export function starNails(cam: number): void {
  for (const s of epicsNow().rain) {
    const t = s.age - s.at, x = Math.round(s.x - cam), y = Math.round(s.y); if (t < -FALL || t > STAND + SAND) continue;
    if (t < 0) { const v = y - UP * (-t / FALL); g.globalAlpha = 0.45; px(x - 1, v - 48, 2, 28, STAR_WG); nail(x, v, 20, 1); continue; }
    if (t < STAND) { const k = clamp(t / 0.12, 0, 1); nail(x + (t < 0.05 ? 1 : 0), y, 16, 1); g.globalAlpha = 1 - k; for (let i = 0; i < 6; i++) { const q = (i / 6) * Math.PI * 2 + 0.4; px(x + Math.cos(q) * (4 + 12 * k) - 1, y + Math.sin(q) * (2 + 5 * k) - 1, 3, 2, i % 2 ? STAR : GOLD); } continue; }
    const u = (t - STAND) / SAND; g.globalAlpha = 1 - u * u; for (let i = 0; i < 10; i++) px(x + ((i * 7) % 9) - 4 + ((i % 3) - 1) * 5 * u, y - (i * 1.8) * (1 - u) - 1, 2, 2, i % 3 ? GOLD : STAR);
  }
  g.globalAlpha = 1;
}
/** The floor lit a moment where one goes in, as wide as it strikes. */
export function nailGlow(cam: number): void {
  for (const s of epicsNow().rain) { const k = (s.age - s.at) / 0.25; if (k < 0 || k > 1) continue; g.globalAlpha = 0.12 * (1 - k); g.fillStyle = STAR_WG; g.beginPath(); g.ellipse(s.x - cam, s.y, s.r, s.r, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 0.3 * (1 - k); g.strokeStyle = GOLD; g.lineWidth = 1; g.stroke(); }
  g.globalAlpha = 1;
}
/** 燕子: a small forked knife going round him point first, one wing dipping as it turns at either end, its shadow under it. */
export function swallows(cam: number): void {
  const h = W.hero; if (!h) return;
  for (const b of epicsNow().orbit) {
    const fade = clamp((b.lap * b.laps - b.age) / 0.1, 0, 1), up = h.z + 18, at = (a: number): [number, number] => [b.x - cam + Math.cos(a) * b.r, b.y + Math.sin(a) * b.depth], [x, fy] = at(b.a), X = Math.round(x), Y = Math.round(fy - up);
    g.globalAlpha = 0.3 * fade; g.fillStyle = '#0b0d18'; g.beginPath(); g.ellipse(X, fy, 7, 2.5, 0, 0, Math.PI * 2); g.fill();
    for (let i = 9; i > 0; i--) { const [u, v] = at(b.a - b.dir * (0.12 + i * 0.08)); g.globalAlpha = fade * (0.75 - i * 0.075); px(u - 1, v - up, i < 5 ? 2 : 1, i < 5 ? 2 : 1, i % 2 ? GOLD : STAR_WG); }
    const way = -Math.sin(b.a) * b.dir > 0 ? 1 : -1, bank = Math.abs(Math.cos(b.a)), dip = Math.round(bank * 3); g.globalAlpha = fade; g.save(); g.translate(X, Y); g.scale(way, 1); g.rotate(Math.sin(b.a) * 0.01 + Math.cos(b.a) * b.dir * way * 0.35);
    px(-9, -1, 8, 3, INDIGO_DK); px(-8, 0, 7, 1, INDIGO); px(-3, -5 - dip, 4, 5 + dip, INDIGO_DK); px(-2, -4 - dip, 2, 4 + dip, INDIGO); px(-3, 2, 4, 5 - dip, INDIGO_DK); px(-2, 2, 2, 4 - dip, INDIGO); // the grip, a wing up and a wing down
    px(0, -1, 5, 3, IVORY); px(4, -3, 4, 2, IVORY); px(7, -4, 5, 2, STAR); px(4, 2, 4, 2, '#d8ccb0'); px(7, 3, 5, 2, IVORY); px(1, 0, 4, 1, '#ffffff'); g.restore(); // the fork, ahead
  }
  g.globalAlpha = 1;
}
