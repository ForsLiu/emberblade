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

test('d: absorbing 老霍克\'s star core: hero locked, skill card, training post, D (its slot) hits it', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await enterDungeon(page, 0);
  expect(await page.evaluate(() => window.__game.state().skills)).toEqual(['rise', 'arc']);
  // BACKLOG 83: A 挑天斩, S 弧光斩; D is an empty slot and does nothing
  expect(await page.evaluate(() => window.__game.bar().slice(0, 3))).toEqual(['rise', 'arc', null]);
  await page.keyboard.press('KeyD');
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__game.hero.mkey)).toBeNull();
  expect(await page.evaluate(() => window.__game.stats().moves.meteor?.uses ?? 0)).toBe(0);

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
  expect(st.card).toEqual(['学会：坠星斩', '按 D 试试']); // the first empty slot (BACKLOG 83)
  expect(st.skills).toEqual(['rise', 'meteor', 'arc']);
  expect(st.bar.slice(0, 3)).toEqual(['rise', 'arc', 'meteor']);
  expect(st.dummy).not.toBeNull();
  expect(st.monsters).toEqual([]);
  const lock = await page.evaluate(() => window.__game.stats().maxLock);
  expect(lock).toBeGreaterThan(1.4); expect(lock).toBeLessThanOrEqual(3);

  // stand next to the post, press D: 坠星斩 comes out (slowed the first time) and hits the post
  await page.evaluate(() => {
    const G = window.__game, d = G.ents.find((e: any) => e.kind === 'dummy'), h = G.hero;
    h.x = d.x - 30; h.y = d.y; h.face = 1; h.mp = h.maxMp; G.game.frozen = false;
    (window as any).__postHit = 0;
    const watch = () => { if (d.flash > 0) (window as any).__postHit++; if (G.game.mode === 'play') requestAnimationFrame(watch); };
    watch();
  });
  await page.keyboard.press('KeyD');
  await expect.poll(() => page.evaluate(() => window.__game.stats().moves.meteor?.uses ?? 0)).toBe(1);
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

test('m_port: 坠星斩 and 旋刃 buttons appear only once learned; 旧矿坑\'s card says 点 F 试试', async ({ browser }) => {
  const { ctx, page } = await newMobilePage(browser, VIEWPORTS.portrait);
  const errors = collectErrors(page, 'm_port ');
  await openGame(page);
  await enterDungeon(page, 0, true);
  await page.waitForTimeout(200);
  expect(await btnShown(page, 'rise')).toBe(true); expect(await btnShown(page, 'arc')).toBe(true);
  expect(await btnShown(page, 'meteor')).toBe(false); expect(await btnShown(page, 'spin')).toBe(false);
  await page.screenshot({ path: `${SHOTS}/p_absorb_pad_new.png` });

  // 黑泥洼 cleared before (as if, its 坠星斩 put on D): 旧矿坑 shows 坠星斩 but not 旋刃 until its boss falls
  // Lv10: no level teaches a skill during this fight (BACKLOG 85: 3, 6, 9 do), so the card is 旋刃's
  await page.evaluate(() => { const G = window.__game; G.save.cleared = 1; G.save.lv = 10; G.bar(['rise', 'arc', 'meteor', ...Array(11).fill(null)]); G.goto('town'); });
  await departTo(page, 1, true);
  await page.waitForTimeout(200);
  expect(await btnShown(page, 'meteor')).toBe(true); expect(await btnShown(page, 'spin')).toBe(false);
  await page.screenshot({ path: `${SHOTS}/p_absorb_pad_d2.png` });
  await beatBossRoom(page);
  await freezeWhen(page, 'card');
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/p_absorb_card.png` });
  expect(await page.evaluate(() => window.__game.state().card)).toEqual(['学会：旋刃', '点 F 试试']);
  expect(await btnShown(page, 'spin')).toBe(true);
  expect(errors).toEqual([]);
  await ctx.close();
});
