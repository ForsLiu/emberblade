import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 154 (SPEC M5.5 残光总表, docs/ART.md 残光的特效): in the 修炼场, each branch with its own two 残光 ticked on, by the
// real skill keys: 血刃 — 鲜血链接 then 暴走 (放血's blood-red mist and the HP pressed down), the line timing out (血债's burst
// and blood wave); 灵阵师 — 冰魂阵 (阵眼's short pillar and ring), 降灵 (回阵's light at the chest, then the circle back at
// the feet); 剑圣 — 换剑 to 太刀 (剑鸣's light), 拔刀术 held a second past full (蓄锋's rings on the sheath) and let go (its
// lights after the cut). Frozen and stepped a frame at a time; the rules are in tests/unit/well154.test.ts, the screenshots
// are for looking at.

type Tally = Record<string, { n: number; dmg: number }>;
const tally = (page: Page): Promise<Tally> => page.evaluate(() => window.__game.stats().boons as Tally);
const codeOf = async (page: Page, k: string): Promise<string> => {
  const c = await page.evaluate((id) => { const G = window.__game, i = G.bar().indexOf(id); return G.D.skillbar.keys[i]?.[0] as string | undefined; }, k);
  expect(c, `${k} on the bar`).toBeTruthy(); return c!;
};

for (const [tag, vp] of [['d', VIEWPORTS.desktop]] as const) { // the 修炼场 (a dev tool) panel covers a phone's view: the desktop only
  test(`${tag}: each branch's two 残光 in the 修炼场`, async ({ browser }) => {
    test.setTimeout(150_000);
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./?dev&dojo&seed=154');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    const step = async (n = 1): Promise<void> => {
      for (let i = 0; i < n; i++) { await page.evaluate(() => { window.__game.game.stepN = 1; }); await page.waitForFunction(() => window.__game.game.stepN === 0); }
    };
    const stepUntil = async (what: string, fn: () => Promise<boolean>, max = 900): Promise<void> => {
      for (let n = 0; n < max; n++) { if (await fn()) return; await step(); }
      throw new Error(`${what}: not within ${max} frames`);
    };
    const freeze = (on: boolean) => page.evaluate((f) => { window.__game.game.frozen = f; }, on);
    /** The branch, its two boons on, the hero at x 200 facing right with full HP, one skeleton `dx` px ahead. */
    const setUp = async (b: string, ids: string[], dx: number): Promise<void> => {
      await freeze(false);
      await page.evaluate(([br, list]) => {
        const G = window.__game; G.branch(br); G.dojo.reset(); G.dojo.clearFoes();
        G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } });
        for (const id of list as string[]) G.boon(id);
      }, [b, ids] as const);
      await page.evaluate(() => window.__game.dojo.spawn('skeleton', { act: false }));
      await page.waitForFunction(() => window.__game.ents.some((m: { foe?: object; state: string }) => m.foe && m.state !== 'spawn'));
      await freeze(true);
      await page.evaluate((x) => {
        const G = window.__game, h = G.hero, s = G.ents.find((m: { foe?: object }) => m.foe);
        h.x = 200; h.y = 222; h.face = 1; h.vx = 0; h.hp = h.maxHp; for (const k in h.cds) h.cds[k] = 0;
        s.x = h.x + x; s.y = h.y; s.vx = 0; s.hp = s.maxHp = 1e8;
        for (const p of G.ents.filter((e: { kind: string }) => e.kind === 'post')) p.x = 900; // the posts out of the way
      }, dx);
    };
    const press = async (k: string): Promise<void> => { const c = await codeOf(page, k); await page.keyboard.down(c); await step(); await page.keyboard.up(c); };

    // 血刃: 鲜血链接 (3 s here, to see it snap), 暴走 from full HP
    await setUp('blood', ['bleedOut', 'bloodDebt'], 60);
    await page.evaluate(() => { window.__game.D.skills.bloodLink.link.time = 3; });
    await press('bloodLink');
    await stepUntil('the line ties', () => page.evaluate(() => !!window.__game.state().link));
    await stepUntil('鲜血链接 over', () => page.evaluate(() => window.__game.hero.state === 'idle'));
    await press('frenzy');
    await stepUntil('放血', async () => ((await tally(page)).bleedOut?.n ?? 0) >= 1);
    await step(3);
    const hp = await page.evaluate(() => window.__game.hero.hp / window.__game.hero.maxHp);
    expect(hp).toBeLessThanOrEqual(0.3 + 1e-6);
    await page.screenshot({ path: `${SHOTS}/${tag}_154_bleed.png` });
    await stepUntil('血债', async () => ((await tally(page)).bloodDebt?.n ?? 0) >= 1, 400);
    await step(3);
    expect((await tally(page)).bloodDebt.dmg).toBeGreaterThan(0);
    await page.screenshot({ path: `${SHOTS}/${tag}_154_debt.png` });

    // 灵阵师: 冰魂阵 on the skeleton (阵眼), then 降灵 (回阵)
    const ahead: number = await page.evaluate(() => window.__game.D.circles.ahead);
    await setUp('rune', ['circleBack', 'circleEye'], ahead);
    await press('iceCircle');
    await stepUntil('阵眼', async () => ((await tally(page)).circleEye?.n ?? 0) >= 1);
    await step(2);
    await page.screenshot({ path: `${SHOTS}/${tag}_154_eye.png` });
    await stepUntil('冰魂阵 over', () => page.evaluate(() => window.__game.hero.state === 'idle'));
    await page.evaluate(() => { window.__game.hero.x = 140; }); // stepped back: the circle comes back somewhere else
    await press('possess');
    await stepUntil('降灵 takes it', () => page.evaluate(() => window.__game.state().circles.length === 0));
    expect((await tally(page)).circleBack?.n).toBe(1);
    await step(60);
    expect(await page.evaluate(() => window.__game.state().circlesBack.length)).toBe(1);
    await page.screenshot({ path: `${SHOTS}/${tag}_154_back_orb.png` });
    await stepUntil('the circle back', () => page.evaluate(() => window.__game.state().circles.length === 1), 200);
    await step(4);
    const c = await page.evaluate(() => ({ c: window.__game.state().circles[0], x: window.__game.hero.x }));
    expect(c.c.kind).toBe('ice'); expect(Math.abs(c.c.x - c.x)).toBeLessThanOrEqual(2);
    await page.screenshot({ path: `${SHOTS}/${tag}_154_back.png` });

    // 剑圣: 换剑 to 太刀 (剑鸣), 拔刀术 held 1 s past full (蓄锋)
    await setUp('saint', ['swordCall', 'edgeHold'], 140);
    await press('swap');
    await stepUntil('the panel', () => page.evaluate(() => window.__game.state().swapOpen), 30);
    await page.keyboard.press('KeyA'); await step(); // A: 太刀 (the panel's left cell)
    expect(await page.evaluate(() => window.__game.state().weapon)).toBe('tachi');
    await stepUntil('剑鸣', async () => ((await tally(page)).swordCall?.n ?? 0) >= 1, 30);
    await step(4);
    await page.screenshot({ path: `${SHOTS}/${tag}_154_call.png` });
    await step(60);
    await page.evaluate(() => { const G = window.__game, h = G.hero, s = G.ents.find((m: { foe?: object }) => m.foe); h.x = 120; s.x = 520; for (const k in h.cds) h.cds[k] = 0; });
    const draw = await codeOf(page, 'draw');
    await page.keyboard.down(draw);
    await stepUntil('charging', () => page.evaluate(() => window.__game.hero.state === 'charge'), 30);
    await stepUntil('full', () => page.evaluate(() => (window.__game.state().charge?.p ?? 0) >= 1), 200);
    await step(64); // a little over 1 s past full: two rings
    await page.screenshot({ path: `${SHOTS}/${tag}_154_edge_hold.png` });
    await page.keyboard.up(draw);
    await stepUntil('蓄锋', async () => ((await tally(page)).edgeHold?.n ?? 0) >= 1, 60);
    await step(8);
    await page.screenshot({ path: `${SHOTS}/${tag}_154_edge.png` });
    await stepUntil('its lights strike', async () => ((await tally(page)).edgeHold?.dmg ?? 0) > 0, 120);
    await freeze(false);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
