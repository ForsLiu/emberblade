// Story props (BACKLOG 26, docs/ART.md 物件): grey statues of 布鲁诺, 蒂莉 and 艾米 (BACKLOG 109) (the person's silhouette in statue grey,
// thin cold cyan veins, a faint dark-gold glow in the chest), lighting (特效·点亮: colour flows back from the side that was
// hit, grey flakes fall), the lit person walking out, the brass lock pillar and the seat. `sx, sy` is the foot.
import { DARK_GOLD, LAMP_ORANGE } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { STATUE_GREY, seatProgress } from '../logic/props';
import type { Mon } from '../logic/types';
import { g, px, ell, tinted } from './gfx';
import { glow } from './scenePix';
import { drawPlan } from './harold';
import { drawGateProp } from './gate';
import { drawMaster } from './train';
import { drawYardProp } from './gunYard';
import { drawWandProp } from './wandYard';
import { drawKai } from './knifeYard'; import { drawGodwinProp } from './shieldYard';
import { drawThroneKing } from './king';

/** Night cyan for the veins (docs/ART.md 冷青), brass (黄铜色). */
const CYAN = '#5fd0e0', BRASS = '#c9a24a', BRASS_DARK = '#8a6a2a';

type Pal = Record<string, string>;
/** The same keys in statue greys: light parts a little lighter, dark parts darker. */
function greyed(p: Pal): Pal {
  const o: Pal = {};
  for (const k in p) o[k] = k.endsWith('D') ? '#6c6e78' : k.endsWith('L') ? '#a4a6b0' : STATUE_GREY;
  return o;
}

const BRUNO: Pal = { skin: '#d9a27a', skinD: '#b07a58', beardD: '#5a3a22', shirt: '#7a6a58', apron: '#6b4426', apronD: '#4a2e1a', legs: '#3a2e26', boots: '#241a14', hammer: '#9aa0a8', handle: '#6b4a2e', grinL: '#ffffff' };
const TILLY: Pal = { skin: '#e8b48c', hairD: '#8a4a2a', dress: '#4f6a9a', dressD: '#34486e', legs: '#3a3040', rack: '#6b4a2e', rackD: '#4a321e', bagA: '#d86a8a', bagB: '#8ac8a0', lamp: LAMP_ORANGE, toothL: '#ffffff' };

/** Step bob for walking (`walk` true), else standing still. */
const stride = (e: Mon, walk: boolean): number => (walk ? Math.sin(e.anim * 10) * 2 : 0);

/** 布鲁诺 (36): bald, bushy beard, leather apron, one huge arm and one thin arm, a comically small hammer, a proud grin. */
function bruno(c: Pal, e: Mon, x: number, y: number, walk: boolean): void {
  const s = stride(e, walk);
  px(x - 5, y - 10, 4, 10 + Math.min(0, s), c.legs); px(x + 1, y - 10, 4, 10 - Math.max(0, s), c.legs);
  px(x - 6 + s, y - 2, 5, 2, c.boots); px(x + 1 - s, y - 2, 5, 2, c.boots);
  px(x - 7, y - 24, 14, 14, c.shirt); px(x - 6, y - 22, 12, 13, c.apron); px(x - 6, y - 12, 12, 2, c.apronD);
  // the thin arm behind, the huge arm in front holding the tiny hammer
  px(x - 9, y - 22, 2, 10, c.skinD);
  ell(x + 8, y - 18, 4, 6, c.skin); ell(x + 9, y - 12, 3, 3, c.skinD);
  px(x + 11, y - 15, 1, 5, c.handle); px(x + 10, y - 16, 3, 2, c.hammer);
  ell(x, y - 29, 5, 5, c.skin); px(x - 4, y - 28, 8, 1, c.skinD);
  ell(x, y - 25, 5, 3, c.beardD); px(x - 2, y - 27, 4, 1, c.grinL);
  px(x + 2, y - 31, 1, 1, c.beardD);
}

