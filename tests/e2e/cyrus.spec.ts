import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 109: 星塔 on a first clear, on the three screens. Room 2: 艾米's grey statue lit with three real attacks
// (d7.amy). The boss room: 赛勒斯 in front of the astronomical clock (d7.engine); his wind-ups (星弹 with the orb gathering
// in his hand, 时针 with the hands falling on the spots, 星环 in rage) with the super-armor outline; 倒转: the hourglass
// turning (the weak spot flashing starlight white), coming off (d7.rewind, his HP back), and jammed by an interrupt with
// the sand spilt; beaten with a real attack he sits in the sand (d7.yield, the hero's d7.reply), the core comes out (this
// branch's Lv25 skill); through the door, the result's real button back to 落星镇: 艾米 at the guild door, 玛格 away, 皮普's town.d7.
const FIXTURE = { ...JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8')), cleared: 6, lv: 25, exp: 0 };
const bubbleKey = (page: Page) => page.evaluate(() => window.__game.state().bubble?.key ?? null);
function freezeWhen(page: Page, cond: string): Promise<void> {
  return page.evaluate((c) => new Promise<void>((done) => {
    const G = window.__game, f = new Function('e', 'G', `return ${c}`) as (e: unknown, g: unknown) => boolean;
    const check = () => { const e = G.game.boss; if (e && f(e, G)) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }), cond);
}
const unfreeze = (page: Page) => page.evaluate(() => { window.__game.game.frozen = false; });
/** Starts move `mv` the way his AI does (aimed the way he faces), the hero `dx` px in front of him. */
const startMove = (page: Page, mv: string, dx: number, rage = false) => page.evaluate(([m, d, r]) => {
  const G = window.__game, b = G.game.boss, h = G.hero;
  h.x = b.x + b.face * (d as number); h.y = b.y; b.face = h.x >= b.x ? 1 : -1;
  Object.assign(b, { state: 'wind', st: 0, mv: m, hitDone: false, jumped: false, mk: [], cdir: b.face, phase: r ? 2 : 1, brkCd: 0 });
}, [mv, dx, rage] as [string, number, boolean]);
const idle = (page: Page) => page.evaluate(() => { const b = window.__game.game.boss; Object.assign(b, { state: 'idle', st: 0, mv: '', cd: 99, phase: 1 }); });
const bossStatus = (page: Page) => page.evaluate(() => window.__game.state().monsters.find((m: { kind: string }) => m.kind === 'boss')?.status ?? null);
/** One real attack press (the key, or the touch button). */
const attack = async (page: Page, mobile: boolean) => { if (mobile) await page.tap('.b[data-a="atk"]'); else await page.keyboard.press('x'); };

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 星塔 — 艾米 lit, 赛勒斯's moves, 倒转 and its interrupt, sitting in the sand, 艾米 in 落星镇`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./');
    await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, FIXTURE);
    await openGame(page);
    await press(page, '#tCont', mobile);
    await departTo(page, 6, mobile);
    expect(await page.evaluate(() => window.__game.game.dungeon)).toBe(6);
    await page.evaluate(() => { window.__game.game.god = true; window.__game.room(1); });

    // room 2: 艾米's grey statue; the monsters sent away, three real attacks light her
    await page.evaluate(() => {
      const G = window.__game, s = G.ents.find((e: { prop?: { who?: string } }) => e.prop?.who === 'amy'), h = G.hero;
      for (const m of G.ents) if (m.kind !== 'prop') { m.x = 1000; m.hp = 1e9; m.maxHp = 1e9; m.cd = 99; }
      h.x = s.x - 26; h.y = s.y; h.face = 1;
    });
    await page.waitForTimeout(1500); // the room's name banner goes, for the picture
    await page.screenshot({ path: `${SHOTS}/${tag}_109_amy_grey.png` });
    await expect.poll(async () => { await attack(page, mobile); await page.waitForTimeout(350); return page.evaluate(() => !!window.__game.save.flags.rescued.amy); }, { timeout: 15_000 }).toBe(true);
    await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d7.amy');
    await page.screenshot({ path: `${SHOTS}/${tag}_109_amy_lit.png` });

    // the boss room: 时间能倒回去。我证明给你看。
    await page.evaluate(() => window.__game.room(2));
    await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d7.engine');
    await freezeWhen(page, `e.state !== 'spawn'`);
    await idle(page); await unfreeze(page);
    await page.screenshot({ path: `${SHOTS}/${tag}_109_engine.png` });

    // the wind-ups, frozen partway, each with the super-armor outline
    for (const [mv, dx, rage, at] of [['orb', 200, false, 0.4], ['hands', 160, false, 0.5], ['rewind', 120, false, 0.7], ['ring', 120, true, 0.9]] as const) {
      if (mv === 'rewind') await page.evaluate(() => { window.__game.game.boss.hp *= 0.8; });
      await startMove(page, mv, dx, rage);
      await freezeWhen(page, mv === 'hands' ? `e.state === 'act' && e.st > 0.5` : `e.state === 'wind' && e.mv === '${mv}' && e.st > ${at}`);
      if (mv !== 'hands') expect(await bossStatus(page), `${mv} wind-up has super armor`).toBe('armor');
      await page.screenshot({ path: `${SHOTS}/${tag}_109_${mv}.png` });
      await unfreeze(page);
      if (mv === 'rewind') {
        // it comes off: 看。伤口没有了。 and his HP is back
        await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d7.rewind');
        expect(await page.evaluate(() => { const b = window.__game.game.boss; return b.hp === b.maxHp && b.rewinds === 1; })).toBe(true);
        await page.screenshot({ path: `${SHOTS}/${tag}_109_rewound.png` });
      }
      await expect.poll(() => page.evaluate(() => ['recover', 'idle', 'walk'].includes(window.__game.game.boss.state)), { timeout: 8000 }).toBe(true);
      await idle(page);
    }

    // 倒转 interrupted by a real heavy hit (the third chain hit): the hourglass jams, the sand spills, nothing comes back
    await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.hp = b.maxHp * 0.7; b.brkCd = 0; });
    const hp0 = await page.evaluate(() => window.__game.game.boss.hp);
    await startMove(page, 'rewind', 30);
    await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; h.x = b.x - 30; h.y = b.y; h.face = 1; });
    // the wind-up is held open in the page (every frame) until the real hits interrupt it, so it never runs out between presses
    await page.evaluate(() => {
      const G = window.__game, hold = () => {
        const b = G.game.boss; if (!b || b.state === 'interrupted') return;
        if (b.state !== 'wind' || b.mv !== 'rewind') Object.assign(b, { state: 'wind', st: 0.2, mv: 'rewind', hitDone: false, jumped: false, mk: [], brkCd: 0 });
        else if (b.st > 0.9) b.st = 0.2;
        requestAnimationFrame(hold);
      };
      hold();
    });
    await expect.poll(async () => { await attack(page, mobile); await page.waitForTimeout(120); return page.evaluate(() => window.__game.game.boss.state); }, { timeout: 15_000, intervals: [50] }).toBe('interrupted');
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${tag}_109_jammed.png` });
    expect(await page.evaluate(() => window.__game.game.boss.hp)).toBeLessThanOrEqual(hp0);
    expect(await page.evaluate(() => window.__game.game.boss.rewinds)).toBe(1);

    // beaten: one real attack; he sits in the sand (我只是想让她们回来。), the hero answers (我也想活着。)
    await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; b.hp = 1; Object.assign(b, { state: 'idle', cd: 99 }); h.x = b.x - 30; h.y = b.y; h.face = 1; });
    await expect.poll(async () => { await attack(page, mobile); return page.evaluate(() => window.__game.game.boss?.end ?? ''); }, { timeout: 10_000 }).toBe('sit');
    await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d7.yield');
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `${SHOTS}/${tag}_109_yield.png` });
    await expect.poll(() => bubbleKey(page), { timeout: 8000 }).toBe('d7.reply');
    await expect.poll(() => page.evaluate(() => window.__game.state().skills.includes('bloodLink')), { timeout: 15_000 }).toBe(true);
    await page.waitForTimeout(3500); // the skill card goes
    expect(await page.evaluate(() => window.__game.game.boss.end)).toBe('sit');
    await page.evaluate(() => { const G = window.__game, h = G.hero; h.x = G.game.boss.x - 70; }); // step aside for the picture
    await page.waitForTimeout(100);
    await page.screenshot({ path: `${SHOTS}/${tag}_109_sit.png` });

    // through the door with the real key; the result's real button back to 落星镇
    await page.evaluate(() => { const h = window.__game.hero; h.x = 1100; });
    await page.keyboard.down('ArrowRight');
    await expect.poll(async () => (await page.evaluate(() => window.__game.state().mode)), { timeout: 30_000, intervals: [200] }).toBe('result');
    await page.keyboard.up('ArrowRight');
    await expect(page.locator('#rNext')).toHaveAttribute('data-act', 'town');
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    // the town picture fills in its state when it is drawn: wait for it
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key ?? null)).toBe('town.d7');
    const town = await page.evaluate(() => window.__game.state().town);
    expect(town?.guide.key).toBe('town.d7'); expect(town?.guide.who).toBe('pip');
    const ids = town?.people.map((p: { id: string }) => p.id) ?? [];
    expect(ids).toContain('amy'); expect(ids).not.toContain('mag');
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${tag}_109_town.png` });
    expect(await page.evaluate(() => window.__game.save.cleared)).toBe(7);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
