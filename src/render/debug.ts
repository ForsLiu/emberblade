// Dev overlays: hitboxes (H) and the frame-data bar for the hero's current move.
import { VH } from '../logic/consts';
import { view } from './screen';
import { game, W, dbg } from '../logic/state';
import { clamp } from '../logic/util';
import type { Actor } from '../logic/types';
import { ui } from '../ui/uiState';
import { g } from './gfx';
import { statusOf } from '../logic/status';
import { statusColor } from './outline';
import { INV_WHITE } from '../logic/consts';
import { R, T } from './hud';
import { waveDepth, waveTop } from '../logic/projectiles';

export function drawDebug(cam: number): void {
  const hero = W.hero;
  g.save(); g.lineWidth = 1;
  for (const e of (W.ents as Actor[]).concat(hero ? [hero] : [])) {
    if (e.dead) continue; const th = e.state === 'down' ? 10 : e.h;
    const s = statusOf(e); g.strokeStyle = s === 'inv' ? 'rgba(120,200,255,.95)' : s === 'armor' ? 'rgba(255,220,60,.95)' : 'rgba(70,255,140,.95)'; g.strokeRect(Math.round(e.x - e.w / 2 - cam) + 0.5, Math.round(e.y - e.z - th) + 0.5, Math.round(e.w), Math.round(th));
    g.fillStyle = 'rgba(70,255,140,.95)'; g.fillRect(Math.round(e.x - cam) - 1, Math.round(e.y) - 1, 3, 3);
  }
  for (const b of dbg.boxes) {
    const k = clamp(b.life / b.max, 0, 1), c = b.team === 0 ? '255,70,70' : '255,160,40';
    g.fillStyle = 'rgba(' + c + ',' + (0.2 * k) + ')'; g.fillRect(b.lo - cam, b.y - b.depth, b.hi - b.lo, b.depth * 2);
    g.strokeStyle = 'rgba(' + c + ',' + (0.95 * k) + ')'; g.strokeRect(Math.round(b.lo - cam) + 0.5, Math.round(b.y - b.z1) + 0.5, Math.round(b.hi - b.lo), Math.round(b.z1 - b.z0));
  }
  if (hero && hero.state === 'move' && hero.move && hero.move.hits) {
    g.setLineDash([2, 2]); g.strokeStyle = 'rgba(255,220,120,.95)';
    hero.move.hits.forEach((h, i) => { if (hero.hitDone.has(i) || !h.box) return; const f = hero.face, lo = f > 0 ? hero.x + h.box[0] : hero.x - h.box[1], hi = f > 0 ? hero.x + h.box[1] : hero.x - h.box[0]; g.strokeRect(Math.round(lo - cam) + 0.5, Math.round(hero.y - hero.z - h.box[4]) + 0.5, Math.round(hi - lo), Math.round(h.box[4] - h.box[3])); });
    g.setLineDash([]);
  }
  const mm = hero && hero.state === 'move' && hero.move && hero.move.multi;
  if (hero && mm && mm.box && hero.mt >= mm.from && hero.mt <= mm.to) {
    const f = hero.face, b = mm.box, lo = f > 0 ? hero.x + b[0] : hero.x - b[1], hi = f > 0 ? hero.x + b[1] : hero.x - b[0];
    g.fillStyle = 'rgba(255,70,70,.12)'; g.fillRect(lo - cam, hero.y - b[2], hi - lo, b[2] * 2);
    g.setLineDash([3, 2]); g.strokeStyle = 'rgba(255,90,90,.9)'; g.strokeRect(Math.round(lo - cam) + 0.5, Math.round(hero.y - hero.z - b[4]) + 0.5, Math.round(hi - lo), Math.round(b[4] - b[3])); g.setLineDash([]);
  }
  for (const p of W.projs) {
    if (p.k === 'wave' || p.k === 'gwave') { const d = waveDepth(p), z1 = waveTop(p); g.fillStyle = 'rgba(255,70,70,.16)'; g.fillRect(p.x - 14 - cam, p.y - d, 28, d * 2); g.strokeStyle = 'rgba(255,70,70,.95)'; g.strokeRect(Math.round(p.x - 14 - cam) + 0.5, Math.round(p.y - z1) + 0.5, 28, Math.round(z1)); }
    else if (p.k === 'shot') { const L = p.lane; g.strokeStyle = 'rgba(255,70,70,.95)'; g.strokeRect(Math.round(L.x0 - cam) + 0.5, Math.round(L.y - L.depth) + 0.5, Math.round(L.x1 - L.x0), L.depth * 2); g.fillStyle = 'rgba(255,70,70,.9)'; g.fillRect(p.x - 1 - cam, p.y - 2, 2, 4); }
    else if (p.k === 'ring') { g.setLineDash([3, 2]); g.strokeStyle = 'rgba(255,160,40,.8)'; for (const r of [p.r + (p.A.band ?? 0), Math.max(1, p.r - (p.A.band ?? 0))]) { g.beginPath(); g.ellipse(p.x - cam, p.y, r, r / (p.A.yScale ?? 1), 0, 0, Math.PI * 2); g.stroke(); } g.setLineDash([]); }
  }
  g.restore();
}

