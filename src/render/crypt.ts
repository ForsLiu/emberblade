// 审判庭地牢 (docs/ART.md 第二章的房间, BACKLOG 111): the crypts under the cathedral: stone arches over burial niches on
// the wall, a floor of black slabs. The boss room: the 刑台 on the right (物件·刑台: a black iron platform, three steps, a
// post, two small reliquaries leaking cold cyan; drawn whether or not 玛格 is still bound on it, a broken chain hanging
// from the post once she is gone) and a row of reliquaries on the wall behind it. The sealed chapel (its room with the
// throne): one step darker than the others, cobwebs, half-burnt candles, a rose window cracked at one corner, and no
// light of any kind leading to the king. Also 玛格 bound to the post. All drawn behind everyone.
import { propRoom } from '../logic/rooms';
import { VW, VH, ROOM, LAMP_ORANGE } from '../logic/consts';
import { game, W } from '../logic/state';
import { scaffoldX } from '../logic/victor';
import { g, px, ell } from './gfx';
import { drawThrone } from './king';

const STONE = '#2c2636', STONE_L = '#3e3649', STONE_D = '#18141e', NICHE = '#0b0910', BONE = '#8e887a', SLAB = '#0f0d14', SLAB_L = '#1d1a24';
const IRON = '#3a3c46', IRON_L = '#6a6e78', IRON_D = '#24252e', LINK = '#6a6e78', CYAN = '#5fd0e0';
/** The wall scrolls at this share of the camera (render/background.ts PAR). */
const PAR = 0.6;

/** This dungeon is 审判庭地牢 (its boss is 维克多). */
const inCrypt = (): boolean => !game.dojo && W.D.dungeons[game.dungeon]?.boss === 'victor';
/** The current room is the sealed chapel (it holds the throne). */
const inChapel = (): boolean => !!W.D.dungeons[game.dungeon]?.props?.some((p) => p.room === propRoom() && p.throne);

/** A pointed stone arch over a dark niche, `w` wide, its foot on the floor line at x. */
function arch(x: number, w: number, top: number): void {
  const y = ROOM.top - 2, h = y - top;
  px(x - w / 2 - 4, top + 8, w + 8, h - 8, STONE); px(x - w / 2 - 4, top + 8, 2, h - 8, STONE_L);
  g.fillStyle = STONE; g.beginPath(); g.moveTo(x - w / 2 - 4, top + 10); g.lineTo(x, top - 6); g.lineTo(x + w / 2 + 4, top + 10); g.fill();
  px(x - w / 2, top + 12, w, h - 12, NICHE);
  g.fillStyle = NICHE; g.beginPath(); g.moveTo(x - w / 2, top + 13); g.lineTo(x, top + 1); g.lineTo(x + w / 2, top + 13); g.fill();
  // stacked bones and a skull on the niche's shelf
  const sh = top + h * 0.55;
  px(x - w / 2, sh, w, 2, STONE_D);
  for (let i = 0; i < 4; i++) px(x - w / 2 + 3 + i * (w - 6) / 4, sh - 2, (w - 6) / 4 - 1, 2, BONE);
  ell(x, sh - 5, 3, 3, BONE); px(x - 2, sh - 5, 1, 1, NICHE); px(x + 1, sh - 5, 1, 1, NICHE);
}

/** One reliquary: an iron box `w` × `h` with cold cyan leaking from its seams. */
function relic(x: number, y: number, w: number, h: number): void {
  px(x - w / 2, y - h, w, h, IRON); px(x - w / 2, y - h, w, 2, IRON_L); px(x - w / 2, y - 2, w, 2, IRON_D);
  px(x - w / 2 + 1, y - h + 3, w - 2, 1, CYAN); px(x - 1, y - h / 2, 1, h / 2 - 2, CYAN);
  g.globalAlpha = 0.1; ell(x, y - h / 2, w * 0.75, h * 0.65, CYAN); g.globalAlpha = 1;
}

/** Chain links hanging from (x, y0) down to y1. */
function hang(x: number, y0: number, y1: number): void { for (let y = y0; y < y1; y += 3) px(x - 1, y, 2, 2, (y / 3) % 2 ? LINK : IRON_L); }