/** 蒂莉 (24): a little girl with a rack taller than herself on her back, candy bags and tiny lanterns, a missing front tooth. */
function tilly(c: Pal, e: Mon, x: number, y: number, walk: boolean): void {
  const s = stride(e, walk);
  // the rack on her back (behind her), taller than she is
  px(x - 8, y - 32, 2, 30, c.rack); px(x - 1, y - 32, 2, 30, c.rack); px(x - 8, y - 32, 9, 2, c.rack); px(x - 8, y - 22, 9, 1, c.rackD);
  px(x - 10, y - 30, 3, 4, c.bagA); px(x + 1, y - 29, 3, 4, c.bagB); px(x - 10, y - 20, 3, 4, c.bagB);
  px(x + 1, y - 34, 2, 3, c.lamp); px(x - 9, y - 35, 2, 3, c.lamp);
  px(x - 3, y - 6, 2, 6 + Math.min(0, s), c.legs); px(x + 1, y - 6, 2, 6 - Math.max(0, s), c.legs);
  px(x - 4, y - 15, 8, 9, c.dress); px(x - 4, y - 8, 8, 2, c.dressD);
  px(x + 3, y - 14, 2, 6, c.skin);
  ell(x, y - 19, 4, 4, c.skin); px(x - 4, y - 23, 8, 3, c.hairD); px(x - 5, y - 21, 2, 5, c.hairD);
  px(x - 1, y - 17, 1, 1, c.toothL); px(x + 1, y - 17, 1, 1, c.toothL);
}

const AMY: Pal = { skin: '#e8b48c', hairD: '#6a4428', robe: '#3c4a8a', robeD: '#2a3466', cap: '#4a5aa0', capD: '#2e3a70', ink: '#1a1a2a', book: '#8a3a2a', bookL: '#d8c8a0', book2: '#3a6a4a', legs: '#2e2a3a' };

/** 艾米 (32, docs/ART.md 人物): a girl in an apprentice's robe and a crooked pointed cap, hugging a stack of books, ink-stained sleeves. */
function amy(c: Pal, e: Mon, x: number, y: number, walk: boolean): void {
  const s = stride(e, walk);
  px(x - 3, y - 6, 2, 6 + Math.min(0, s), c.legs); px(x + 1, y - 6, 2, 6 - Math.max(0, s), c.legs);
  px(x - 5, y - 19, 10, 14, c.robe); px(x - 5, y - 7, 10, 2, c.robeD);
  // the stack of books hugged to her chest, the sleeves around it with ink on the cuffs
  px(x - 1, y - 17, 8, 3, c.book); px(x, y - 14, 7, 3, c.book2); px(x - 1, y - 11, 8, 3, c.book);
  px(x - 1, y - 16, 8, 1, c.bookL); px(x, y - 13, 7, 1, c.bookL); px(x - 1, y - 10, 8, 1, c.bookL);
  px(x - 3, y - 15, 4, 3, c.robeD); px(x + 6, y - 15, 2, 4, c.robeD); px(x - 3, y - 13, 2, 1, c.ink); px(x + 6, y - 12, 2, 1, c.ink);
  ell(x, y - 23, 4, 4, c.skin); px(x - 4, y - 25, 2, 6, c.hairD); px(x + 2, y - 24, 2, 3, c.hairD); px(x + 1, y - 23, 1, 1, c.ink);
  // the crooked pointed cap, tipped to one side
  px(x - 5, y - 27, 10, 2, c.capD); px(x - 3, y - 30, 6, 3, c.cap); px(x - 1, y - 32, 4, 2, c.cap); px(x + 2, y - 33, 3, 1, c.cap);
}

/** Anyone else (a captive without a drawing yet): a plain silhouette. */
function someone(c: Pal, e: Mon, x: number, y: number): void {
  px(x - 4, y - e.h, 8, e.h, c.body ?? STATUE_GREY);
}

