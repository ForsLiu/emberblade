import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, enterDungeon, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 24: the first win over 老霍克 sends his star core into the hero (the hero cannot move), then the skill card
// 学会：坠星斩 / 按 S 试试 shows and a training post stands in the boss room; S hits the post. On touch, the S and D
// buttons only appear once those skills are learned.

/** In the boss room: one hit each finishes the boss and the monsters with it (god mode keeps the hero up meanwhile). */
async function beatBossRoom(page: Page): Promise<void> {
  await page.evaluate(() => { window.__game.game.god = true; window.__game.room(2); });
  await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state), { timeout: 15000 }).toMatch(/idle|walk/);
  await page.evaluate(() => new Promise<void>((done) => {
    const G = window.__game;
    const step = () => {
      const left = G.ents.filter((e: any) => !e.dead && e.kind !== 'dummy');
      for (const e of left) if (e.state !== 'spawn') { e.hp = 1; G.hitTarget(G.hero, e, { mult: 1 }, G.hero.x); }
      if (left.length) requestAnimationFrame(step); else done();
    };
    step();
  }));
}

/** Freezes the game from inside the page the first frame `cond` holds. */
function freezeWhen(page: Page, cond: 'core' | 'card'): Promise<void> {
  return page.evaluate((c) => new Promise<void>((done) => {
    const G = window.__game;
    const check = () => {
      const a = G.game.absorb, ok = c === 'core' ? a?.on && a.t > 0.9 : G.game.card && G.game.card.t > 0.5;
      if (ok) { G.game.frozen = true; done(); } else requestAnimationFrame(check);
    };
    check();
  }), cond);
}

const btnShown = (page: Page, k: string) => page.locator(`.b[data-k="${k}"]`).isVisible();

test('d: absorbing 老霍克\'s star core: hero locked, skill card, training post, S hits it', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await enterDungeon(page, 0);
  expect(await page.evaluate(() => window.__game.state().skills)).toEqual(['A', 'F']);
  // S does nothing before it is learned
  await page.keyboard.press('KeyS');
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__game.stats().moves.S?.uses ?? 0)).toBe(0);

  await beatBossRoom(page);
  await freezeWhen(page, 'core');
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_absorb_core.png` });
  // the hero does not move while the core flies in
  // the hero does not move while the core flies in: hold ← while frozen, then step 12 frames (still inside the 1.6 s)
  const x0 = await page.evaluate(() => window.__game.hero.x);
  await page.keyboard.down('ArrowLeft');
  await page.evaluate(() => { window.__game.game.stepN = 12; });
  await expect.poll(() => page.evaluate(() => window.__game.game.stepN)).toBe(0);
  const still = await page.evaluate(() => [window.__game.game.absorb?.on, window.__game.hero.x]);
  await page.keyboard.up('ArrowLeft');
  expect(still).toEqual([true, x0]);
  await page.evaluate(() => { window.__game.game.frozen = false; });

  await freezeWhen(page, 'card');
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_absorb_card.png` });
  const st = await page.evaluate(() => window.__game.state());
  expect(st.card).toEqual(['学会：坠星斩', '按 S 试试']);
  expect(st.skills).toEqual(['A', 'S', 'F']);
  expect(st.dummy).not.toBeNull();
  expect(st.monsters).toEqual([]);
  const lock = await page.evaluate(() => window.__game.stats().maxLock);
  expect(lock).toBeGreaterThan(1.4); expect(lock).toBeLessThanOrEqual(3);

  // stand next to the post, press S: 坠星斩 comes out (slowed the first time) and hits the post
  await page.evaluate(() => {
    const G = window.__game, d = G.ents.find((e: any) => e.kind === 'dummy'), h = G.hero;
    h.x = d.x - 30; h.y = d.y; h.face = 1; h.mp = h.maxMp; G.game.frozen = false;
    (window as any).__postHit = 0;
    const watch = () => { if (d.flash > 0) (window as any).__postHit++; if (G.game.mode === 'play') requestAnimationFrame(watch); };
    watch();
  });
  await page.keyboard.press('KeyS');
  await expect.poll(() => page.evaluate(() => window.__game.stats().moves.S?.uses ?? 0)).toBe(1);
  await page.waitForTimeout(400);
  await page.evaluate(() => { window.__game.game.frozen = true; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_absorb_post.png` });
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await expect.poll(() => page.evaluate(() => (window as any).__postHit), { timeout: 5000 }).toBeGreaterThan(0);
  const post = await page.evaluate(() => window.__game.state().dummy);
  expect(post.hp).toBe(post.maxHp);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('m_port: S and D buttons appear only once learned; 旧矿坑\'s card says 点 D 试试', async ({ browser }) => {
  const { ctx, page } = await newMobilePage(browser, VIEWPORTS.portrait);
  const errors = collectErrors(page, 'm_port ');
  await openGame(page);
  await enterDungeon(page, 0, true);
  await page.waitForTimeout(200);
  expect(await btnShown(page, 'A')).toBe(true); expect(await btnShown(page, 'F')).toBe(true);
  expect(await btnShown(page, 'S')).toBe(false); expect(await btnShown(page, 'D')).toBe(false);
  await page.screenshot({ path: `${SHOTS}/p_absorb_pad_new.png` });

  // 黑泥洼 cleared before (as if): 旧矿坑 shows S but not D until its boss falls
  await page.evaluate(() => { window.__game.save.cleared = 1; window.__game.save.lv = 5; window.__game.goto('town'); });
  await departTo(page, 1, true);
  await page.waitForTimeout(200);
  expect(await btnShown(page, 'S')).toBe(true); expect(await btnShown(page, 'D')).toBe(false);
  await page.screenshot({ path: `${SHOTS}/p_absorb_pad_d2.png` });
  await beatBossRoom(page);
  await freezeWhen(page, 'card');
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/p_absorb_card.png` });
  expect(await page.evaluate(() => window.__game.state().card)).toEqual(['学会：旋刃', '点 D 试试']);
  expect(await btnShown(page, 'D')).toBe(true);
  expect(errors).toEqual([]);
  await ctx.close();
});