/** The wall's arches (with the wall's parallax), the black slab floor, and the chapel's or boss room's own things. */
export function drawCrypt(cam: number): void {
  if (!inCrypt()) return;
  const wx = Math.round(cam * PAR);
  // stone arches over burial niches, over the wall's banners (render/background.ts hangs one between each pair of torches)
  for (let b = 175; b - wx < VW + 60; b += 210) if (b - wx > -60) arch(b - wx, 30, 40);
  // the black slabs: dark over the floor, a grid of seams
  const fy = ROOM.top - 4;
  g.globalAlpha = 0.6; px(0, fy, VW, VH - fy, SLAB); g.globalAlpha = 1;
  const rows = [ROOM.top + 4, ROOM.top + 14, ROOM.top + 28, ROOM.top + 46, ROOM.top + 68, VH];
  for (let i = 0; i < rows.length - 1; i++) {
    px(0, rows[i], VW, 1, SLAB_L);
    const tw = 34 + i * 10, off = (i % 2) * tw / 2;
    for (let x = -((cam + off) % tw); x < VW; x += tw) px(x, rows[i] + 1, 1, rows[i + 1] - rows[i] - 1, SLAB_L);
  }
  if (inChapel()) chapel(cam, wx);
  relicWall(cam); drawScaffold(cam); drawThrone(cam);
}

/** The sealed chapel: one step darker; cobwebs in the corners of the arches; half-burnt candles spread evenly; a rose window cracked at a corner, unlit. */
function chapel(cam: number, wx: number): void {
  g.globalAlpha = 0.38; px(0, 0, VW, VH, '#05040a'); g.globalAlpha = 1;
  // the rose window up on the wall (off to one side of the room, never over the throne), dark glass, a corner broken out
  const rx = 330 - wx, ry = 62;
  if (rx > -50 && rx < VW + 50) {
    ell(rx, ry, 26, 26, STONE_L); ell(rx, ry, 22, 22, '#1a1426');
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.strokeStyle = STONE_L; g.lineWidth = 2; g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx + Math.cos(a) * 22, ry + Math.sin(a) * 22); g.stroke(); }
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; ell(rx + Math.cos(a) * 14, ry + Math.sin(a) * 14, 4, 4, i % 2 ? '#2e1a2a' : '#1e2236'); }
    ell(rx, ry, 5, 5, STONE_L);
    // the broken corner: a jagged hole to the black outside
    g.fillStyle = NICHE; g.beginPath(); g.moveTo(rx + 8, ry - 20); g.lineTo(rx + 22, ry - 8); g.lineTo(rx + 13, ry - 9); g.lineTo(rx + 15, ry - 14); g.lineTo(rx + 9, ry - 13); g.fill();
  }
  // cobwebs: pale thin threads across the arches' upper corners
  g.strokeStyle = 'rgba(160,160,172,.35)'; g.lineWidth = 1;
  for (let b = 175; b - wx < VW + 60; b += 210) {
    const x = b - wx; if (x < -60) continue;
    for (const s of [-1, 1]) { const cx = x + s * 19, cy = 40; g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(cx, cy); g.lineTo(cx - s * (6 + i * 3), cy + 4 + i * 5); } g.moveTo(cx - s * 5, cy + 4); g.quadraticCurveTo(cx - s * 7, cy + 10, cx - s * 3, cy + 14); g.moveTo(cx - s * 10, cy + 8); g.quadraticCurveTo(cx - s * 12, cy + 16, cx - s * 5, cy + 20); g.stroke(); }
  }
  // half-burnt candles along the back of the floor, evenly through the room (none lights the throne's way)
  for (const x0 of [90, 250, 420, 780, 950]) {
    const x = Math.round(x0 - cam); if (x < -10 || x > VW + 10) continue;
    for (const [dx, hh] of [[-4, 7], [0, 4], [4, 9]]) {
      const y = ROOM.top + 2;
      px(x + dx - 1, y - hh, 3, hh, '#b8ae98'); px(x + dx - 1, y - hh, 1, hh, '#8a8270'); px(x + dx - 1, y - 1, 3, 1, '#6a6458');
      if (dx !== 0) { px(x + dx, y - hh - 3, 1, 3, LAMP_ORANGE); px(x + dx, y - hh - 1, 1, 1, '#ffd9a0'); } // one long since out
    }
  }
}

/** A row of reliquaries hung on the wall behind the 刑台 (boss room only). */
function relicWall(cam: number): void {
  const sx = scaffoldX(); if (sx === null) return;
  const x = Math.round(sx - cam), y = ROOM.top - 56;
  if (x < -120 || x > VW + 120) return;
  px(x - 88, y + 2, 176, 3, IRON_D); px(x - 88, y + 2, 176, 1, IRON_L);
  for (let i = -3; i <= 3; i++) { relic(x + i * 25, y + 2, 12, 14 + (i % 2 ? 2 : 0)); hang(x + i * 25 + 12, y + 5, y + 18 + (i & 1) * 8); }
}

/** The 刑台 (docs/ART.md 物件·刑台, data props.json `scaffold` [w, h], its deck `deck` px up): steps on the left, the post in the middle of the deck. */
export function drawScaffold(cam: number): void {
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
