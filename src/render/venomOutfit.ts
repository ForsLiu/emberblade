// What a 毒牙 wears (BACKLOG 288, docs/ART.md M10 落地·毒牙): the 刺客's close leathers in faded cloth grey, a hem of 毒黄绿; a grey rag over the red scarf; across the chest a strap with five small
// glass vials, green and violet by turns, one empty for as long as the skill it is for is not back; both 匕首 bent like a snake's teeth, a drop at the point.
import { game, save, W } from '../logic/state';
import { bitmap, INK_LINE, type Ramp } from './figure';
import { HAIR, LEATHER, LAMP_EDGE, IRON, type Dress } from './heroBody';
import { bust } from './faceKit';
import { g, px } from './gfx';
import { ball } from './heroOutfit';
import { limb } from './figure';
import { pose } from './swordCards';

/** 毒黄绿, 药紫 (docs/ART.md 颜色). */
export const TOXIN = '#b6e04a', VIOLET = '#c08ae0';
const TOXIN_DK = '#6f9430', GLASS = INK_LINE;
/** Faded cloth grey. */
const RAG: Ramp = ['#8b8a80', '#5f6058', '#383b3a'];
export const VENOM_DRESS: Dress = { coat: RAG, sleeve: RAG, legs: [RAG[1], RAG[2], RAG[2]], trim: LEATHER[0] };

/** One 匕首 along +x, as knifeOutfit.ts dagger: its blade bent like a tooth, 毒黄绿 along the hollow, a drop on the point. */
export function fangBlade(): void {
  px(-2, -1, 4, 2, LEATHER[1]); px(-3, -1, 1, 2, TOXIN_DK); px(2, -2, 1, 4, LAMP_EDGE);
  px(3, -1, 4, 2, IRON[0]); px(6, -2, 3, 2, IRON[0]); px(8, -3, 3, 2, IRON[0]); px(3, -1, 3, 1, HAIR[0]); px(6, -2, 2, 1, HAIR[0]); px(8, -3, 2, 1, HAIR[0]); px(3, 0, 4, 1, TOXIN_DK); px(7, -1, 2, 1, TOXIN); px(10, -4, 1, 2, HAIR[0]);
  px(11, -4, 1, 1, TOXIN); px(11, -3, 1, 1, TOXIN);
}

/** Which skill each vial is for, from the shoulder down. */
const FOR = ['fang', 'sand', 'acid', 'numbDart', 'rend'] as const;
/** How full each vial is, 0 to 1 (`own`: the hero's; anybody else's are all full). */
export function vials(own: boolean): number[] {
  const h = W.hero; return FOR.map((k) => { const s = W.D.skills[k] as { cd: number } | undefined, left = own && h ? h.cds[k] ?? 0 : 0; return left > 0 && s ? Math.max(0, 1 - left / s.cd) : 1; });
}
/** Over the chest: the strap from the far shoulder to the near hip with the vials on it, the rag's hem in 毒黄绿. */
export function venomFront(x: number, by: number, own: boolean): void {
  x = Math.round(x); for (let i = 0; i < 14; i++) px(x - 7 + i, -23 + by + Math.round(i * 0.6), 2, 2, LEATHER[1]);
  vials(own).forEach((k, i) => { const u = x - 8 + i * 3, v = -22 + by + Math.round(i * 1.6), c = i % 2 ? VIOLET : TOXIN; px(u, v, 4, 5, INK_LINE); px(u + 1, v, 2, 1, LAMP_EDGE); px(u + 1, v + 1, 2, 3, GLASS); const n = Math.round(3 * k); if (n) px(u + 1, v + 4 - n, 2, n, c); });
  px(x - 5, -13 + by, 11, 1, TOXIN_DK); for (let i = 0; i < 11; i += 2) px(x - 5 + i, -13 + by, 1, 2, TOXIN);
}
/** The grey rag over the scarf, round the neck and down one shoulder. */
export function rag(hx: number, hy: number): void { px(hx - 3, hy + 9, 11, 2, RAG[0]); px(hx - 4, hy + 10, 9, 2, RAG[1]); px(hx - 5, hy + 12, 5, 2, RAG[1]); px(hx - 5, hy + 14, 3, 1, RAG[2]); px(hx + 5, hy + 10, 3, 1, RAG[2]); }
/** Tucked up: the row of vials along the back. */
export function venomBall(blade: () => void = fangBlade): void {
  for (const [x, y, a] of [[8, 6, 0.5], [-8, -5, 3.5]] as const) { g.save(); g.translate(x, y); g.rotate(a); blade(); g.restore(); }
  ball(null, false, VENOM_DRESS); limb(-2, 0, 5, 3, 4, 4, RAG); for (let i = 0; i < 5; i++) { const a = 3.5 + i * 0.42; px(Math.cos(a) * 8 - 1, Math.sin(a) * 8 - 1, 3, 3, INK_LINE); px(Math.cos(a) * 8, Math.sin(a) * 8 - 1, 1, 3, i % 2 ? VIOLET : TOXIN); }
}

/** At rest he stands crooked, one shoulder down, the near point before his mouth (docs/ART.md 动作卡：毒牙). */
export const VENOM_IDLE = ['握11,-27 竖-0.55 倾4 沉4 扭0.4 腿7/-5 左竖2.3 左握-8,-15', '握11,-26 竖-0.50 倾4 沉5 扭0.4 腿7/-5 左竖2.3 左握-8,-14', '握10,-26 竖-0.46 倾5 沉5 扭0.3 腿7/-5 左竖2.34 左握-8,-14', '握11,-26 竖-0.50 倾4 沉5 扭0.4 腿7/-5 左竖2.3 左握-8,-14'].map((l) => pose(l));
/** Now and then he blows on the point: how far the breath is, 0 to 1; 0: not now. */
export const breath = (): number => { const t = game.atime % 3.4; return t < 0.5 ? t / 0.5 : 0; };
export function drawBreath(hx: number, hy: number): void {
  const u = breath(); if (!u || save.branch !== 'venom') return; const a = g.globalAlpha; g.globalAlpha = a * (1 - u);
  for (let i = 0; i < 4; i++) px(hx + 9 + u * (5 + i * 3), hy + 4 - i * 0.8 - u * 4, i % 2 ? 1 : 2, 1, i % 2 ? '#efe3c8' : TOXIN); g.globalAlpha = a;
}

/** The 对话头像: a rag's collar; over the scarf a grey cloth, a small green vial behind the ear. */
export function venomBust(): void { bust(RAG); px(4, 20, 3, 1, TOXIN_DK); px(17, 20, 4, 1, TOXIN_DK); }
export function venomRag(): void {
  bitmap(3, 16, ['..aaaaaaaaaaab..', '.aabbbbbbbbbbbc.', 'aabbbbbbbbbbbcc.', '.bbbccbbbbbccc..', '..bbbb.ccccc....', '..bbb...........', '...b............'], { a: RAG[0], b: RAG[1], c: RAG[2] });
  bitmap(3, 8, ['.k.', 'kLk', 'kGk', 'kGk', '.k.'], { k: INK_LINE, L: LAMP_EDGE, G: TOXIN });
}
