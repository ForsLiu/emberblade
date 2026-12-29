// The 刺客's three masters in the 训练场 (BACKLOG 290, docs/ART.md 渡鸦夫人, 多萝西, 艾薇), like the other nine (render/train.ts, gunMasters.ts, mageMasters.ts): foot at x, y, facing right.
// None of them wears the hero's starlight white-gold. 渡鸦夫人 has no shadow at her feet: it sits behind her, on a rail of the fence.
import { game } from '../logic/state';
import type { Mon } from '../logic/types';
import { bitmap, figure, INK_LINE, limb, WARM_LINE, type Ramp } from './figure';
import { g, px } from './gfx';
import type { Pix } from './pix';

const now = (): number => (game.frozen ? 0 : game.atime);
const INK = '#0e0c1a', BOOT: Ramp = ['#4a3628', '#3a2a20', '#1a1014'];
/** Whether `who` is speaking, and for how long they have been done, s. */
const spoke: Record<string, number> = {};
const speaks = (who: string): boolean => { const e = game.talk[0]?.ent as Mon | undefined, on = !!e && e.prop?.who === who; if (on) spoke[who] = game.atime; return on; };
const since = (who: string): number => { const t = game.atime - (spoke[who] ?? -99); return t < 0 ? 99 : t; };

/** 渡鸦夫人: near-black deep blue (no 夜墨), the plum sheen of feathers, an ivory slip of paper, a wine-red mouth. */
const F: Ramp = ['#4a4468', '#2b2844', '#1a1830'], PLUM = '#8a4f7c', MASK: Ramp = ['#6a6888', '#413f5c', '#28263e'], PALE = '#e2c4b0', PALE_D = '#b8927e', SLIP = '#efe3c8', WINE = '#8c2238', BEAK = '#8a8f9c';
/** One long feather of the collar, from its root out to its tip. */
const feather = (x: number, y: number, tx: number, ty: number): void => { limb(x, y, tx, ty, 7, 2, F); limb((x + tx) / 2, (y + ty) / 2, tx, ty, 1, 1, [PLUM, PLUM, PLUM]); };
/** 渡鸦夫人 (about 43, thin): a collar cloak of black feathers twice as wide as anybody's shoulders, half a raven's mask, a live crow on it, a folded slip turning between her fingers. */
function corvaBody(p: Pix): void {
  const t = now(), b = Math.round(Math.sin(t * 1.3) * 0.6);
  // the collar behind the head, one feather over the next (no rim light on them: it made twigs of them)
  p.cloth = false; bitmap(-10, -40 + b, ['..bbb...........bbb..', '.bbbbbb......bbbbbbb.', 'bbbbbbbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbbbbbbbb', '.bbbbbbbbbbbbbbbbbbb.', '.bbbbbbbbbbbbbbbbbbb.', '..bbbbbbbbbbbbbbbbb..', '..bbbbbbbbbbbbbbbbb..', '..bbbbbbbbbbbbbbbbb..'], { b: F[2] });
  for (const [tx, ty] of [[-13, -40], [-10, -44], [-6, -46], [8, -46], [12, -43], [14, -38]] as const) feather(tx * 0.5, -31 + b, tx, ty + b); p.cloth = true;
  // the cloak: narrow, straight down, its hem in feathers
  for (let i = 0; i < 27; i++) { const w = 6 + i * 0.13, y = -29 + i + (i < 12 ? b : 0), x0 = Math.round(-w), n = Math.round(w * 2); px(x0, y, n, 1, F[1]); px(x0, y, 2, 1, F[0]); px(x0 + n - 3, y, 3, 1, F[2]); }
  for (let i = 0; i < 7; i++) { const x = -9 + i * 3, s = Math.round(Math.sin(t * 1.3 + i) * 0.7); px(x + s * 0.5, -4, 3, 3 + (i % 2), F[i % 3 ? 1 : 2]); px(x + 1, -4, 1, 2, PLUM); }
  for (const [x, y] of [[-5, -20], [-2, -15], [2, -19], [-4, -10], [3, -11]] as const) px(x, y, 1, 4, PLUM);
  // the shoulders: three rows of feathers hanging, twice as wide as she is
  for (const [y, w] of [[-31, 11], [-28, 13], [-25, 12]] as const) for (let x = -w; x <= w - 2; x += 3) { px(x, y + b, 3, 5, F[(x + 30) % 2 ? 1 : 2]); px(x, y + b, 1, 4, F[0]); px(x + 1, y + 4 + b, 1, 1, PLUM); }
  // the head: a pale chin, the half mask down to the nose, its beak
  px(-3, -39 + b, 7, 9, PALE); px(-3, -34 + b, 2, 4, PALE_D); px(0, -31 + b, 4, 1, PALE_D); bitmap(-5, -44 + b, ['..aaab...', '.aabbbb..', 'aabbbbbb.', 'abbbbbbb.', 'abbb.....', 'abb......', '.bb......'], { a: '#3a3650', b: '#1e1a30' });
  bitmap(-3, -40 + b, ['aabbbbb..', 'abWkbWkb.', 'bbbbbbbbb', '.cbbbbbbc', '......cbc', '.......c.'], { a: MASK[0], b: MASK[1], c: MASK[2], W: SLIP, k: INK }); px(1, -33 + b, 3, 1, WINE); px(1, -34 + b, 2, 1, '#5a1626');
  // the hand out of the cloak, a folded slip it keeps turning
  const u = Math.floor(t * 3) % 4; limb(5, -21 + b, 11, -19 + b, 4, 3, F); px(12, -20 + b, 3, 3, PALE); px(12, -18 + b, 3, 1, PALE_D); px(14, -25 + b, u % 2 ? 2 : 4, 5, SLIP); if (u % 2 === 0) px(16, -24 + b, 1, 4, '#c8b894');
}
/** The crow on her collar: once she has said something it cocks its head. */
function crow(): void {
  const t = now(), b = Math.round(Math.sin(t * 1.3) * 0.6), cocked = !speaks('corva') && (since('corva') < 1.1 || t % 7 > 6.2), y = -44 + b;
  px(-15, y + 2, 9, 5, INK); px(-14, y + 1, 6, 1, INK); limb(-15, y + 6, -19, y + 10, 3, 1, [F[1], INK, INK]); px(-14, y + 3, 5, 1, F[0]); px(-13, y + 5, 3, 1, PLUM); px(-11, y + 7, 1, 2, BEAK); px(-9, y + 7, 1, 2, BEAK);
  if (cocked) { px(-9, y - 1, 5, 5, INK); px(-6, y, 1, 2, SLIP); px(-5, y + 3, 2, 3, BEAK); } else { px(-9, y - 3, 5, 5, INK); px(-7, y - 2, 2, 1, SLIP); px(-4, y - 1, 4, 2, BEAK); }
}
function corva(x: number, y: number): void { g.save(); g.translate(x, y); figure(HER, (p) => { corvaBody(p); crow(); }, INK_LINE); g.restore(); }
const SITS = ['..k.........k...', 'k.kk.......kk.k.', 'kk.k.......k.kk.', 'kkkk.......kkkk.', 'k.kk.......kk.k.', '.kkk.......kkkk.', 'kkkkkkkkkkkkkkk.', '.kkkkkkkkkkkkk..', '..kkkkkkkkkkk...', '...kkkkkkkk.....', '...kkkkkkkk.....', '...kkkkkkkk.....', '...kkkkkkkk.....', '..kkkkkkkkkkkkk.', '..kkkkkkkkkkkkkk', '..kkkkkkkkkkkkkk', '..kkkkkkkkkkkkkk'], LOOKS = ['.....kkkk..', '....kkkkkk.', '....kkkkkk.', '....kkkkkkk', '....kkkkk..', '.....kkkk..'];
/** Her shadow, on the fence off to her left (its left end at `x`, the foot of the fence at `y`): sitting, one leg over the other, a foot swinging; the collar tells whose it is. It looks round to her when she speaks. */
export function drawHerShadow(x: number, y: number): void {
  const a = g.globalAlpha, swing = Math.round(Math.sin(now() * 1.9) * 1.5), X = Math.round(x), Y = y - 33, C = { k: '#0c0a18' }; g.globalAlpha = a * 0.85; // (each pixel once, or it shows through itself)
  bitmap(X, Y, SITS, C); bitmap(X + (speaks('corva') ? 0 : 3), Y, speaks('corva') ? LOOKS : LOOKS.map((r) => [...r].reverse().join('')), C); /* away from her, or round to her */ bitmap(X + 10, Y + 17, Array(11).fill('kkk') as string[], C); bitmap(X + 10, Y + 28, ['kkkkk'], C); bitmap(X + 14, Y + 17, Array(6).fill('kk') as string[], C); bitmap(X + 14 + swing, Y + 23, ['kkkkk'], C); g.globalAlpha = a;
}

