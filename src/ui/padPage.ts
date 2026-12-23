// The settings' 手柄 page (BACKLOG 175, docs/STORY.md 设置, docs/ART.md 设置（M6）): whether a gamepad is there, a black-iron
// one drawn with its buttons named, and below it what each does, straight from data/pad.json.
import { W } from '../logic/state';
import { fill, TXT } from '../logic/text';
import { DARK_GOLD } from '../logic/consts';
import { padName, padTogether } from '../logic/padKeys';
import { $ } from './dom';
import { padOn } from './pad';

/** What each button does, in the page's order: [the keys, what they do]. */
export function padRows(): [string, string][] {
  const P = W.D.pad, T = TXT.pad, A = TXT.settings.acts, row = (a: 'atk' | 'jump' | 'roll' | 'back' | 'skills' | 'pause'): [string, string] => [padName(P.buttons[a]), A[a]];
  return [[T.stick, T.stickDo], [T.cross, T.crossDo], row('atk'), row('jump'), row('roll'), row('back'),
    ...P.groups.map((g): [string, string] => [padTogether(padName(g.hold), g.slots.map((_, i) => padName(P.faces[i])).join(T.comma)), fill(TXT.settings.slot, { 第几: g.slots.map((s) => s + 1).join(T.comma) })]),
    row('skills'), row('pause')];
}

const page = { on: null as boolean | null };
export function renderPadPage(): void {
  const box = $('pdRows'); box.textContent = '';
  for (const [k, d] of padRows()) {
    const r = document.createElement('div'), kb = document.createElement('kbd'), s = document.createElement('span');
    r.className = 'pdRow'; kb.textContent = k; s.textContent = d; r.append(kb, s); box.append(r);
  }
  $('pdMenu').textContent = TXT.pad.menu;
  const c = $<HTMLCanvasElement>('pdPic').getContext('2d'); if (c) draw(c);
  page.on = null; syncPadPage();
}
/** Each frame: one plugged in or pulled out while the page is open shows at once. */
export function syncPadPage(): void {
  if ($('stPad').hidden || page.on === padOn()) return;
  page.on = padOn(); $('pdState').textContent = page.on ? TXT.pad.on : TXT.pad.off; $('pdPic').classList.toggle('off', !page.on);
}

const IRON = '#15131d', IRON_HI = '#2b2836', IVORY = '#f3ead6';
/** The pad from the front, drawn on 300 × 132. */
function draw(c: CanvasRenderingContext2D): void {
  c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 300, 132); c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const shape = (fillCol: string, path: () => void, w = 1.5): void => { c.beginPath(); path(); c.fillStyle = fillCol; c.fill(); c.lineWidth = w; c.strokeStyle = DARK_GOLD; c.stroke(); };
  const word = (t: string, x: number, y: number, size = 9): void => { c.font = `700 ${size}px "PingFang SC","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",sans-serif`; c.fillStyle = IVORY; c.fillText(t, x, y); };
  const n = padName;
  // the triggers behind, the shoulders in front of them
  for (const [x, t, s] of [[74, 6, 4], [226, 7, 5]]) { shape(IRON, () => c.roundRect(x - 22, 2, 44, 16, 5)); word(n(t), x, 10); shape(IRON_HI, () => c.roundRect(x - 27, 19, 54, 13, 4)); word(n(s), x, 26); }
  shape(IRON, () => {
    c.moveTo(70, 34); c.bezierCurveTo(110, 28, 190, 28, 230, 34); c.bezierCurveTo(262, 40, 278, 96, 270, 120); c.bezierCurveTo(262, 136, 240, 126, 222, 102);
    c.bezierCurveTo(200, 96, 100, 96, 78, 102); c.bezierCurveTo(60, 126, 38, 136, 30, 120); c.bezierCurveTo(22, 96, 38, 40, 70, 34); c.closePath();
  }, 2);
  shape(IRON_HI, () => c.arc(76, 58, 14, 0, 7)); shape(IRON, () => c.arc(76, 58, 8, 0, 7)); word(TXT.pad.stick, 76, 80, 8);
  shape(IRON_HI, () => { c.moveTo(108, 72); for (const [x, y] of [[116, 72], [116, 80], [124, 80], [124, 88], [116, 88], [116, 96], [108, 96], [108, 88], [100, 88], [100, 80], [108, 80]]) c.lineTo(x, y); c.closePath(); }); word(TXT.pad.cross, 142, 87, 8);
  for (const [b, x, y] of [[3, 226, 45], [2, 211, 60], [1, 241, 60], [0, 226, 75]]) { shape(IRON_HI, () => c.arc(x, y, 8, 0, 7)); word(n(b), x, y + 0.5); }
  for (const [b, x] of [[8, 132], [9, 168]]) { shape(IRON_HI, () => c.roundRect(x - 7, 46, 14, 7, 3)); word(n(b), x, 62, 8); }
}
