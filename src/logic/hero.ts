// Hero state machine: movement, jumping, the attack chain, skills, input buffering and cancels.
import { TXT } from './text';
import { random } from './rng';
import { game, W, sfx, hooks } from './state';
import { clamp } from './util';
import { inp } from './input';
import { arcFx, dust, note, slashFx } from './fx';
import { meleeHits } from './combat';
import { doSlam, spawnWaveP } from './projectiles';
import { recordJump, recordUse } from './stats';
import type { MoveSpec, SkillKey } from './data';
import type { Hero } from './types';
import { heroLocked, knows, skillCast } from './absorb';
import { isSkillKey, skillSpec } from './branch';
import { bloodSlash, bloodTick, healHits, heroHaste, payHp } from './blood';
import { runeMove } from './rune';
import { bladeMove, saintCast, saintMove, saintTick } from './saint';
import { trialCd, trialFree } from './train';
import { heroStats } from './heroStats';
import { inSpan } from './status';

export function startMove(e: Hero, d: MoveSpec | undefined, key: string): void {
  if (!d) return;
  if (e === W.hero) d = bladeMove(key, d); // 剑圣 (BACKLOG 48): the sword in hand changes the attack chain and 弧光斩
  if (e === W.hero && key !== 'back' && inp.ax) e.face = inp.ax > 0 ? 1 : -1; // 前滚翻 turns too: it rolls the way held
  e.state = 'move'; e.move = d; e.mkey = key; e.mt = 0; e.hitDone = new Set(); e.multiT = 0; e.slammed = false; e.waved = false; e.cast++; e.once.clear();
  if (e === W.hero) { recordUse(key); hooks.moveStarted(key); }
  if (d.hop) e.vz = d.hop;
}
export function endMove(e: Hero): void { e.move = null; e.mkey = null; e.st = 0; if (e.z > 0) { e.state = 'jump'; e.airAtk = true; e.jvx = e.vx; e.jvy = 0; } else e.state = 'idle'; }
function startAtk(h: Hero): void { if (h.state === 'run') startMove(h, W.D.moves.dash, 'dash'); else startMove(h, W.D.moves.atk1, 'atk1'); sfx('swing'); }
function doJump(h: Hero): void { const H = W.D.hero; h.state = 'jump'; h.move = null; h.mkey = null; h.vz = H.jump; h.airAtk = false; h.jvx = inp.ax * (inp.run ? H.run : H.walk); h.jvy = inp.ay * H.depthWalk; recordJump(); sfx('jump'); }
/** 后跳 and 前滚翻 (BACKLOG 75) share one cooldown, so alternating them is not endless invincibility. */
function evade(h: Hero, k: 'back' | 'roll'): void { inp.buf = null; h.backCd = W.D.moves.back.cd ?? 0; startMove(h, W.D.moves[k], k); }
function trySkill(h: Hero, k: SkillKey): boolean {
  // a skill not learned yet does nothing at all (no 冷却中 note either); a branch key takes the current branch's skill (BACKLOG 44)
  const sk = skillSpec(k); inp.buf = null; if (!sk || !knows(k)) return false;
  if (h.cds[k] > 0) { note(TXT.noteCooldown); return false; }
  const free = trialFree(k); // 训练场 (BACKLOG 49): trying a master's skill costs no MP and no HP, the cooldown is cut
  if (!free && h.mp < sk.mp) { note(TXT.noteNoMp); return false; }
  if (!free) { h.mp -= sk.mp; payHp(h, k); }
  h.cds[k] = sk.cd * trialCd(k); startMove(h, sk, k); saintCast(h, k); skillCast(k); sfx('skill'); return true;
}
/** Acts on a fresh buffered press while free (idle, walking or running). */
function heroAct(h: Hero): boolean {
  const b = inp.buf; if (!b || game.atime - inp.bufT > 0.3) return false;
  if (b === 'atk') { inp.buf = null; startAtk(h); return true; }
  if (b === 'jump') { inp.buf = null; doJump(h); return true; }
  if (b === 'back' || b === 'roll') { if (h.backCd > 0) return false; evade(h, b); return true; }
  if (isSkillKey(b)) return trySkill(h, b);
  inp.buf = null; return false;
}
/** Inside a move's cancel window: skills, back-step and jump cancel; attack continues the chain. */
function heroCancel(h: Hero): void {
  const D = W.D, b = inp.buf, fresh = !!b && game.atime - inp.bufT < 0.3, k = h.mkey;
  if (fresh && isSkillKey(b!) && b !== k && k !== 'back' && k !== 'roll') { if (trySkill(h, b as SkillKey)) return; }
  if (fresh && (b === 'back' || b === 'roll') && !['back', 'roll', 'S', 'D'].includes(k!) && h.z <= 0 && h.backCd <= 0) { evade(h, b); return; }
  if (fresh && b === 'jump' && h.z <= 0 && ['atk1', 'atk2', 'atk3', 'A', 'F'].includes(k!)) { inp.buf = null; doJump(h); return; }
  const want = (fresh && b === 'atk') || (!fresh && inp.held.atk);
  if (want && h.z <= 0) {
    if (k === 'atk1') { inp.buf = null; startMove(h, D.moves.atk2, 'atk2'); sfx('swing'); }
    else if (k === 'atk2') { inp.buf = null; startMove(h, D.moves.atk3, 'atk3'); sfx('heavy'); }
  }
}
function runMove(e: Hero, dt: number): void {
  const d = e.move; if (!d) { endMove(e); return; }
  // 血怒 (BACKLOG 46) runs the hero's move clock faster; the lunge speeds up with it so it still covers the same ground
  const hs = e === W.hero ? heroHaste(e) : 1;
  e.mt += dt * hs; const t = e.mt, isHero = e === W.hero;
  if (d.lunge && t >= d.lunge[0] && t <= d.lunge[1]) e.vx = e.face * d.lunge[2] * hs; else if (e.z <= 0) e.vx *= 0.75;
  if (d.move && isHero) { e.vx = inp.ax * d.move; e.vy = inp.ay * d.move * 0.7; if (inp.ax) e.face = inp.ax > 0 ? 1 : -1; } else e.vy *= 0.7;
  if (inSpan(d.inv, t)) e.inv = Math.max(e.inv, 0.03);
  if (d.hits) for (let i = 0; i < d.hits.length; i++) { const h = d.hits[i]; if (!e.hitDone.has(i) && t >= h.t) { e.hitDone.add(i); if (isHero) { slashFx(e, e.mkey, h); bloodSlash(e, e.mkey, h); } meleeHits(e, h, false); } }
  if (d.multi && t >= d.multi.from && t <= d.multi.to) { e.multiT -= dt * hs; if (e.multiT <= 0) { e.multiT = d.multi.every || 0.1; if (!d.multi.once) arcFx(e.x, e.y, e.z + 20, e.face, 30, 0, Math.PI * 2 - 0.3, '#ffcf8a', 0.14, 3); const n0 = e.once.size; meleeHits(e, d.multi, true, d.multi.once ? e.once : undefined); if (isHero) healHits(e, e.mkey!, n0, e.once.size - n0); if (random() < 0.5) sfx('swing'); } }
  if (isHero) { runeMove(e, t); saintMove(e, t); } // 灵阵师 (BACKLOG 47): 剑灵附体, circles, 镇魂斩; 剑圣 (BACKLOG 48): a sword's waves, 瞬刃's cut
  if (d.wave && !e.waved && t >= d.wave.t) { e.waved = true; spawnWaveP(e, d.wave); }
  if (d.slam && !e.slammed && t > 0.12 && e.z <= 0) { e.slammed = true; doSlam(e, d.slam); }
  if (isHero && t >= d.cancel) heroCancel(e);
  if (e.state === 'move' && e.move === d && t >= d.dur) endMove(e);
}