/** 多萝西: washed-out cloth grey, a wood-brown leather mask, a yellow-green snake, plum stoppers. */
const CLOTH: Ramp = ['#9a988c', '#6d6e64', '#43463f'], APRON: Ramp = ['#cfc6b0', '#a89e8a', '#7a7262'], LEATHER: Ramp = ['#a47c54', '#76583a', '#4a3626'], SNAKE: Ramp = ['#b6e04a', '#7fa334', '#4c6420'], BRASS = '#d9b45c', GLASS = '#24343c', HERB = '#8a9a58';
/** 多萝西 (about 36, stout): a leather mask with a bird's beak and small round glasses on it, a live snake round her waist with its head over the back of her hand, spoons of every size on her apron. */
function dorothyBody(): void {
  const t = now(), b = Math.round(Math.sin(t * 1.5) * 0.6), feed = t % 6 > 4.9 ? 1 : 0, talk = speaks('dorothy') ? Math.round(Math.sin(t * 9) * 0.8) : 0;
  px(-6, -3, 5, 3, BOOT[1]); px(2, -3, 6, 3, BOOT[1]);
  // the robe, round as a bell
  for (let i = 0; i < 23; i++) { const y = -25 + i, w = 6 + Math.sin((i / 23) * 2.1) * 4.6, x0 = Math.round(-w), n = Math.round(w * 2) + 1, up = i < 9 ? b : 0; px(x0, y + up, n, 1, CLOTH[1]); px(x0, y + up, 2, 1, CLOTH[0]); px(x0 + n - 3, y + up, 3, 1, CLOTH[2]); }
  // the apron, its row of spoons from big to small
  px(-1, -22 + b, 9, 8, APRON[1]); px(-2, -11, 12, 9, APRON[1]); px(-1, -22 + b, 9, 1, APRON[0]); px(-2, -3, 12, 1, APRON[2]); for (const [x, l, r] of [[0, 6, 3], [4, 4, 3], [8, 3, 2]] as const) { px(x, -11, 1, l, IRON_D); px(x - 1, -11 + l - 2, r, r, IRON_D); px(x - 1, -11 + l - 2, r - 1, r - 1, '#eef0f4'); } // handles up, bowls down
  px(1, -20 + b, 2, 4, '#6e4a78'); px(1, -21 + b, 2, 1, '#c79a64'); px(5, -19 + b, 2, 3, '#6e4a78'); px(5, -20 + b, 2, 1, '#c79a64'); // two bottles in the bib
  // the snake: twice round the waist, then up along her arm
  for (const [y, w] of [[-15, 11], [-12, 11]] as const) { px(-w, y, w * 2, 3, SNAKE[1]); px(-w, y, w * 2, 1, SNAKE[0]); for (let x = -w + 2; x < w - 1; x += 4) px(x, y + 1, 2, 1, SNAKE[2]); }
  px(-13, -14, 2, 4, SNAKE[1]); limb(-12, -10, -15, -6 + Math.round(Math.sin(t * 2)), 2, 1, SNAKE);
  limb(6, -23 + b, 12, -18 + b, 5, 4, CLOTH); px(12, -19 + b, 4, 3, '#d8a078'); limb(10, -13, 16, -17 + b, 3, 3, SNAKE); const n = Math.round(Math.sin(t * 2.2)); bitmap(13, -23 + b + n, ['.aab.', 'aakbb', 'abbbb', '.bcc.'], { a: SNAKE[0], b: SNAKE[1], c: SNAKE[2], k: INK }); if (t % 1.7 < 0.25) px(18, -21 + b + n, 3, 1, '#c8303c');
  // the other hand, a sweet for the snake now and then
  if (feed) { limb(-5, -22 + b, 6, -23 + b, 4, 3, CLOTH); limb(6, -23 + b, 12, -26 + b, 3, 3, CLOTH); px(12, -28 + b, 3, 3, '#d8a078'); px(15, -27 + b, 2, 2, '#d8465a'); } else limb(-6, -22 + b, -8, -15 + b, 5, 4, CLOTH);
  // the hood, the mask, the glasses on its beak, the herbs in it
  bitmap(-8, -37 + b, ['...aaaaa....', '..aabbbbb...', '.aabbbbbbb..', 'aabbbbbbbb..', 'abbbbbbbbb..', 'abbbbbbbbb..', 'abbbbbbbbc..', 'abbbbbbbbc..', '.bbbbbbbc...', '.cbbbbbcc...', '..ccccccc...'], { a: CLOTH[0], b: CLOTH[1], c: CLOTH[2] });
  bitmap(-3, -34 + b + talk, ['.aaaaa.......', 'aabbbbb......', 'abbbbbbaa....', 'abbbbbbbbaa..', 'abbbbbbbbbbba', '.bbbbbbbbbbcc', '..cbbbbccccc.', '...cccc......'], { a: LEATHER[0], b: LEATHER[1], c: LEATHER[2] });
  for (const x of [-1, 4]) bitmap(x, -34 + b + talk, ['.BB.', 'BggB', 'BWgB', '.BB.'], { B: BRASS, g: GLASS, W: '#d8eef0' }); px(9, -28 + b + talk, 1, 2, HERB); px(7, -27 + b + talk, 1, 2, HERB);
}
function dorothy(x: number, y: number): void {
  g.save(); g.translate(x, y); figure(STOUT, dorothyBody, WARM_LINE); // crumbs of the herbs fall as she speaks
  if (speaks('dorothy')) for (let i = 0; i < 4; i++) { const u = (now() * 0.9 + i / 4) % 1; px(8 + ((i * 3) % 4) - Math.round(Math.sin(u * 7 + i)), -25 + Math.round(u * 24), 1, 1, i % 2 ? HERB : '#b6b27a'); } g.restore();
}

