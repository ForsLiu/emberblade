import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 166b (SPEC M6 8., docs/ART.md 你的影子 倒下以后, 《归天》《斩影》《新月》): 你的影子 falls to a real blow; three seconds of
// real attack presses decide nothing; let go, the three spots light up, all in the view; walked to with real arrow keys or
// the real joystick, each struck with real keys, for each of the three endings. The shows looked at frame by frame.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
const shot = async (page: Page, name: string) => { await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
/** Freezes the game on the first drawn frame `cond` (a JS expression on `c`, game.choice) holds. */
const freezeWhen = (page: Page, cond: string): Promise<void> => page.evaluate((q) => new Promise<void>((done, fail) => {
  const G = window.__game, f = new Function('c', `return ${q}`) as (c: unknown) => boolean, t0 = performance.now();
  const check = () => { const c = G.game.choice; if (c && f(c)) { G.game.frozen = true; requestAnimationFrame(() => requestAnimationFrame(() => done())); } else if (performance.now() - t0 > 20000) fail(new Error(`${q} never happened: ${c?.phase} ${c?.t}`)); else requestAnimationFrame(check); };
  check();
}), cond);
const thaw = (page: Page): Promise<void> => page.evaluate(() => { window.__game.game.frozen = false; });
const choice = (page: Page) => page.evaluate(() => window.__game.state().choice);

for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'saint'], ['l', VIEWPORTS.landscape, true, 'blood'], ['p', VIEWPORTS.portrait, true, 'rune']] as const) for (const end of ['cut', 'star', 'moon'] as const) {
  test(`${tag}: the last blow on 你的影子 (${branch}): mashing decides nothing, then ${end} by real keys`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), cdp = mobile ? await ctx.newCDPSession(page) : null;
    const atk = async () => { if (mobile) await page.tap('.b[data-a="atk"]'); else await page.keyboard.press('KeyX'); };
    const jump = async () => { if (mobile) await page.tap('.b[data-a="jump"]'); else await page.keyboard.press('Space'); };
    /** Walks along the room with the real arrow keys or a finger on the real joystick until the hero is past `x`. */
    const walkTo = async (x: number): Promise<void> => {
      const dir = await page.evaluate((to) => Math.sign(to - window.__game.hero.x), x), there = () => page.waitForFunction(([to, d]) => (to - window.__game.hero.x) * d <= 3, [x, dir] as const, { polling: 'raf', timeout: 15_000 });
      if (!cdp) { const k = dir > 0 ? 'ArrowRight' : 'ArrowLeft'; await page.keyboard.down(k); await there(); await page.keyboard.up(k); return; }
      const [jx, jy] = await page.evaluate(() => { const r = document.getElementById('joy')!.getBoundingClientRect(); return [r.left + r.width * 0.4, r.top + r.height * 0.6]; });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: jx, y: jy }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: jx + dir * 30, y: jy }] });
      await there(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await page.goto('./');
    await page.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
    }, { ...FIXTURE, branch });
    await openGame(page, '?dev');
    await press(page, '#tCont', mobile);
    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await page.locator('#dgList button[data-dg="10"]').scrollIntoViewIfNeeded(); await press(page, '#dgList button[data-dg="10"]', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    await page.evaluate(() => { const G = window.__game; Object.assign(G.D.growth.dodge, { min: 1, max: 1 }); G.room(2); });
    await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; return b && b.bid === 'shadow' && b.state !== 'spawn'; }), { timeout: 10_000 }).toBe(true);
    // 《归天》 with too few 影子碎片: the hand is a fist
    await page.evaluate((few) => { const G = window.__game, b = G.game.boss, h = G.hero; G.game.talk = []; if (few) G.save.flags.shards.length = 2; Object.assign(b, { x: 380, y: 222, cd: 99, hp: 1 }); b.tide.t = 99; Object.assign(h, { x: 344, y: 222, face: 1, hp: h.maxHp }); }, end === 'star');

    // down it goes to a real blow, and three seconds of pressing on against it: nothing lights, nothing is struck
    await expect.poll(async () => { await atk(); return !!(await choice(page)); }, { timeout: 5_000, intervals: [60] }).toBe(true);
    // its last line stands clear under the pickup lines (review 166b): both pieces picked up, the line still up
    const over = page.waitForFunction(() => { const G = window.__game, b = G.state().bubble; return G.game.msgs.length >= 2 && b?.key === 'hole.still' ? { low: G.msgLow, y: b.y } : null; }, undefined, { polling: 'raf', timeout: 10_000 }).then((q) => q.jsonValue());
    const t0 = Date.now(), seen = new Set<string>(); let taken = false;
    while (Date.now() - t0 < 3000) { await atk(); const c = await choice(page); seen.add(c.phase); if (!taken && Date.now() - t0 > 1500) { taken = true; await shot(page, `${tag}_166b_${end}_kneel`); } }
    const gap = await over; expect(gap!.low!, 'the pickup lines end above its bubble').toBeLessThanOrEqual(gap!.y);
    expect([...seen].filter((p) => p !== 'still' && p !== 'wait'), 'mashing').toEqual([]);
    expect(await page.evaluate(() => { const s = window.__game.state(); return [s.choice.end, s.doorOpen, s.mode]; })).toEqual([null, false, 'play']);

    // hands off: they light up, all three in the view
    await freezeWhen(page, "c.phase === 'lit' && c.t > 0.7"); await shot(page, `${tag}_166b_${end}_lit`);
    const view = await page.evaluate(() => { const G = window.__game, v = G.view, s = G.state(), l = s.camX + v.x0; return { l, r: l + v.w, xs: Object.values(s.choice.spots).map((p: any) => p.x), f: G.game.choice.e.face, spots: s.choice.spots, open: s.choice.open }; });
    for (const x of view.xs) { expect(x).toBeGreaterThan(view.l); expect(x).toBeLessThan(view.r); }
    expect([view.f, view.open]).toEqual([1, end !== 'star']); await thaw(page);

    // walk there and strike
    const n0 = await page.evaluate(() => window.__game.save.endings.length);
    if (end === 'cut') { if (await page.evaluate(() => window.__game.hero.x > window.__game.game.choice.e.x)) await walkTo(view.spots.hollow.x + 60); await walkTo(view.spots.hollow.x + ((await page.evaluate(() => window.__game.hero.x > window.__game.game.choice.e.x)) ? 34 : -34)); }
    else if (end === 'star') await walkTo(view.spots.star.x - 12);
    else await walkTo(view.spots.hand.x - 28);
    if (end === 'star') {
      await atk(); await page.waitForTimeout(500); expect((await choice(page)).end, 'on the ground the star is out of reach').toBeNull();
      await expect.poll(async () => { await jump(); await page.waitForTimeout(110); await atk(); await page.waitForTimeout(500); return (await choice(page)).end; }, { timeout: 15_000 }).toBe('star');
    } else await expect.poll(async () => { await atk(); return (await choice(page)).end; }, { timeout: 15_000, intervals: [120] }).toBe(end);
    expect(await page.evaluate(() => { const s = window.__game.state(); return [s.over, s.endings.length, s.endings.at(-1), window.__game.stored().endings.at(-1), s.bubble?.key]; })).toEqual([true, n0 + 1, end, end, `end.${end}`]);
    for (const at of [0.7, 1.4, 2.1, 3.3, 4.6, 5.7, 6.8]) { await freezeWhen(page, `c.phase === 'show' && c.t > ${at}`); await shot(page, `${tag}_166b_${end}_${at}`); await thaw(page); }
    await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 15_000 });
    expect(await page.evaluate(() => window.__game.stats().maxLock)).toBeLessThanOrEqual(8.05);
    await press(page, '#ovResult button[data-act="town"]', mobile);
    // the title after it: its own picture again, no moon, no star (review 166b)
    await page.evaluate(() => window.__game.goto('title')); expect(await choice(page)).toBeNull(); await shot(page, `${tag}_166b_${end}_title`);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
