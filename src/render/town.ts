// Menu backdrops (BACKLOG 27): the title's picture (183b), the 落星镇 picture with its people and the guide bubble, or
// the quiet night sky behind the chapter ends; behind an ending of 终幕 and the credits, that ending's last picture.
import { game, save } from '../logic/state';
import { patrolX, townView } from '../logic/town';
import { W } from '../logic/state';
import { drawSky, drawTown, windowCount } from './townScene';
import { drawEndPicture } from './endingShow';
import { drawTitle } from './titleScene';
import { drawStreetDragon } from './dragon';
import { drawTownsfolk } from './townPeople';

/** What the town picture shows (tests): people drawn with their x, the window tier and lit windows, the guide line and its speaker's x. */
export const townInfo = {
  cur: null as null | { people: { id: string; x: number }[]; lit: number; tier: number; windows: { total: number; lit: number }; guide: { key: string; who: string; text: string }; talk: { key: string; who: string; text: string } | null; guideX: number; fit: boolean; dragon: boolean },
};

/** Head height above the foot for the guide bubble, per speaker. */
const HEAD: Record<string, number> = { mag: 46, pip: 32 };

/** Draws the backdrop into the world buffer; returns where the guide bubble points (buffer px) or null. */
export function drawBackdrop(): { x: number; y: number } | null {
  if (game.backdrop === 'demo') { drawTitle(); townInfo.cur = null; return null; }
  if (game.backdrop === 'sky') { if (game.skyEnd) drawEndPicture(game.skyEnd); else drawSky(); townInfo.cur = null; return null; }
  const v = townView(save), y = W.D.town.y;
  drawTown(v.windows);
  // 赛琳娜's dragon asleep on the street at her feet, drawn before the people (BACKLOG 118, docs/ART.md 赛琳娜的龙)
  const dx = v.people.find((p) => p.dragon !== undefined)?.dragon, dragon = dx !== undefined; if (dragon) drawStreetDragon(dx, y);
  const drawn: { id: string; x: number }[] = [];
  // 老霍克 is drawn last so he walks in front of the people standing at the stalls
  for (const p of [...v.people].sort((a, b) => (a.patrol ? 1 : 0) - (b.patrol ? 1 : 0))) {
    const { x, face } = patrolX(p, game.frozen ? 0 : game.atime);
    // he walks a lane nearer the viewer, so he passes in front of the people at the stalls
    if (drawTownsfolk(p.id, x, p.patrol ? y + W.D.town.lane : y, p.patrol ? face : p.id === 'pip' || p.id === 'mag' ? 1 : -1)) drawn.push({ id: p.id, x: Math.round(x) });
  }
  const who = (v.talk ?? v.guide).who, sp = drawn.find((p) => p.id === who), low = v.people.some((p) => p.id === who && p.patrol) ? W.D.town.lane : 0; // 老霍克 talks where he walks
  townInfo.cur = { people: drawn, lit: v.lit, tier: v.tier, windows: windowCount(v.windows), guide: v.guide, talk: v.talk, guideX: sp?.x ?? 0, fit: false, dragon };
  return sp ? { x: sp.x, y: y + low - (HEAD[sp.id] ?? 40) } : null;
}