/** 艾薇: 猎绿, wood brown, a grey-white fur collar, mud. */
const GREEN: Ramp = ['#86a35c', '#4a6b3a', '#2c4228'], FUR: Ramp = ['#e6e0d4', '#b0a89e', '#746e6a'], BOW: Ramp = ['#c79a64', '#9a7044', '#5a3a22'], TAN = '#c08a62', TAN_D = '#8e5e42', MUD = '#4a3322', IRON = '#b9c0cc', IRON_D = '#6a707c', HIDE: Ramp = ['#8a6844', '#64482e', '#40301e'];
/** 艾薇 (about 41): two bars of mud across the face, a bow taller than anybody on her back with rabbit skins drying on its string, a ring of iron traps at her belt. `low`: down on one knee over some footprint. */
function ivyBody(low: boolean): void {
  const t = now(), b = Math.round(Math.sin(t * 1.6) * 0.6), d = low ? 11 : 0, Y = b + d, sw = Math.sin(t * 2.1);
  // the bow across her back, its string behind, the skins on it
  const bx = -9, top = -51 + d * 0.6, foot = low ? 0 : -1; for (let i = 0; i <= 24; i++) { const k = i / 24, x = bx - 8 * Math.sin(k * Math.PI), y = top + (foot - top) * k; px(x, y, 2, 3, i > 9 && i < 15 ? HIDE[1] : BOW[1]); px(x, y, 1, 3, BOW[0]); } px(bx + 1, top + 1, 1, foot - top - 1, '#cfc8cc');
  for (const [k, w] of [[0.14, 3], [0.38, 4], [0.66, 3]] as const) { const y = Math.round(top + (foot - top) * k), s = Math.round(sw * (w - 3)); px(bx - w + 1 + s, y, w + 2, 6, FUR[1]); px(bx - w + 1 + s, y, 1, 6, FUR[0]); px(bx - w + 2 + s, y + 6, 1, 3, FUR[1]); px(bx + 1 + s, y + 6, 1, 2, FUR[2]); px(bx + 2 + s, y, 1, 6, FUR[2]); }
  // legs
  if (low) { limb(-2, -10, -7, -3, 5, 4, HIDE); px(-11, -3, 6, 3, BOOT[1]); limb(3, -11, 8, -10, 5, 5, HIDE); limb(8, -10, 7, -2, 4, 4, HIDE); px(6, -3, 6, 3, BOOT[1]); }
  else { limb(-3, -14, -4, -3, 5, 4, HIDE); limb(3, -14, 4, -3, 5, 4, HIDE); px(-6, -3, 6, 3, BOOT[1]); px(2, -3, 6, 3, BOOT[1]); }
  // the jerkin; the ring of traps
  for (let i = 0; i < 17; i++) { const w = 6 + (i > 11 ? (i - 11) * 0.35 : 0); px(Math.round(-w), -29 + i + Y, Math.round(w * 2), 1, GREEN[1]); px(Math.round(-w), -29 + i + Y, 2, 1, GREEN[0]); px(Math.round(w) - 3, -29 + i + Y, 3, 1, GREEN[2]); }
  px(-7, -16 + Y, 14, 2, HIDE[2]); for (let i = 0; i < 4; i++) { const x = -8 + i * 4, y = -14 + Y + Math.round(Math.sin(t * 3 + i) * 0.6); bitmap(x, y, ['iii.', 'd.di', 'idid', '.ii.'], { i: IRON, d: IRON_D }); }
  // fur round the neck
  bitmap(-8, -32 + Y, ['..aabaabaab.....', '.aabbabbabbaab..', 'aabbabbbabbabbb.', '.bcbbcbbcbbcbbc.', '..c..c..c..c.c..'], { a: FUR[0], b: FUR[1], c: FUR[2] });
  // the head: down on the ground, or on your boots; two bars of mud
  const hx = low ? 3 : 1, hy = -40 + Y; px(hx - 3, hy, 7, 9, TAN); px(hx - 3, hy + 1, 2, 7, TAN_D); px(hx + 4, hy + 4, 1, 2, TAN); px(hx - 2, hy + 2, 7, 1, MUD); px(hx - 2, hy + 6, 6, 1, MUD); px(hx, hy + 4, 1, 1, INK); px(hx + 3, hy + 4, 1, 1, INK); px(hx + 1, hy + 8, 3, 1, TAN_D);
  bitmap(hx - 5, hy - 3, ['..aaabb...', '.aabbbbb..', 'aabbbbbbb.', 'abb....bb.', 'abb.......', 'ab........', 'ab........', 'bb........', '.bc.......'], { a: GREEN[0], b: GREEN[1], c: GREEN[2] });
  // hands: two fingers on the print, or thumbs in the belt
  if (low) { limb(4, -26 + Y, 11, -9, 4, 3, GREEN); limb(11, -9, 14, -3, 3, 2, [TAN, TAN, TAN_D]); px(14, -2, 2, 2, TAN); limb(-3, -26 + Y, 5, -11, 4, 3, GREEN); px(5, -12, 3, 3, TAN); }
  else { limb(5, -27 + Y, 9, -21 + Y, 4, 4, GREEN); limb(9, -21 + Y, 5, -16 + Y, 4, 3, GREEN); px(4, -17 + Y, 3, 3, TAN); }
}
/** She is down over the footprints till somebody comes up to her or she has something to say. */
const crouches = (): boolean => !!game.train && game.train.near !== 'ivy' && !speaks('ivy') && since('ivy') > 0.6 && game.mode !== 'pick';
function ivy(x: number, y: number): void { const low = crouches(); g.save(); g.translate(x, y); if (low) for (const [dx, dy] of [[13, 1], [19, -1], [25, 1]] as const) px(dx, dy, 3, 1, '#4a3a2c'); figure(low ? KNEELS : STANDS, () => ivyBody(low), INK_LINE); g.restore(); }

const HER = {}, STOUT = {}, STANDS = {}, KNEELS = {};
export const KNIFE_MASTERS: Record<string, (x: number, y: number) => void> = { corva, dorothy, ivy };
