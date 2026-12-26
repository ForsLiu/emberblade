import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, fastFights, newMobilePage, openGame, press, pressSkill, SECOND, SHOTS, THIRD, VIEWPORTS } from './helpers';
import { lakeByHand } from './lakeHand';
import { choice, handOf, type End } from './shadowHand';

// BACKLOG 225: the 镜湖 open to the 枪手. One branch per screen, from just after 审判庭地牢 (tests/fixtures/ch3start.json moved back: eight cleared, asleep,
// Lv 40): the 镜湖 by its real button, 格挡 and the 觉醒技 learned and used by real keys and touches; 星阶 and 观星台 by the auto-fighter, where the invitation
// was shot down (d10.cutGun); the master's word; 天洞, its three the skills this 枪手 used most; an ending struck by hand, its third page the branch's; the
// credits; then 捞星 and 探底 a floor each from that save. No console error, nothing of the 剑士's.
type E = any;
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
const EQ = JSON.parse(fs.readFileSync('data/equipment.json', 'utf8')) as { cls?: string; slot: string; lv: number; tier: number }[], GUN = EQ.findIndex((q) => q.cls === 'gunner' && q.slot === 'weapon' && q.lv === 40 && q.tier === 1);
const ENDINGS = JSON.parse(fs.readFileSync('data/endings.json', 'utf8')) as Record<End, { title: string }> & { world: { if: string; say: string }[][] };
const LINES = JSON.parse(fs.readFileSync('data/story.json', 'utf8')).lines as Record<string, [string, string]>;
const USES = { cannon: { gatling: 160, vent: 130, flamer: 110, kick: 60 }, clock: { overload: 160, turret: 130, windup: 110, grenade: 60 }, pistol: { gunDance: 160, twinRun: 130, scatter: 110, hover: 60 } } as const;
const AWAKE = { cannon: 'exosuit', clock: 'muster', pistol: 'twinChamber' } as const;
const st = (page: Page): Promise<E> => page.evaluate(() => window.__game.state());

