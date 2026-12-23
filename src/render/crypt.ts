// What stands in 审判庭地牢's rooms (BACKLOG 111; the rooms themselves: render/placeCrypt.ts, BACKLOG 181): the 刑台 on the
// right of the boss room (docs/ART.md 物件·刑台: a black iron platform, three steps, a post, two small reliquaries leaking
// cold cyan; drawn whether or not 玛格 is still bound on it, a broken chain hanging from the post once she is gone), 玛格
// bound to the post, and the chapel's throne (render/king.ts). All drawn behind everyone.
import { VW } from '../logic/consts';
import { game, W } from '../logic/state';
import { scaffoldX } from '../logic/victor';
import { g, px, ell } from './gfx';
import { drawThrone } from './king';

const IRON = '#3a3c46', IRON_L = '#6a6e78', IRON_D = '#24252e', LINK = '#6a6e78', CYAN = '#5fd0e0';
/** This dungeon is 审判庭地牢 (its boss is 维克多). */
const inCrypt = (): boolean => !game.dojo && W.D.dungeons[game.dungeon]?.boss === 'victor';
/** One reliquary: an iron box `w` × `h` with cold cyan leaking from its seams. */
function relic(x: number, y: number, w: number, h: number): void {
  px(x - w / 2, y - h, w, h, IRON); px(x - w / 2, y - h, w, 2, IRON_L); px(x - w / 2, y - 2, w, 2, IRON_D);
  px(x - w / 2 + 1, y - h + 3, w - 2, 1, CYAN); px(x - 1, y - h / 2, 1, h / 2 - 2, CYAN);
  g.globalAlpha = 0.1; ell(x, y - h / 2, w * 0.75, h * 0.65, CYAN); g.globalAlpha = 1;
}

/** Chain links hanging from (x, y0) down to y1. */
function hang(x: number, y0: number, y1: number): void { for (let y = y0; y < y1; y += 3) px(x - 1, y, 2, 2, (y / 3) % 2 ? LINK : IRON_L); }

/** What stands on the crypt's floor, behind everyone: the 刑台 in the boss room, the throne in the chapel. */
export function drawCrypt(cam: number): void { if (inCrypt()) { drawScaffold(cam); drawThrone(cam); } }

/** The 刑台 (docs/ART.md 物件·刑台, data props.json `scaffold` [w, h], its deck `deck` px up): steps on the left, the post in the middle of the deck. */
function drawScaffold(cam: number): void {
  const sx0 = scaffoldX(); if (sx0 === null) return;
  const P = W.D.props, [w, h] = P.scaffold, d = P.deck, x = Math.round(sx0 - cam), y = Math.round(W.D.props.y), l = x - w / 2;
  if (x < -60 || x > VW + 60) return;
  // the post (behind the person bound to it), a short crossbar on top
  px(x - 2, y - h, 4, h - d, IRON); px(x - 2, y - h, 1, h - d, IRON_L); px(x - 6, y - h, 12, 3, IRON_L); px(x - 6, y - h + 3, 12, 1, IRON_D);
  // chains hanging from the post: around 玛格 while she is bound (drawBoundMag), a broken length once she is gone
  const bound = W.ents.some((e) => e.prop?.scaffold && e.state === 'idle');
  if (!bound) { hang(x + 3, y - h + 8, y - d - 18); px(x + 2, y - d - 18, 3, 2, IRON_L); px(x + 4, y - d - 16, 2, 1, LINK); }
  // the deck and the iron skirt under it, struts and rivets
  const dl = l + 16;
  px(dl, y - d - 2, x + w / 2 - dl, 4, IRON_L); px(dl, y - d + 2, x + w / 2 - dl, d - 2, IRON_D);
  for (let i = 0; i < 4; i++) { const xx = dl + 2 + i * (x + w / 2 - dl - 6) / 3; px(xx, y - d + 2, 3, d - 2, IRON); px(xx + 1, y - d + 4, 1, 1, IRON_L); }
  g.strokeStyle = IRON; g.lineWidth = 1; g.beginPath(); g.moveTo(dl + 3, y - d + 3); g.lineTo(x + w / 2 - 3, y - 1); g.moveTo(dl + 3, y - 1); g.lineTo(x + w / 2 - 3, y - d + 3); g.stroke();
  // three steps up on the left
  for (let i = 0; i < 3; i++) { const sw = 6, st = (d / 3) * (i + 1); px(l + i * sw - 2, y - st, sw + 2, st, IRON_D); px(l + i * sw - 2, y - st, sw + 2, 1, IRON_L); }
  // two small reliquaries hung on chains from the deck's lip, leaking cold cyan
  for (const rx of [dl + 4, x + w / 2 - 4]) { hang(rx, y - d + 2, y - d + 6); relic(rx, y - d + 14, 6, 8); }
}

/** 玛格's colours (render/townPeople.ts mag): grey braid, red scarf, patched coat, brass clockwork arm. */
const MAG = { legs: '#3a3040', boot: '#241a14', coat: '#5a4a3a', coatD: '#4a3a2c', patch: '#7a6048', braid: '#9a9aa4', hair: '#a8a8b2', scarf: '#e8551f', skin: '#d9a27a', brass: '#c9a24a', brassD: '#8a6a2a' };

/** 玛格 bound standing to the 刑台's post (foot at x, y on the deck, facing the room on the left): arms pulled back round the post, chains across her chest and knees. */
export function drawBoundMag(x: number, y: number): void {
  const c = MAG;
  // arms pulled back behind the post (the brass one shows)
  px(x + 3, y - 26, 3, 10, c.brass); px(x + 3, y - 22, 3, 1, c.brassD);
  px(x - 6, y - 12, 5, 12, c.legs); px(x + 1, y - 12, 5, 12, c.legs); px(x - 7, y - 2, 6, 2, c.boot); px(x + 1, y - 2, 6, 2, c.boot);
  px(x - 9, y - 27, 18, 16, c.coat); px(x - 9, y - 13, 18, 2, c.coatD); px(x + 2, y - 21, 4, 4, c.patch);
  px(x + 5, y - 30, 3, 14, c.braid); px(x + 5, y - 17, 3, 2, c.scarf);
  // head a little bowed, toward the room
  ell(x - 1, y - 30, 5, 5, c.skin); px(x - 6, y - 35, 10, 3, c.hair); px(x - 4, y - 31, 1, 1, '#2a1a14');
  px(x - 7, y - 26, 14, 3, c.scarf);
  // the chains: across her chest and her knees, round to the post behind her
  for (const cy of [y - 21, y - 8]) for (let i = -9; i < 10; i += 3) px(x + i, cy + ((i + 9) % 6 ? 0 : 1), 2, 2, i % 2 ? LINK : IRON_L);
}
