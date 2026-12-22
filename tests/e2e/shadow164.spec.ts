import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 164 (SPEC M6 5., docs/ART.md 首领·你的影子): 天洞's boss room (still only with ?dev). 你的影子 comes down, says 不。
// and the hero answers; the HP bar reads "Lv 42 你的影子"; its three outlines by branch; the hollow in its chest at rest
// (dark gold edge), in a wind-up (starlight white), in rage (red); 大横斩, 烟鞭 and the ink drawn in for 夜潮; a real heavy
// hit (the third blow of the chain) on a wind-up interrupts it.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
const HOLE = 10;
const shot = async (page: Page, name: string) => { await page.waitForTimeout(120); await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
/** Waits until the shadow satisfies `cond` (a JS expression on `e`) and freezes there. */
const freezeWhen = (page: Page, cond: string): Promise<void> => page.evaluate((c) => new Promise<void>((done, fail) => {
  const G = window.__game, f = new Function('e', `return ${c}`) as (e: unknown) => boolean, t0 = performance.now();
  const check = () => { const e = G.game.boss; if (e && f(e)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 12000) fail(new Error(`${c} never happened`)); else requestAnimationFrame(check); };
  check();
}), cond);
/** The hero at (440, 222), the shadow `dx` px away, winding up move `mv`. */
const begin = (page: Page, mv: string, dx = 76, phase = 1): Promise<void> => page.evaluate(([m, d, p]) => {
  const G = window.__game, h = G.hero, e = G.game.boss; G.game.frozen = false;
  Object.assign(h, { x: 440, y: 222, z: 0, vx: 0, vy: 0, face: 1, state: 'idle', move: null, mkey: null, inv: 0, hp: h.maxHp });
  Object.assign(e, { x: 440 + (d as number), y: 222, kb: 0, vx: 0, vy: 0, face: -1, cdir: -1, state: 'wind', st: 0, mv: m, hitDone: false, jumped: false, mk: [], brkCd: 0, phase: p });
}, [mv, dx, phase] as const);

for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'blood'], ['l', VIEWPORTS.landscape, true, 'rune'], ['p', VIEWPORTS.portrait, true, 'saint']] as const) {
  test(`${tag}: 你的影子 in the boss room: its outline, the hollow, its two moves, rage and the interrupt (${branch})`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./');
    await page.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
    }, { ...FIXTURE, branch });
    await openGame(page, '?dev');
    await press(page, '#tCont', mobile);
    await press(page, '#ovTown button[data-act="depart"]', mobile);
    const go = page.locator(`#dgList button[data-dg="${HOLE}"]`); await go.scrollIntoViewIfNeeded();
    await press(page, `#dgList button[data-dg="${HOLE}"]`, mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    await page.evaluate(() => { const G = window.__game; G.seed(164); G.game.god = true; G.game.talk = []; G.room(2); });

    // it comes down; 不。 then the hero's answer
    await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; return b && [b.bid, b.shade, b.lv, b.state !== 'spawn']; }), { timeout: 10_000 }).toEqual(['shadow', false, 42, true]);
    await expect.poll(async () => (await page.evaluate(() => window.__game.state())).bubble?.key, { timeout: 5_000 }).toBe('hole.no');
    await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.cd = 99; b.x = 520; G.hero.x = 420; });
    await shot(page, `${tag}_164_no`);
    await expect.poll(async () => (await page.evaluate(() => window.__game.state())).bubble?.key, { timeout: 5_000 }).toBe('hole.reply');
    await shot(page, `${tag}_164_reply`);
    await page.evaluate(() => { window.__game.game.talk = []; });

    // at rest and walking
    await freezeWhen(page, "e.state === 'idle' || e.state === 'walk'"); await shot(page, `${tag}_164_idle`);

    // 大横斩: the wind-up (on a frame the hollow flashes), the cut
    await begin(page, 'sweep'); await freezeWhen(page, "e.state === 'wind' && e.st > 0.6 && Math.floor(window.__game.game.atime * 12) % 2 === 0"); await shot(page, `${tag}_164_sweep_wind`);
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, "e.state === 'act' && e.st > 0.08"); await shot(page, `${tag}_164_sweep`);
    // 烟鞭
    await begin(page, 'whip'); await freezeWhen(page, "e.state === 'wind' && e.st > 0.6"); await shot(page, `${tag}_164_whip_wind`);
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, "e.state === 'act' && e.st > 0.08"); await shot(page, `${tag}_164_whip`);
    // 夜潮's wind-up (its timetable comes with 166)
    await begin(page, 'tide', 120); await freezeWhen(page, "e.state === 'wind' && e.st > 1.1"); await shot(page, `${tag}_164_tide_wind`);

    // half its HP: rage, 不！, the hollow's edge red
    await page.evaluate(() => { const G = window.__game, b = G.game.boss; Object.assign(b, { state: 'idle', st: 0, cd: 99, hp: Math.floor(b.maxHp / 2) - 1, phase: 1 }); G.game.frozen = false; });
    await expect.poll(async () => (await page.evaluate(() => window.__game.state())).bubble?.key, { timeout: 5_000 }).toBe('hole.half');
    await freezeWhen(page, "e.phase === 2 && (e.state === 'idle' || e.state === 'walk')"); await shot(page, `${tag}_164_rage`);

    // a real chain of blows on a wind-up: the third, heavy one interrupts it
    await page.evaluate(() => { window.__game.game.talk = []; });
    await begin(page, 'tide', 56);
    const hit = async () => { if (mobile) await page.tap('.b[data-a="atk"]'); else await page.keyboard.press('KeyX'); };
    await expect.poll(async () => { await hit(); return page.evaluate(() => window.__game.game.boss.state); }, { timeout: 5_000, intervals: [60] }).toBe('interrupted');
    await freezeWhen(page, "e.state === 'interrupted'"); await shot(page, `${tag}_164_broken`);
    expect(await page.evaluate(() => window.__game.game.boss.brkCd)).toBeGreaterThan(3);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