const PEOPLE: Record<string, { pal: Pal; draw: (c: Pal, e: Mon, x: number, y: number, walk: boolean) => void }> = { bruno: { pal: BRUNO, draw: bruno }, tilly: { pal: TILLY, draw: tilly }, amy: { pal: AMY, draw: amy } };

/** `drawLitPerson` knows them. */
export const litPerson = (who: string): boolean => who in PEOPLE;
/** 布鲁诺 or 蒂莉 alive and standing, foot at x, y, facing `face` (the 落星镇 picture, BACKLOG 27). */
export function drawLitPerson(who: string, x: number, y: number, face: number): boolean {
  const P = PEOPLE[who]; if (!P) return false;
  g.save(); g.translate(x, 0); g.scale(face, 1); g.translate(-x, 0); P.draw(P.pal, { anim: 0 } as Mon, x, y, false); g.restore();
  return true;
}

/** Cold cyan veins and the faint dark-gold glow in the chest of a statue; both brighten with each hit so far. */
function veins(e: Mon, x: number, y: number): void {
  const h = e.h, k = e.prop!.hits;
  g.globalAlpha = Math.min(1, 0.55 + 0.2 * k);
  px(x - 3, y - h * 0.75, 1, 4, CYAN); px(x - 2, y - h * 0.62, 2, 1, CYAN); px(x + 2, y - h * 0.55, 1, 5, CYAN);
  px(x - 4, y - h * 0.35, 1, 4, CYAN); px(x + 1, y - h * 0.2, 1, 3, CYAN);
  g.globalAlpha = Math.min(1, 0.45 + 0.2 * k + 0.2 * Math.sin(game.atime * 3));
  ell(x, y - h * 0.62, 2.5, 2.5, DARK_GOLD);
  g.globalAlpha = 1;
}

/** A person: grey statue (`idle`), lighting (`lit`: colour sweeps in from the side hit), or alive and walking out. */
function person(e: Mon, sx: number, sy: number): void {
  const p = e.prop!, P = PEOPLE[p.who];
  const draw = (c: Pal, walk: boolean): void => { g.save(); g.translate(sx, 0); g.scale(e.face, 1); g.translate(-sx, 0); if (P) P.draw(c, e, sx, sy, walk); else someone(c, e, sx, sy); g.restore(); };
  const grey = P ? greyed(P.pal) : { body: STATUE_GREY }, alive = P ? P.pal : { body: '#9a7a5a' };
  if (e.state === 'idle' && p.kind === 'statue') { draw(grey, false); veins(e, sx, sy); return; }
  if (e.state === 'lit') {
    const u = clamp(e.st / Math.max(0.01, W.D.props.light), 0, 1), W2 = e.w + 24, edge = sx + p.side * (W2 / 2 - W2 * u);
    draw(alive, false);
    g.save(); g.beginPath();
    if (p.side < 0) g.rect(edge, sy - e.h - 20, 200, e.h + 24); else g.rect(edge - 200, sy - e.h - 20, 200, e.h + 24);
    g.clip(); draw(grey, false); g.restore();
    return;
  }
  draw(alive, e.state === 'leave');
}

/** The brass lock pillar in front of the cage (docs/ART.md 物件·铁笼): standing, or smashed to a stump. */
function lock(e: Mon, sx: number, sy: number): void {
  const h = e.h, w = e.w;
  px(sx - w / 2 - 2, sy - 3, w + 4, 3, BRASS_DARK);
  if (e.state === 'broken') { px(sx - w / 2, sy - 8, w, 5, BRASS_DARK); px(sx - w / 2 + 1, sy - 8, w - 2, 2, BRASS); return; }
  px(sx - w / 2, sy - h, w, h - 3, BRASS); px(sx - w / 2, sy - h, 2, h - 3, '#e0c070'); px(sx + w / 2 - 2, sy - h, 2, h - 3, BRASS_DARK);
  const cracks = e.prop!.hits;
  for (let i = 0; i < cracks; i++) px(sx - 2 + i * 2, sy - h * (0.3 + i * 0.2), 3, 1, '#3a2a14');
  g.strokeStyle = BRASS_DARK; g.lineWidth = 1; g.beginPath(); g.arc(sx, sy - h - 3, 4, 0, Math.PI * 2); g.stroke();
}

