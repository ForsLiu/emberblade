// BACKLOG 144 (SPEC M5.5 1d.): the exclusive sets in a real fight. One 王者 星阶 trip with the walking bot, from the 已通关
// save (tests/fixtures/ch2end.json) in the branch's own two sets and 史诗, dressed by the bots' rule: 剑术院 5 件 cuts back
// on at least half the 拔刀术 casts (M5 playtest: 2 in 6–7, the walking bot returned to walk up before it pressed), and
// 鲜血链接 goes out in 暴走 often enough for 狼牙 3 件 and 血誓部 5 件 to show. The 20-trip averages are
// `npm run balance -- farm` (scripts/balance/farmFight.sim.ts); this is the quick one-seed version.
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import { clone, DEFAULT_DATA, type BranchId, type Equip } from '../../src/logic/data';
import { W, save, newSave, hooks } from '../../src/logic/state';
import { setBranch } from '../../src/logic/branch';
import { fixSave } from '../../src/logic/gear';
import { botWear } from '../../src/logic/botGear';
import { bot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { inp } from '../../src/logic/input';
import { play } from '../../scripts/balance/playthrough';

const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8')) as Record<string, unknown>;
const EQ = DEFAULT_DATA.equipment as Equip[];
const STAIRS = DEFAULT_DATA.dungeons.findIndex((d) => d.name === '星阶');
/** A long pure-compute simulation (one trip, ~0.5 s here); room for a slow runner. */
const SIM_MS = 30000;

/** The 已通关 save as branch `b`, its own sets and 史诗 in the bag, dressed by the bots' rule (as the farm does). */
function dress(b: BranchId): void {
  W.D = clone(DEFAULT_DATA);
  for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, newSave(), clone(FIXTURE));
  fixSave(); setBranch(b);
  const plus = save.bag[save.worn.weapon]?.lv ?? 0;
  EQ.forEach((q, id) => { if ((q.tier === 4 && q.branch === b) || (q.set && DEFAULT_DATA.sets[q.set]?.branch === b)) save.bag.push({ id, lv: q.slot === 'weapon' ? plus : 0, fails: 0, new: false, lock: false }); });
  botWear();
  for (const k in inp.held) inp.held[k] = false;
  hooks.writeSave = () => {}; bot.guard = false;
}
afterEach(() => { bot.guard = true; fixSeed(null); setBranch(null); });

describe('the exclusive sets in a real fight (王者 星阶, walking bot)', () => {
  it('剑术院 5 件: the cut back on at least half the 拔刀术 casts', () => {
    dress('saint');
    const r = play(1, STAIRS, 81, { diff: 'king', regear: false }), draws = r.moves.draw?.uses ?? 0, backs = r.fx['剑术院（5 件）'] ?? 0;
    expect(r.ok).toBe(true);
    expect(draws).toBeGreaterThan(2);
    expect(backs).toBeGreaterThanOrEqual(draws / 2);
  }, SIM_MS);

  it('血刃: 鲜血链接 goes out in 暴走 again and again; 狼牙 3 件 and 血誓部 5 件 show', () => {
    dress('blood');
    const r = play(1, STAIRS, 81, { diff: 'king', regear: false });
    expect(r.ok).toBe(true);
    expect(r.fx['狼牙（3 件）'] ?? 0).toBeGreaterThanOrEqual(3);
    expect(r.fx['血誓部（5 件）'] ?? 0).toBeGreaterThanOrEqual(3);
  }, SIM_MS);
});
