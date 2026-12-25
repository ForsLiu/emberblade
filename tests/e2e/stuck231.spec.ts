import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, fastFights, openGame, press, SHOTS } from './helpers';
import { lakeByHand } from './lakeHand';

// BACKLOG 231: the main story is never stuck for being too strong. A 剑士 and a 枪手 with everything in reach dead at a touch, never interrupting anything,
// go from 审判庭地牢 through the 镜湖 (its real button) to the end of 星阶; and the owner's save of 2026-12-25 (维克多 beaten, 玛格 left bound) shows the 镜湖 again.
type E = any;
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8')), GUN = JSON.parse(fs.readFileSync('data/classes.json', 'utf8')).find((c: { id: string }) => c.id === 'gunner').weapon as number;
const st = (page: Page): Promise<E> => page.evaluate(() => window.__game.state());
const bound = (o: object): object => ({ ...FIXTURE, beat: false, lv: 36, ...o, flags: { ...FIXTURE.flags, awakened: false, augustine_heard: 0, seen: [], rescued: { ...FIXTURE.flags.rescued, mag: undefined, selene: undefined } } });
const load = async (page: Page, save: object): Promise<void> => {
  await page.goto('./'); await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ v: 2, slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, save);
  await openGame(page); await press(page, '#tCont', false); await expect(page.locator('#ovTown')).toHaveClass(/show/);
};
const lock = async (page: Page, i: number): Promise<string> => { await press(page, '#ovTown button[data-act="depart"]', false); const t = await page.locator(`#dgList button[data-dg="${i}"]`).getAttribute('data-lock'); await page.screenshot({ path: `${SHOTS}/231_lock.png` }); await press(page, '#ovSelect button[data-act="town"]', false); return t ?? ''; };

for (const [cls, branch] of [['swordsman', 'blood'], ['gunner', 'cannon']] as const) test(`d: ${cls}, killing at a touch: 审判庭地牢, 镜湖, 星阶`, async ({ page }) => {
  test.setTimeout(300_000); const errors = collectErrors(page), pic = (n: string) => page.screenshot({ path: `${SHOTS}/231_${cls}_${n}.png` });
  await load(page, bound({ cleared: 7, cls, branch, ...(cls === 'gunner' ? { bag: FIXTURE.bag.map((b: object, i: number) => (i === FIXTURE.worn.weapon ? { ...b, id: GUN } : b)) } : {}) }));
  await expect(page.locator('#bLake')).toBeHidden();
  /** Dungeon `i` by the auto-fighter, whoever stands in it dead on its first step. */
  const run = async (i: number): Promise<void> => {
    await fastFights(page); await departTo(page, i); await page.evaluate(() => {
      const G = window.__game, w = window as E; G.game.god = true; G.auto(true, { style: 'fast' }); w.__kill = true;
      const f = (): void => { if (!w.__kill) return; if (G.game.talk.some((t: E) => t.key === 'd8.magLate')) w.__late = true; // (in the queue: killed on its first step, his entrance lines are still being said)
        for (const e of [...G.ents]) if (!e.dead && !['prop', 'dummy', 'post'].includes(e.kind) && e.state !== 'spawn' && G.game.mode === 'play') G.hitTarget(G.hero, e, { mult: 9999 }, G.hero.x); requestAnimationFrame(f); }; f();
    });
    if (i === 7) { await expect.poll(async () => (await st(page)).flags?.rescued?.mag ?? (await page.evaluate(() => window.__game.save.flags.rescued.mag)), { timeout: 120_000, intervals: [50] }).toBe(true); await expect.poll(() => page.evaluate(() => (window as E).__late === true)).toBe(true); await pic('mag'); }
    await expect.poll(async () => { const s = await st(page); return s.mode === 'result' || s.scene === 'ovStory'; }, { timeout: 180_000, intervals: [200] }).toBe(true);
    expect((await page.evaluate(() => Object.values(window.__game.stats().bossMoves as Record<string, { interrupts: number }>).reduce((n, m) => n + m.interrupts, 0)))).toBe(0);
    await page.evaluate(() => { (window as E).__kill = false; window.__game.auto(false); window.__game.speed(1); window.__game.game.god = false; window.__game.goto('town'); }); await expect(page.locator('#ovTown')).toHaveClass(/show/);
  };
  await run(7); expect(await page.evaluate(() => window.__game.save.cleared)).toBe(8);
  await expect(page.locator('#bLake')).toBeVisible(); await expect(page.locator('#bLake')).toBeEnabled(); await pic('town'); expect(await lock(page, 8)).toContain('先去落星镇的「镜湖」');
  await press(page, '#bLake', false); await lakeByHand(page, `${cls}_231`, false); await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await run(8); expect(await page.evaluate(() => window.__game.save.cleared)).toBe(9); expect(errors).toEqual([]);
});

test('d: the save that was stuck: 维克多 beaten, 玛格 bound', async ({ page }) => {
  const errors = collectErrors(page); await load(page, bound({ cleared: 8, cls: 'swordsman', branch: 'blood', lv: 34 }));
  await expect(page.locator('#bLake')).toBeVisible(); expect(await lock(page, 8)).toContain('Lv35 以后去落星镇的「镜湖」'); expect(errors).toEqual([]);
});

test('d: 黄铜大厅 beaten, the page closed before the 请帖: 出发 leads to the gate first', async ({ page }) => {
  const errors = collectErrors(page); await load(page, { ...bound({ cleared: 5, cls: 'swordsman', branch: 'blood', lv: 22 }), finished: false }); expect((await st(page)).town.guide.key).toBe('town.gate'); await page.screenshot({ path: `${SHOTS}/231_gate.png` });
  await press(page, '#ovTown button[data-act="depart"]', false); await expect.poll(() => page.evaluate(() => !!window.__game.game.gate)).toBe(true); expect(errors).toEqual([]);
});