/** The seat of honour (docs/ART.md 物件·长桌和上座): a high-backed chair, wine-red cushion, a brass gear crest. */
function seat(e: Mon, sx: number, sy: number): void {
  const w = e.w, h = e.h, l = Math.round(sx - w / 2), t = sy - h, [W0, W1, W2] = ['#9a6a42', '#6a4228', '#3e2417'], [G0, G1] = ['#e0c070', BRASS];
  // empty, but the lamps still fall on it: a faint pool of brass light, gilt edges, the wine velvet worn bright
  if (!tinted() && !game.well) glow(sx, sy - h * 0.55, 30, '201,162,74', 0.2);
  px(l + 3, sy - 3, 2, 3, W2); px(l + w - 3, sy - 3, 2, 3, W2); // the far legs
  px(l, t + 2, 4, h - 2, W1); px(l, t + 2, 1, h - 2, W0); px(l + 4, t + 2, 1, h - 12, W2); px(l + 5, t + 5, 3, h - 17, '#a83a4a'); px(l + 5, t + 5, 1, h - 17, '#c85a62'); px(l + 8, t + 6, 1, h - 18, '#5a1624'); // the back, padded
  px(l - 1, t, w * 0.5 + 1, 3, W1); px(l - 1, t, w * 0.5 + 1, 1, G0); px(l, t - 3, 3, 3, G1); px(l, t - 3, 1, 2, G0); // its top rail and finial
  px(l + 1, sy - 12, w - 1, 4, '#a83a4a'); px(l + 1, sy - 12, w - 1, 1, '#c85a62'); px(l + 1, sy - 8, w, 2, G1); px(l + 1, sy - 8, w, 1, G0); px(l, sy - 6, w + 1, 2, W1); // the seat, its brass band
  px(l + w - 3, sy - 6, 3, 6, W1); px(l + w - 3, sy - 6, 1, 6, W0); px(l + 6, sy - 18, w - 6, 2, W0); px(l + 6, sy - 16, w - 6, 1, W2); px(l + w - 3, sy - 16, 2, 4, W1); px(l + w - 1, sy - 19, 2, 3, G1); // front leg, arm rest
  const cy = t + 9; for (let i = 0; i < 8; i++) px(Math.round(l + 4 + Math.cos(i * Math.PI / 4) * 5) - 1, Math.round(cy + Math.sin(i * Math.PI / 4) * 5) - 1, 2, 2, G1); ell(l + 4, cy, 4.5, 4.5, G1); ell(l + 3.5, cy - 0.5, 3, 3, G0); ell(l + 4, cy, 1.5, 1.5, W2); // the guild's gear
  // sitting down fills a brass ring on the floor in front of the chair in props.json `sit` s (BACKLOG 54)
  const k = seatProgress(e);
  if (k > 0) {
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(40,30,20,.6)'; g.beginPath(); g.ellipse(sx, sy + 2, 16, 6, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = BRASS; g.beginPath(); g.ellipse(sx, sy + 2, 16, 6, 0, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke();
  }
}

/** Draws prop `e` with its foot at `sx, sy`. */
export function drawProp(e: Mon, sx: number, sy: number): void {
  const k = e.prop?.kind;
  if (drawGateProp(e, sx, sy) || drawYardProp(e, sx, sy) || drawWandProp(e, sx, sy) || drawKai(e, sx, sy) || drawGodwinProp(e, sx, sy) || drawMaster(e, sx, sy)) return;
  if (e.prop?.throne) { drawThroneKing(e, sx, sy); return; } // 奥德里克国王 on his throne (BACKLOG 111)
  if (k === 'lock') lock(e, sx, sy); else if (k === 'seat') seat(e, sx, sy); else if (k === 'plan') drawPlan(sx, sy, e.state === 'idle'); else if (k) person(e, sx, sy);
}