/** Timeline of the current (or last) hero move: hit frames in red, cancel point in blue, now in white. */
export function drawFrameData(): void {
  const hero = W.hero;
  if (!hero) return;
  const d = hero.state === 'move' ? hero.move : null;
  if (d) game.lastMove = { name: String(d.name || hero.mkey), dur: d.dur || 0.01, cancel: Math.min(d.cancel || 0, d.dur || 0.01), hits: (d.hits || []).map((h) => h.t).concat(d.wave ? [d.wave.t] : [], (d.shots || []).map((s) => s.t)), multi: d.multi ? [d.multi.from, d.multi.to] : null, mt: hero.mt, live: true, inv: d.inv ? [d.inv[0], d.inv[1]] : null, armor: d.armor === true ? true : Array.isArray(d.armor) ? [d.armor[0], d.armor[1]] : false };
  else if (game.lastMove) game.lastMove.live = false;
  const L = game.lastMove, bx = 10, by = view.top + VH - 28, bw = 140;
  if (game.frozen) T(ui.touchMode ? '画面已冻结 · 点“下一帧”逐帧前进' : '画面已冻结 · 按 N 或点“下一帧”逐帧前进', view.w / 2, view.top + 62, 7, '#7fd7ff', 'center', 800);
  if (!L) return;
  R(bx - 4, by - 15, bw + 8, 37, 'rgba(8,5,12,.85)');
  T(L.name + ' · 总 ' + L.dur.toFixed(2) + 's · 取消 ' + L.cancel.toFixed(2) + 's', bx, by - 8, 5, '#efe6d8', 'left', 800);
  const X = (t: number) => bx + bw * clamp(t / L.dur, 0, 1);
  R(bx, by, bw, 4, '#2a2133');
  if (L.multi) R(X(L.multi[0]), by, Math.max(1, X(L.multi[1]) - X(L.multi[0])), 4, 'rgba(255,70,70,.6)');
  for (const t of L.hits) R(X(t) - 0.6, by - 2, 1.6, 8, '#ff4646');
  R(X(L.cancel) - 0.6, by - 2, 1.6, 8, '#4dd2ff');
  if (L.live) R(X(L.mt) - 0.75, by - 3, 1.5, 10, '#ffffff');
  // status row: invincible window in white, super armor in red-yellow (same colours as the outlines)
  R(bx, by + 7, bw, 2, '#2a2133');
  if (L.armor === true) R(bx, by + 7, bw, 2, statusColor('armor')!);
  else if (L.armor) R(X(L.armor[0]), by + 7, Math.max(1, X(L.armor[1]) - X(L.armor[0])), 2, statusColor('armor')!);
  if (L.inv) R(X(L.inv[0]), by + 7, Math.max(1, X(L.inv[1]) - X(L.inv[0])), 2, INV_WHITE);
  T('红：判定  蓝：可取消  白：当前', bx, by + 13, 4.5, '#c4b5d0', 'left', 700);
  T('下行  白：无敌  红黄：霸体', bx, by + 19, 4.5, '#c4b5d0', 'left', 700);
}
