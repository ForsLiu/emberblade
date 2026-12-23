import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 183 (SPEC M6 16., reports/171-终幕试玩.md 建议 3): 灵阵师 with a 亡灵骑士 and 统领 out brings 你的影子 down with real
// blows; hands off, the three spots light up and the summons, still out, decide nothing (screenshot
// `{d,l,p}_183_lit.png`: behind the hand, the hollow and the light, faint; how faint, and the looks of each move, are
// tests/unit/effects183.test.ts; every copied move in the game itself is echo165.spec.ts).
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 灵阵师's summons stay out behind the three spots`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./');
    await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, { ...FIXTURE, branch: 'rune' });
    await openGame(page);
    await press(page, '#tCont', mobile); await press(page, '#ovTown button[data-act="depart"]', mobile);
    await page.locator('#dgList button[data-dg="10"]').scrollIntoViewIfNeeded(); await press(page, '#dgList button[data-dg="10"]', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    await page.evaluate(() => { const G = window.__game; Object.assign(G.D.growth.dodge, { min: 1, max: 1 }); G.awaken(); G.bar(['deathKnight', 'commander', ...Array(12).fill(null)]); G.room(2); });
    await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; return b && b.bid === 'shadow' && b.state !== 'spawn'; }), { timeout: 10_000 }).toBe(true);
    const place = (hp?: number) => page.evaluate((n) => { const G = window.__game, b = G.game.boss, h = G.hero; G.game.talk = []; Object.assign(b, { x: 420, y: 222, cd: 99, ...(n ? { hp: n } : {}) }); b.tide.t = 99; Object.assign(h, { x: 384, y: 222, face: 1, hp: h.maxHp, mp: h.maxMp }); }, hp);
    const blow = () => (mobile ? page.locator('.b[data-a="atk"]').tap() : page.keyboard.press('KeyX'));
    await place();
    // both out by their real keys (a phone in this test has a keyboard too: the touch buttons are skillpage.spec.ts's)
    await page.keyboard.press('KeyA'); await expect.poll(() => page.evaluate(() => window.__game.state().summons.length)).toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(() => window.__game.state().hero.move)).toBeNull();
    await page.keyboard.press('KeyS'); await expect.poll(() => page.evaluate(() => window.__game.state().awake?.id)).toBe('commander');
    await expect.poll(() => page.evaluate(() => window.__game.state().hero.move)).toBeNull();
    await place(1);
    await expect.poll(async () => { await blow(); return page.evaluate(() => !!window.__game.state().choice); }, { timeout: 8_000, intervals: [60] }).toBe(true);
    await page.waitForFunction(() => { const G = window.__game, c = G.game.choice; if (c?.phase !== 'lit' || c.t < 0.7) return false; G.game.frozen = true; return true; }, undefined, { polling: 'raf', timeout: 15_000 });
    await page.screenshot({ path: `${SHOTS}/${tag}_183_lit.png` });
    expect(await page.evaluate(() => { const s = window.__game.state(); return [s.choice.end, s.summons.length > 0, s.awake?.id]; })).toEqual([null, true, 'commander']);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
