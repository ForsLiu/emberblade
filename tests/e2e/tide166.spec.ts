import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 166 (SPEC M6 7., docs/ART.md 特效·夜潮, 物件·举灯的光, 界面·灯的一排): with all twelve lit, 你的影子's first 夜潮 is
// stopped by 老霍克's lamp: the light, "老霍克的灯", his line, no HP lost; bent over, the shadow is interrupted by a real 重劈.
// With no lamp (`__game.lamps(0)`) a real jump sees the tide through and a hero who stands there is hit.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
const LIT = ['hock', 'bruno', 'tilly', 'harold', 'finn', 'lyra', 'grin', 'toby', 'amy', 'mag', 'king', 'selene'];
const shot = async (page: Page, name: string) => { await page.waitForTimeout(120); await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
/** Freezes the game on the first drawn frame `cond` (a JS expression on `e` the shadow, `h` the hero, `p` the tide, `d` how far it is from the hero) holds. */
const freezeWhen = (page: Page, cond: string): Promise<void> => page.evaluate((c) => new Promise<void>((done, fail) => {
  const G = window.__game, f = new Function('e', 'h', 'p', 'd', `return ${c}`) as (...a: unknown[]) => boolean, t0 = performance.now();
  const check = () => {
    const e = G.game.boss, h = G.hero, p = G.projs.find((q: any) => q.k === 'ring' && q.A.timed), d = p ? Math.hypot(h.x - p.x, (h.y - p.y) * p.A.yScale) - p.r : Infinity;
    if (e && f(e, h, p, d)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 25000) fail(new Error(`${c} never happened: ${e?.state} ${e?.mv} ${e?.tide?.t}`)); else requestAnimationFrame(check);
  };
  check();
}), cond);
const thaw = (page: Page): Promise<void> => page.evaluate(() => { window.__game.game.frozen = false; });
/** The hero at x 440 with full HP, the shadow `dx` px to the right with nothing else to do, 夜潮 due now. */
const due = (page: Page, dx: number): Promise<void> => page.evaluate((d) => {
  const G = window.__game, h = G.hero, e = G.game.boss; G.projs.length = 0;
  Object.assign(h, { x: 440, y: 222, z: 0, vx: 0, vy: 0, vz: 0, face: 1, state: 'idle', move: null, mkey: null, inv: 0, hp: h.maxHp });
  Object.assign(e, { x: 440 + d, y: 222, kb: 0, vx: 0, vy: 0, state: 'idle', st: 0, mv: '', cd: 99, brkCd: 0 }); e.tide.t = 0; G.game.frozen = false;
}, dx);

/** Whether the bubble is all on the screen, and over a touch key. */
const covered = (page: Page): Promise<{ in: boolean; btns: boolean }> => page.evaluate(() => { const b = window.__game.state().bubble, rs = [...document.querySelectorAll('#btns > *')].map((n) => n.getBoundingClientRect()); return { in: b.x >= 0 && b.x + b.w <= innerWidth && b.y + b.h <= innerHeight, btns: rs.some((r) => r.width > 0 && b.x < r.right && b.x + b.w > r.left && b.y < r.bottom && b.y + b.h > r.top) }; });

for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'rune'], ['l', VIEWPORTS.landscape, true, 'saint'], ['p', VIEWPORTS.portrait, true, 'blood']] as const) {
  test(`${tag}: 夜潮 stopped by 老霍克's lamp, the shadow interrupted; with no lamp jumped, or taken`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./');
    await page.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
    }, { ...FIXTURE, branch, flags: { ...FIXTURE.flags, rescued: Object.fromEntries(LIT.map((k) => [k, true])) } });
    await openGame(page);
    await press(page, '#tCont', mobile);
    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await page.locator('#dgList button[data-dg="10"]').scrollIntoViewIfNeeded(); await press(page, '#dgList button[data-dg="10"]', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    await page.evaluate(() => { const G = window.__game; G.seed(166); Object.assign(G.D.growth.dodge, { min: 1, max: 1 }); G.room(2); });
    await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; return b && b.bid === 'shadow' && b.state !== 'spawn'; }), { timeout: 10_000 }).toBe(true);
    // the first comes by itself ten seconds in, the other moves held back
    await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; Object.assign(b, { x: 600, cd: 99 }); Object.assign(h, { x: 440, y: 222, hp: h.maxHp }); });
    expect(await page.evaluate(() => { const s = window.__game.state().shadow; return [s.lamps, s.tide > 8]; })).toEqual([12, true]);

    await freezeWhen(page, "e.state === 'wind' && e.mv === 'tide' && e.st > 0.9"); await shot(page, `${tag}_166_in`);
    const hp = await page.evaluate(() => { const h = window.__game.hero; return h.hp; });
    await thaw(page); await freezeWhen(page, 'p && p.r > 45'); await shot(page, `${tag}_166_out`);
    await thaw(page); await freezeWhen(page, "e.state === 'bent' && e.st > 0.2"); await shot(page, `${tag}_166_lamp`);
    expect(await page.evaluate(() => { const s = window.__game.state(); return [s.shadow.lamps, s.lampName, s.bubble?.key, s.bubble?.text, s.shadow.open > 2]; })).toEqual([11, '老霍克的灯', 'lamp.hock', '三更天。灯，亮着。', true]);
    expect((await page.evaluate(() => window.__game.state())).keyHint).toBe(false); // the keyboard hint is not under them (review 166)
    // the line and the name are on the screen, clear of the touch buttons
    expect(await covered(page)).toEqual({ in: true, btns: false });
    // the wave goes past: no HP lost; a real chain, its third blow heavy, interrupts the shadow bent over (cooldown or no)
    await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.x = G.hero.x + 52; b.brkCd = 5; G.hero.face = 1; G.game.frozen = false; });
    const atk = async () => { if (mobile) await page.tap('.b[data-a="atk"]'); else await page.keyboard.press('KeyX'); };
    await expect.poll(async () => { await atk(); return page.evaluate(() => window.__game.game.boss.state); }, { timeout: 5_000, intervals: [60] }).toBe('interrupted');
    await freezeWhen(page, "e.state === 'interrupted'"); await shot(page, `${tag}_166_broken`);
    expect(await page.evaluate(() => window.__game.hero.hp)).toBeGreaterThanOrEqual(hp);
    expect(await page.evaluate(() => { const s = window.__game.stats(); return [s.dmgTaken, s.shadow.tide.lamps]; })).toEqual([0, ['hock']]);

    // interrupted while it is drawn in: the next lamp all the same, 布鲁诺's, the shadow down as long as bent over (BACKLOG 171; drawn in slower, a real chain has the time under load)
    await page.evaluate(() => { const G = window.__game; G.game.talk = []; G.D.bosses.shadow.attacks.tide.wind = 5; }); await due(page, 52);
    await expect.poll(async () => { await atk(); return page.evaluate(() => window.__game.game.boss.state); }, { timeout: 5_000, intervals: [60] }).toBe('interrupted');
    await freezeWhen(page, "e.state === 'interrupted' && e.st > 0.25"); await shot(page, `${tag}_166_broken_lamp`);
    expect(await page.evaluate(() => { const G = window.__game, s = G.state(), t = G.stats().shadow.tide; return [t.broke, t.lamps, s.lampName, G.game.boss.bentLeft > 2.5]; })).toEqual([1, ['hock', 'bruno'], '布鲁诺的灯', true]);
    await page.evaluate((w) => { window.__game.D.bosses.shadow.attacks.tide.wind = w; }, 1.6);

    // no lamp: a real jump as it comes
    await page.evaluate(() => { const G = window.__game; G.lamps(0); G.game.talk = []; }); await due(page, 200);
    await freezeWhen(page, 'p && d < 45'); await shot(page, `${tag}_166_near`);
    if (mobile) await page.tap('.b[data-a="jump"]'); else await page.keyboard.press('Space');
    await thaw(page); // the press waits in the input buffer while the game is frozen: no race with the wave
    await freezeWhen(page, 'p && d < -30'); expect(await page.evaluate(() => window.__game.stats().dmgTaken)).toBe(0);
    // the same by the right wall, where the touch keys are
    await page.evaluate(() => { const G = window.__game; G.lamps(1); G.game.talk = []; G.save.flags.seen = G.save.flags.seen.filter((k: string) => k !== 'lamp.hock'); }); await due(page, -200);
    await page.evaluate(() => { const G = window.__game; G.hero.x = 975; G.game.boss.x = 800; }); await freezeWhen(page, "e.state === 'bent' && e.st > 0.2"); await shot(page, `${tag}_166_wall`);
    expect((await page.evaluate(() => window.__game.state())).bubble?.key).toBe('lamp.hock'); expect(await covered(page)).toEqual({ in: true, btns: false });
    // standing there
    await due(page, 200); await expect.poll(() => page.evaluate(() => window.__game.stats().shadow.tide.hits), { timeout: 10_000 }).toBe(1);
    expect(await page.evaluate(() => window.__game.stats().dmgTaken)).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
