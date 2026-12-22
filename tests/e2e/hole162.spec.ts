import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, fastFights, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 162 (SPEC M6 3.): 天洞 while it is still being built. A player's page never shows it (the select screen after
// 观星台 has its two groups, 捞星 and 探底 stay open); `__game` walks in, and with ?dev the third group's real button does.
// Its two monster rooms are fought through by the auto-fighter. 墨影's 连斩 and 影跃 with its aim band, the ripples, the lamps
// of 落星镇 underfoot and the boss room are shot in all three views.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
const HOLE = 10;
const st = (page: Page) => page.evaluate(() => window.__game.state());
const shot = async (page: Page, name: string) => { await page.waitForTimeout(120); await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

/** Freezes the game on the first frame where 墨影 satisfies `cond` (a JS expression on `e`). */
const freezeWhen = (page: Page, cond: string): Promise<void> => page.evaluate((c) => new Promise<void>((done, fail) => {
  const G = window.__game, f = new Function('e', `return ${c}`) as (e: unknown) => boolean, t0 = performance.now();
  const check = () => {
    const e = G.ents.find((m: { kind: string; dead?: boolean }) => m.kind === 'inkshade' && !m.dead);
    if (e && f(e)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 12000) fail(new Error(`${c} never happened`)); else requestAnimationFrame(check);
  };
  check();
}), cond);

/** One 墨影 left in the room, `dx` px in front of the hero at (400, 222), ready to act. */
const only = (page: Page, dx: number): Promise<void> => page.evaluate((d) => {
  const G = window.__game, h = G.hero, m = G.ents.find((e: { kind: string }) => e.kind === 'inkshade');
  G.game.frozen = false; for (const e of G.ents) if (e !== m) e.remove = true;
  Object.assign(h, { x: 400, y: 222, vx: 0, vy: 0, face: 1, state: 'idle', inv: 0 });
  Object.assign(m, { x: 400 + d, y: 222, state: 'idle', st: 0, inv: 0, cd: 0, hp: m.maxHp });
}, dx);

for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'saint'], ['l', VIEWPORTS.landscape, true, 'blood'], ['p', VIEWPORTS.portrait, true, 'rune']] as const) {
  test(`${tag}: 天洞 hidden from players, open with ?dev; its two rooms, 墨影 and the scenery (${branch})`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./');
    await page.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
    }, { ...FIXTURE, branch });

    // a player: two groups, ten dungeons; the well's three ways still open
    await openGame(page);
    await press(page, '#tCont', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect(await page.evaluate(() => { const g = window.__game.save; return [g.beat, g.cleared, g.over, g.endings, g.flags.shards]; })).toEqual([true, 10, false, [], []]);
    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await expect(page.locator('#dgList .dgGroup')).toHaveText(['第一章《落星边境》', '第二章《冬至》']);
    await expect(page.locator('#dgList button[data-dg]')).toHaveCount(10);

    // ?dev: the third group, entered by its real button
    await openGame(page, '?dev');
    await press(page, '#tCont', mobile);
    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await expect(page.locator('#dgList .dgGroup')).toHaveText(['第一章《落星边境》', '第二章《冬至》', '终幕《天洞》']);
    const go = page.locator(`#dgList button[data-dg="${HOLE}"]`);
    await expect(go).toHaveText('天洞'); await expect(go).toBeEnabled();
    await go.scrollIntoViewIfNeeded(); await shot(page, `${tag}_162_select`);
    await page.evaluate(() => window.__game.seed(162));
    await press(page, `#dgList button[data-dg="${HOLE}"]`, mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    await expect.poll(async () => (await st(page)).bubble?.key, { timeout: 5_000 }).toBe('hole.in');
    await page.evaluate(() => { window.__game.game.god = true; });
    await page.waitForTimeout(900); await shot(page, `${tag}_162_room1`);

    // 墨影: 连斩, then 影跃 along its band, through the hero and round again
    await only(page, 38);
    await freezeWhen(page, "e.state === 'wind' && e.mv === 'double' && e.st > 0.35"); await shot(page, `${tag}_162_cut_wind`);
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, "e.state === 'double' && e.rec === 1"); await shot(page, `${tag}_162_cut1`);
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, "e.state === 'double' && e.rec === 2 || e.state === 'recover'"); await shot(page, `${tag}_162_cut2`);
    await only(page, 110);
    await freezeWhen(page, "e.state === 'wind' && e.mv === 'leap' && e.st > 0.6"); await shot(page, `${tag}_162_leap_wind`);
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, "e.state === 'lunge' && e.st > 0.12"); await shot(page, `${tag}_162_leap`);
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, "e.state === 'recover' && e.mv === 'leap'");
    expect(await page.evaluate(() => { const G = window.__game, m = G.ents.find((e: { kind: string }) => e.kind === 'inkshade'); return 400 - m.x; }), 'it ran through to the other side').toBeGreaterThan(40);
    await shot(page, `${tag}_162_leap_end`);
    await page.evaluate(() => { window.__game.game.frozen = false; });

    // both rooms fought through, then the boss room (你的影子, tests/e2e/shadow164.spec.ts)
    await fastFights(page); await page.evaluate(() => window.__game.auto(true));
    await expect.poll(async () => { const s = await st(page); return s.room === 1; }, { timeout: 120_000 }).toBe(true);
    await expect.poll(async () => { const s = await st(page); return s.room === 2 && s.monsters.some((m: { kind: string; state: string }) => m.kind === 'boss' && m.state !== 'spawn'); }, { timeout: 120_000 }).toBe(true);
    await page.evaluate(() => window.__game.auto(false));
    await shot(page, `${tag}_162_boss`);
    expect(await page.evaluate(() => { const G = window.__game; return [G.game.boss.shade, G.save.cleared, G.state().dungeon]; })).toEqual([false, 10, HOLE]); // 你的影子 itself since BACKLOG 164, no 星影
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