export function updateHero(h: Hero, dt: number): void {
  h.anim += dt; if (h.flash > 0) h.flash -= dt; if (h.inv > 0) h.inv -= dt; if (h.backCd > 0) h.backCd -= dt;
  const cds = h.cds as Record<string, number>;
  for (const k in cds) if (cds[k] > 0) cds[k] = Math.max(0, cds[k] - dt);
  h.st += dt; bloodTick(h, dt); saintTick(h, dt);
  if (h.dead) { if (h.z <= 0) h.vx *= 0.85; h.vy = 0; return; }
  h.mp = Math.min(h.maxMp, h.mp + heroStats().mpRegen * dt);
  const H = W.D.hero;
  // the star core is flying in (BACKLOG 24): no input; a jump still comes down
  if (heroLocked()) { h.vx = 0; h.vy = 0; h.jvx = 0; h.jvy = 0; if (h.state !== 'jump' && h.state !== 'air') h.state = 'idle'; return; }
  switch (h.state) {
    case 'idle': case 'walk': case 'run': {
      const sp = inp.run ? H.run : H.walk;
      h.vx = inp.ax * sp; h.vy = inp.ay * H.depthWalk;
      if (inp.ax) h.face = inp.ax > 0 ? 1 : -1;
      h.state = (inp.ax || inp.ay) ? (inp.run && inp.ax ? 'run' : 'walk') : 'idle';
      if (h.state === 'run' && random() < 0.15) dust(h.x - h.face * 6, h.y, 1);
      if (!heroAct(h) && inp.held.atk && !inp.buf) startAtk(h);
      break;
    }
    case 'jump': {
      if (inp.ax) { h.jvx = clamp(h.jvx + inp.ax * 300 * dt, -H.run, H.run); h.face = inp.ax > 0 ? 1 : -1; }
      h.vx = h.jvx; h.vy = h.jvy * 0.8;
      const b = inp.buf; if (b === 'atk' && !h.airAtk && game.atime - inp.bufT < 0.3) { inp.buf = null; h.airAtk = true; startMove(h, W.D.moves.air, 'air'); sfx('swing'); }
      break;
    }
    case 'move': runMove(h, dt); break;
    case 'hurt': h.vx *= 0.86; h.vy = 0; h.stun -= dt; if (h.stun <= 0) { h.state = 'idle'; h.juggle = 0; } break;
    case 'air': break;
    case 'down': h.vx *= 0.8; h.vy = 0; if (h.st > 0.6) { h.state = 'getup'; h.st = 0; h.inv = H.getupInv; } break;
    case 'getup': h.vx = 0; if (h.st > 0.3) { h.state = 'idle'; h.st = 0; h.juggle = 0; } break;
    default: h.state = 'idle';
  }
}
