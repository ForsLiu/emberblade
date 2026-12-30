// BACKLOG 146 / 157: the Lv40 outfits the farm and the well sims dress the 已通关 save (tests/fixtures/ch2end.json: Lv40,
// the Lv40 rares worn, weapon +8) in: 稀有 as it is, 满装 with the branch's own two sets (防具 5 + 首饰 3) and both of its
// own 史诗 (at the fixture weapon's +), dressed by the bots' rule (logic/botGear). Both 格挡 like a person (`dojo.json` `farm.guard`).
import fs from 'node:fs';
import { clone, DEFAULT_DATA, type BranchId, type Equip } from '../../src/logic/data';
import { W, save, newSave } from '../../src/logic/state';
import { setBranch } from '../../src/logic/branch';
import { fixSave } from '../../src/logic/gear';
import { botWear } from '../../src/logic/botGear';
import { CLS } from '../cls';

const FIXTURE = Object.fromEntries((['ch2end', 'ch3start'] as const).map((k) => [k, JSON.parse(fs.readFileSync(`tests/fixtures/${k}.json`, 'utf8')) as Record<string, unknown>])) as Record<'ch2end' | 'ch3start', Record<string, unknown>>;
const EQ = DEFAULT_DATA.equipment as Equip[];
export type Outfit = 'full' | 'rare';
export const OUTFITS: Outfit[] = ['full', 'rare'];
export const OUT_NAME: Record<Outfit, string> = { full: '满装', rare: '稀有' };

/** The 已通关 save (or, BACKLOG 170, `from` 'ch3start': the one that goes into 天洞, Lv41) as branch `b`; 满装: its own sets and 史诗 in the bag and dressed by the bots' rule. Returns what is worn. */
export function dress(b: BranchId, o: Outfit, from: 'ch2end' | 'ch3start' = 'ch2end'): string {
  W.D = clone(DEFAULT_DATA);
  for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, newSave(CLS), clone(FIXTURE[from]), { cls: CLS });
  // the save's weapon is a 剑士's: a 魔法师 has the 法杖 of the same level and tier (BACKLOG 270), a 刺客 the 匕首 (304; the 枪手's saved tables were made with the sword, so theirs stays, BACKLOG 274)
  if (CLS === 'mage' || CLS === 'assassin') { const w = save.bag[save.worn.weapon], q = EQ[w.id]; w.id = EQ.findIndex((x) => x.slot === 'weapon' && x.cls === CLS && x.lv === q.lv && x.tier === q.tier); if (w.id < 0) throw new Error(`no weapon like ${q.name}`); }
  fixSave(); setBranch(b);
  Object.assign(W.D.skills.guard!.bot!, DEFAULT_DATA.dojo.farm.guard); // BACKLOG 146: 格挡 like a person
  if (o === 'rare') return '同档稀有';
  const plus = save.bag[save.worn.weapon]?.lv ?? 0;
  const own = EQ.map((q, i) => ((q.tier === 4 && q.branch === b) || (q.set && DEFAULT_DATA.sets[q.set]?.branch === b) ? i : -1)).filter((i) => i >= 0);
  for (const id of own) save.bag.push({ id, lv: EQ[id].slot === 'weapon' ? plus : 0, fails: 0, new: false, lock: false });
  botWear();
  return Object.values(save.worn).filter((i) => i >= 0).map((i) => EQ[save.bag[i].id]).filter((q) => q.tier >= 3).map((q) => q.name).join('、');
}
