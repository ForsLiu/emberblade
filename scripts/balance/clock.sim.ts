// BACKLOG 245 (SPEC M9 3.), `npm run balance -- clock`: how hard-pressed 发条师 in full gear is on 王者: 星阶 and 观星台, CLOCK_TRIPS
// trips each (default 120: with 20 the mean swings by five points either way, BACKLOG 245; the farm sim's seeds and outfit), the bot with a person's reactions. The numbers that go together: 挨打, the time, the winding
// rolls (and how many of them within NEAR px of the boss), the share of the boss room with less than LOW_MP mana.
// Prints the table for reports/15-balance.md "245". Checked over both dungeons together (Q213: the 28 % SPEC starts from was both; one
// dungeon alone swings too much); the time against the one measured before BACKLOG 245.
import { expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, save, W } from '../../src/logic/state';
import { setBranch } from '../../src/logic/branch';
import { bot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { play, watch, type Row } from './playthrough';
import { dress } from './outfit';

const TRIPS = Number(process.env.CLOCK_TRIPS || 120), NEAR = 100, LOW_MP = 60;
const DUNGEONS = ['星阶', '观星台'].map((n) => DEFAULT_DATA.dungeons.findIndex((d) => d.name === n));
/** SPEC M9 3.: 挨打 at least HURT of the max HP; a trip at most TIME_K × WAS s (before BACKLOG 245, by this very sim); NEAR_SHARE of the winding rolls in the boss rooms or more within NEAR px of the boss; no more than DRY of either boss room short of mana. */
const HURT = 0.35, WAS = 83.0, TIME_K = 1.15, NEAR_SHARE = 0.5, DRY = 0.3;
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length), pct = (x: number): string => `${(x * 100).toFixed(1)}%`;

interface Got { name: string; rows: Row[]; rolls: number; inBoss: number; near: number; bossT: number; dry: number }
const line = (o: Got): string => { const n = o.rows.length; return `| ${o.name} | ${pct(mean(o.rows.map((r) => r.dmgTaken / r.maxHp)))} | ${mean(o.rows.map((r) => r.time)).toFixed(1)} | ${mean(o.rows.map((r) => r.falls)).toFixed(2)} | ${(o.rolls / n).toFixed(1)} | ${mean(o.rows.map((r) => r.branch.winds)).toFixed(1)} | ${(o.inBoss / n).toFixed(1)} | ${pct(o.near / Math.max(1, o.inBoss))} | ${pct(o.dry / Math.max(STEP, o.bossT))} |`; };

it('clock: 发条师 in full gear on 王者 (SPEC M9 3.)', () => {
  hooks.writeSave = () => {};
  dress('clock', 'full'); bot.guard = false; const n0 = save.bag.length, lv0 = save.lv, exp0 = save.exp, bad: string[] = [], all: Got[] = [];
  for (const d of DUNGEONS) {
    const o: Got = { name: DEFAULT_DATA.dungeons[d].name, rows: [], rolls: 0, inBoss: 0, near: 0, bossT: 0, dry: 0 }; let winds = 0, cast = -1; all.push(o);
    watch.step = () => {
      const h = W.hero!, n = runStats().branch.winds, b = W.ents.find((e) => e.kind === 'boss' && !e.dead);
      if (n > winds && h.cast !== cast) { cast = h.cast; o.rolls++; if (b) { o.inBoss++; if (Math.hypot(Math.max(0, Math.abs(b.x - h.x) - b.w / 2), b.y - h.y) <= NEAR) o.near++; } }
      winds = n; if (b && b.state !== 'spawn' && !h.dead && game.mode === 'play') { o.bossT += STEP; if (h.mp < LOW_MP) o.dry += STEP; }
    };
    for (let t = 0; t < TRIPS; t++) { winds = 0; cast = -1; o.rows.push(play(t + 1, d, 81, { diff: 'king', regear: false, react: true })); save.bag.length = n0; Object.assign(save, { lv: lv0, exp: exp0 }); }
    watch.step = null;
    if (o.dry / o.bossT > DRY) bad.push(`${o.name}: 首领房魔力不到 ${LOW_MP} 的时间 ${pct(o.dry / o.bossT)} > ${pct(DRY)}`);
  }
  const sum = (k: 'rolls' | 'inBoss' | 'near' | 'bossT' | 'dry'): number => all.reduce((a, o) => a + o[k], 0), both: Got = { name: '两座合起来', rows: all.flatMap((o) => o.rows), rolls: sum('rolls'), inBoss: sum('inBoss'), near: sum('near'), bossT: sum('bossT'), dry: sum('dry') };
  console.log(`\n发条师满装，王者，“真人反应”的机器人，每座 ${TRIPS} 趟\n| 地下城 | 挨打 / 最大生命 | 每趟（秒） | 陨落/趟 | 上发条的滚/趟 | 上了几台/趟 | 其中首领房里的滚 | 首领 ${NEAR} 像素以内 | 首领房魔力 < ${LOW_MP} |\n|---|---|---|---|---|---|---|---|---|\n${[...all, both].map(line).join('\n')}`);
  const hurt = mean(both.rows.map((r) => r.dmgTaken / r.maxHp)), time = mean(both.rows.map((r) => r.time));
  if (hurt < HURT) bad.push(`挨打 ${pct(hurt)} < ${pct(HURT)}`);
  if (time > WAS * TIME_K) bad.push(`每趟 ${time.toFixed(1)} 秒 > ${WAS} × ${TIME_K}`);
  if (both.near < both.inBoss * NEAR_SHARE) bad.push(`首领 ${NEAR} 像素以内的滚 ${pct(both.near / both.inBoss)} < ${pct(NEAR_SHARE)}`);
  fixSeed(null); setBranch(null); bot.guard = true;
  if (bad.length) console.log(bad.join('\n'));
  expect(bad).toEqual([]);
});
