// BACKLOG 67 (SPEC M3.5 5., docs/GROWTH.md 三速、技能范围和冷却): attack speed runs the attack chain's (and 旋刃's) whole
// clock faster, cast speed only the part before 出手, movement speed the walk and run; skill range makes the skill boxes and
// effects bigger (the attack chain stays); cooldown cuts multiply. Hit-stop and the monsters' clocks never change, and at
// +300 % or +1000 % no hit is skipped.
import { setWeapon } from '../../../src/logic/saint';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type Equip, type SkillKey } from '../../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../../src/logic/state';
import { inp, keys, press } from '../../../src/logic/input';
import { startDojo, tick } from '../../../src/logic/flow';
import { makeMon, go } from '../../../src/logic/combat';
import { startMove, updateHero } from '../../../src/logic/hero';
import { fixSeed, overrideRandom } from '../../../src/logic/rng';
import { posts, setAttrs, setHeroLv, setHeroSw } from '../../../src/logic/dojo';
import { directDmg, heroTerms } from '../../../src/logic/damage';
import { hitTarget } from '../../../src/logic/combat';
import { setBranch, skillSpec } from '../../../src/logic/branch';
import { heroStats } from '../../../src/logic/heroStats';
import { castAt, realTime, heroSpeeds } from '../../../src/logic/pace';
import { statusOf } from '../../../src/logic/status';
import { skillInfo } from '../../../src/logic/skillInfo';
import { startRun } from '../../../src/logic/dojoRun';
import type { DojoStats } from '../../../src/logic/dojoStats';
import type { Stats } from '../../../src/logic/heroStats';
import type { Mon } from '../../../src/logic/types';

function fresh(branch: BranchId | null = null, attrs: Partial<Stats> = {}): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, branch, cleared: 5, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(67); startDojo('town', true); setBranch(branch);
  for (const e of W.ents) e.remove = true; // no posts in the way
  W.ents = [];
  setAttrs(attrs);
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); });

const hero = () => W.hero!;
/** Starts move `key` (attack-chain key or skill) at a standing start, facing right. */
function begin(key: string): void {
  const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; h.z = 0; h.vz = 0;
  const d = key in W.D.moves ? W.D.moves[key as 'atk1'] : skillSpec(key as SkillKey);
  startMove(h, d, key);
}
/** Real seconds (frames × step, driving only the hero) until hit `i` of the move fired, and until the move ended. */
function timeline(key: string, i = 0): { hit: number; end: number } {
  begin(key); const h = hero(); let n = 0, hit = -1;
  while (h.mkey === key && n < 600) { updateHero(h, STEP); n++; if (hit < 0 && h.hitDone.has(i)) hit = n * STEP; }
  return { hit, end: n * STEP };
}
const m0w = (): number => W.D.monsters.slime.body[0];
function dummy(x: number): Mon { const m = makeMon('slime', x, hero().y); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e9; W.ents.push(m); return m; }


import { runStats } from '../../../src/logic/stats';
import { chargeNow } from '../../../src/logic/draw';
const seqOf = (b: BranchId): string[] => (W.D.dojo.seq as Record<string, string>)[b].split(',').map((x) => x.trim());
function bot(branch: BranchId, all: number) {
  fresh(branch, { aspd: all, cspd: all, ms: all, range: all, crit: -10 }); setHeroSw({ noCd: true, infMp: true });
  setHeroLv(W.D.dojo.seqLv);
  let out: DojoStats | null = null; const log: string[] = []; let lastK = '';
  const watch = branch === 'blood' ? 'drain' : 'draw';
  startRun({ seq: seqOf(branch), seconds: 60, post: 'boss' }, (s) => { out = s; });
  for (let i = 0; i < 60 * 6 * 60 && !out; i++) {
    const h = W.hero!; const p = posts()[0];
    const k = String(h.mkey ?? chargeNow()?.k ?? h.state);
    if (k !== lastK && (k === watch || lastK === watch) && log.length < 12) log.push(`${i} ${k} dx=${(p.x - h.x).toFixed(1)} face=${h.face} dur=${h.move?.dur}`);
    lastK = k; tick(STEP);
  }
  console.log(branch, all, JSON.stringify(out!.moves[watch]), 'uses', JSON.stringify(runStats().moves[watch]), 'branch', JSON.stringify(runStats().branch.drains ?? runStats().branch.draws), '\n' + log.join('\n'));
}

import { swapOpen } from '../../../src/logic/swap';
import { heroWeapon } from '../../../src/logic/saint';

it('dbg3', () => {
  fresh('blood', { aspd: 10, cspd: 10, ms: 10, range: 10, crit: -10 }); setHeroSw({ noCd: true, infMp: true }); setHeroLv(W.D.dojo.seqLv);
  let out: DojoStats | null = null; const log: string[] = [];
  startRun({ seq: seqOf('blood'), seconds: 60, post: 'boss' }, (s) => { out = s; });
  for (let i = 0; i < 60 * 6 * 60 && !out; i++) {
    const h = W.hero!; const p = posts()[0];
    if (i >= 200 && i <= 240) log.push(`${i} ${h.state}/${h.mkey} mt=${h.mt.toFixed(3)} hx=${h.x.toFixed(1)} px=${p.x.toFixed(1)} face=${h.face} ax=${inp.ax} buf=${inp.buf} pw=${p.body?.[0] ?? ''} z=${h.z.toFixed(0)}`);
    tick(STEP);
  }
  console.log(log.join('\n'));
});