for (const [tag, vp, tap, branch, end] of [['d', VIEWPORTS.desktop, false, 'cannon', 'star'], [...SECOND, 'clock', 'cut'], [...THIRD, 'pistol', 'moon']] as const) {
  test(`${tag}: the 枪手 (${branch}) from the 镜湖 to ${ENDINGS[end].title}, then 捞星 and 探底`, async ({ browser }) => {
    test.setTimeout(900_000);
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), go = (sel: string) => press(page, sel, tap), pic = async (n: string) => { await page.waitForTimeout(120); await page.screenshot({ path: `${SHOTS}/225_${tag}_${n}.png` }); };
    const save = { ...FIXTURE, cls: 'gunner', branch, cleared: 8, beat: false, lv: 40, uses: USES[branch], bag: FIXTURE.bag.map((b: object, i: number) => (i === FIXTURE.worn.weapon ? { ...b, id: GUN } : b)),
      flags: { ...FIXTURE.flags, awakened: false, invitation: 'cut', augustine_heard: 0, seen: [], rescued: { ...FIXTURE.flags.rescued, selene: false } } };
    await page.goto('./'); await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ v: 2, slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, save);
    await openGame(page); await go('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/);
    // every line that comes up, from now on
    await page.evaluate(() => { const w = window as E; w.__said = []; const look = (): void => { const k = window.__game.state().bubble; if (k && w.__said.at(-1) !== k.text) w.__said.push(k.text); requestAnimationFrame(look); }; look(); });

    // the 镜湖
    await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.d8'); await expect(page.locator('#bLake')).toBeEnabled(); expect(await page.locator('#bLake').getAttribute('data-lock')).toBeNull(); await pic('town');
    await go('#bLake'); await lakeByHand(page, `${tag}_gun`, tap); expect(await page.evaluate(() => window.__game.save.flags.awakened)).toBe(true);
    expect((await page.evaluate(() => window.__game.bar())).filter((k: string) => k === 'guard' || k === AWAKE[branch]).sort()).toEqual([AWAKE[branch], 'guard'].sort());
    await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.awake');

    // 星阶, 观星台; the 觉醒技 in the first by a real key
    const clear = async (i: number, title: string): Promise<void> => {
      await fastFights(page); await departTo(page, i, tap);
      if (i === 8) { await expect.poll(async () => (await st(page)).mode).toBe('play'); await page.waitForTimeout(500); await pressSkill(page, AWAKE[branch], tap); await expect.poll(async () => (await st(page)).awake?.id).toBe(AWAKE[branch]); await pic('awake'); }
      await page.evaluate(() => window.__game.auto(true, { style: 'fast' }));
      await expect.poll(async () => { const s = await st(page); return s.mode === 'result' || s.scene === 'ovStory'; }, { timeout: 300_000, intervals: [300] }).toBe(true); await page.evaluate(() => window.__game.auto(false));
      if (i === 9) { for (let n = 0; n < 12 && (await st(page)).scene === 'ovStory'; n++) { await page.waitForTimeout(450); await go('#ovStory'); } } // 第二章结尾
      expect((await page.evaluate(() => window.__game.stats())).maxLock, title).toBeLessThanOrEqual(8.05); await page.evaluate(() => window.__game.goto('town')); await expect(page.locator('#ovTown')).toHaveClass(/show/);
    };
    await clear(8, '星阶'); expect(await page.evaluate(() => window.__game.save.cleared)).toBe(9);
    await clear(9, '观星台'); expect(await page.evaluate(() => [window.__game.save.cleared, window.__game.save.beat])).toEqual([10, true]);
    const said = (): Promise<string[]> => page.evaluate(() => (window as E).__said as string[]);
    expect(await said()).toContain(LINES['d10.cutGun'][1]); expect(await said()).not.toContain(LINES['d10.cut'][1]);
    await expect.poll(async () => (await st(page)).town?.guide.key).toBe('master.' + branch); await pic('master');
    expect((await page.evaluate(() => Object.keys(window.__game.save.uses))).every((k: string) => FIXTURE.uses[k] === undefined)).toBe(true);

    // 天洞: its two rooms skipped, the shadow at full HP for a while, then a blow from its end; what is left of it by hand
    await page.evaluate((u) => { window.__game.uses(u); if (window.__game.state().lv < 42) window.__game.level(42); }, USES[branch] as Record<string, number>);
    await departTo(page, 10, tap); await expect.poll(async () => (await st(page)).mode).toBe('play'); await fastFights(page); await page.evaluate(() => { const G = window.__game; G.game.god = true; G.room(2); G.auto(true, { style: 'fast' }); });
    await expect.poll(async () => (await st(page)).shadow?.copies ?? null, { timeout: 20_000 }).toEqual(Object.keys(USES[branch]).slice(0, 3));
    // its HP held up every frame: looked after only when polled, a 发条师 beat it between two looks, before its sixth move (CI, PR 251)
    await page.evaluate(() => { const w = window as E; w.__hold = true; const f = (): void => { if (!w.__hold) return; const b = window.__game.game.boss; if (b && b.hp < b.maxHp * 0.5) b.hp = b.maxHp * 0.6; requestAnimationFrame(f); }; f(); });
    await expect.poll(() => page.evaluate(() => { const s = window.__game.stats().shadow as E; return Object.values(s as Record<string, { starts: number }>).reduce((n, m) => n + m.starts, 0); }), { timeout: 60_000 }).toBeGreaterThan(5); await pic('shadow');
    await page.evaluate(() => { (window as E).__hold = false; const b = window.__game.game.boss; b.hp = Math.min(b.hp, 1); });
    await expect.poll(async () => !!(await choice(page)), { timeout: 60_000, intervals: [50] }).toBe(true); await page.evaluate(() => window.__game.auto(false));
    await expect.poll(async () => { const c = await choice(page); return c.phase === 'lit' && c.t > 0.7; }, { timeout: 30_000 }).toBe(true); await pic('lit');
    await (await handOf(ctx, page, tap)).strike(end); await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 20_000 });
    const read: string[] = [];
    for (let i = 0; i < 14 && (await st(page)).scene === 'ovStory'; i++) { await expect(page.locator('#sTitle')).toHaveText(ENDINGS[end].title); const l = (await page.locator('#sLine').textContent())!; read.push(...l.split('\n')); if (l === ENDINGS.world[2].find((q) => q.if === branch)!.say) await pic('world'); await page.waitForTimeout(450); await go('#ovStory'); }
    expect(read.filter((t) => ENDINGS.world[2].some((l) => l.say === t))).toEqual([ENDINGS.world[2].find((l) => l.if === branch)!.say]);
    await expect(page.locator('#ovResult')).toHaveClass(/show/); await expect(page.locator('#rRecap')).toContainText('影子用了你的'); await pic('result'); await go('#rNext');
    await expect(page.locator('#ovCredits')).toHaveClass(/show/); await go('#ovCredits'); await expect.poll(() => page.locator('#ovCredits .panel').evaluate((n) => new DOMMatrix(getComputedStyle(n).transform).f)).toBe(0); await go('#ovCredits button[data-act="title"]');

    // 捞星 and 探底, a floor each, down by the real buttons, as the save has it after a reload (which forgets the seed: the floors would be others each time, CI, PR 273)
    await openGame(page); await page.evaluate((n) => window.__game.seed(n), 815); await go('#tCont'); await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.over');
    for (const mode of ['dig', 'abyss']) {
      await go('#bWell'); await go(`.wlRow[data-mode="${mode}"] button[data-well]`); await expect.poll(async () => (await st(page)).well?.d ?? null).toBe(1); await fastFights(page);
      await page.evaluate(() => { window.__game.game.god = true; window.__game.auto(true, { style: 'fast' }); }); 
      // the very frame the floor is cleared: normal speed again and the fighter off. He may stand in the lamp's light, and at `fastFights`' speed that
      // takes him home before a key is down (BACKLOG 228)
      await page.waitForFunction(() => { const G = window.__game, w = G.state().well as E; if (!w || !(w.lit || w.cage)) return false; G.speed(1); G.auto(false); return true; }, null, { polling: 'raf', timeout: 120_000 });
      // toward the 井口: the last enemy may have fallen to its right (CI, PR 253)
      const key = await page.evaluate(() => { const G = window.__game; return G.hero.x > G.D.well.gear.shaftX ? 'ArrowLeft' : 'ArrowRight'; }); await page.keyboard.down(key); await expect.poll(async () => (await st(page)).well?.d, { timeout: 30_000 }).toBe(2); await page.keyboard.up(key); await pic(mode); await page.evaluate(() => window.__game.goto('town')); await expect(page.locator('#ovTown')).toHaveClass(/show/);
    }
    expect(errors).toEqual([]); await ctx.close();
  });
}
