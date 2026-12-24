import { test, expect, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 161b (SPEC M6 “2. M5.5 留下的几处”), on the three screens:
// 1. 捞星: the pickup lines (a piece, a material), the bag shining with a 史诗, 夜雾 and 袋子 one size, the 夜雾 waiting in the
//    lamp's light, the result listing the materials so the rows add up to 带出来{件数}件; the numbers stepping back for a 史诗;
// 2. 探底: no 最深 before there is one, then as large as 夜雾; the chest's line; a fall says 倒在了第 n 层。;
// 3. 巡井: the three shards whole in the view from the middle one, its card clear of 向右走…….
const CH1 = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8')), CH2 = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
type Box = { x: number; y: number; w: number; h: number };
type Word = { text: string; x: number; size: number; col: string };
type Bag = { eq: number[]; mats: number[]; n: number; gone: string | null; shines: boolean };
const overlap = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

async function open(browser: Browser, vp: { width: number; height: number }, mobile: boolean, save: object) {
  const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
  await page.goto('./');
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, save);
  await openGame(page);
  await press(page, '#tCont', mobile);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  return { ctx, page };
}
const drawn = (page: Page) => page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
const line = (page: Page) => page.evaluate(() => window.__game.wellLine as Word[]);
const freeze = (page: Page, on: boolean) => page.evaluate((v) => { window.__game.game.frozen = v; }, on);
/** Every pickup line that has come up since clearFloor began. */
const said = (page: Page) => page.evaluate(() => [...window.__seen] as string[]);
/** The floor's last room cleared by the fast auto-fighter, stopped once the cage is down and its last swing is over; every pickup line that came up on the way. */
async function clearFloor(page: Page): Promise<string[]> {
  await page.evaluate(() => {
    const G = window.__game; window.__seen = new Set<string>();
    window.__bot = setInterval(() => G.game.msgs.forEach((m: { text: string }) => window.__seen.add(m.text)), 50);
    G.game.god = true; G.auto(true, { style: 'fast' });
    // four times as fast (`fastFights`' rule, BACKLOG 199), at 1 again from the frame the floor is clear
    G.speed(4); const slow = () => { const w = G.state().well; if (!w || w.lit || w.cage) G.speed(1); else requestAnimationFrame(slow); }; slow();
  });
  await page.waitForFunction(() => {
    const G = window.__game, w = G.state().well, h = G.hero;
    if (!w || !w.cage || !['idle', 'walk', 'run'].includes(h.state) || h.z > 0) return false;
    if (G.projs.some((p: { team?: number }) => p.team !== 1)) return false; // a wave of its last swing still out would take a 残光 once it is off (BACKLOG 159, 184)
    G.auto(false); for (const k in G.inp.held) G.inp.held[k] = false;
    h.x = 480; return true; // off the lamp's light (it may have stopped in it, and a second there goes home), clear of the shards and the chest
  }, undefined, { polling: 'raf', timeout: 200_000 });
  return said(page);
}
/** A piece of grade `tier` lying at the hero's feet, landed; the hero picks it up on the next steps. */
const drop = (page: Page, tier: number) => page.evaluate((t) => { const G = window.__game, h = G.hero; G.items.push({ isItem: true, k: 'eq', v: G.D.equipment.findIndex((q: { tier: number; branch?: string }) => q.tier === t && !q.branch), x: h.x, y: h.y, z: 0, vx: 0, vy: 0, vz: 0, t: 1, w: 6 }); }, tier);

for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'blood'], ['l', VIEWPORTS.landscape, true, 'rune'], ['p', VIEWPORTS.portrait, true, 'saint']] as const) {
  test(`${tag}: 捞星 — the bag's lines, its shine, the 夜雾 waiting at the lamp, the materials in the result`, async ({ browser }) => {
    test.setTimeout(300_000);
    const { ctx, page } = await open(browser, vp, mobile, { ...CH2, branch });
    const errors = collectErrors(page, `${tag} `);
    await page.evaluate(() => window.__game.well({ mode: 'dig', seed: 161, start: 3, short: true })); // floor 3: its boss gives 2 星晶
    expect(await clearFloor(page)).toContain('星晶 ×2，装进袋子');
    await expect.poll(() => page.evaluate(() => !window.__game.items.some((i: { k: string; got?: boolean }) => i.k === 'eq' && !i.got))).toBe(true);
    await drop(page, 4);
    const name = await page.evaluate(() => { const G = window.__game; return G.D.equipment.find((q: { tier: number; branch?: string }) => q.tier === 4 && !q.branch).name as string; });
    await expect.poll(() => page.evaluate(() => window.__game.game.msgs.map((m: { text: string }) => m.text) as string[])).toContain(`获得【史诗】${name}，装进袋子`);
    // the words step back for the 史诗: a green number and a hit's in the picture, frozen on the slow-down's step
    await page.evaluate(() => {
      const G = window.__game, h = G.hero, at = { x: h.x + 60, y: h.y, z: 40, t: 0.1 };
      G.holdEpic(); G.items.push({ isItem: true, k: 'eq', v: G.D.equipment.findIndex((q: { tier: number }) => q.tier === 4), x: h.x + 60, y: h.y, z: 0.5, vx: 0, vy: 0, vz: -20, t: 0, w: 6, batch: G.game.time });
      G.nums.push({ ...at, v: '+321', kind: 'heal', ref: {} }, { ...at, x: h.x + 80, z: 60, v: '4321', kind: 'dmg', ref: {} }, { ...at, x: h.x + 30, z: 60, v: '-55', kind: 'hurt', ref: {} });
    });
    await expect.poll(() => page.evaluate(() => window.__game.game.frozen)).toBe(true);
    await drawn(page);
    expect(await page.evaluate(() => window.__game.state().epicShow.yieldA)).toBeLessThan(0.5);
    await page.screenshot({ path: `${SHOTS}/${tag}_161b_epic.png` });
    await freeze(page, false);

    // the HUD's line: no 、, one size, one weight; the bag shines
    await page.waitForTimeout(1200);
    await freeze(page, true); await drawn(page);
    const w = await line(page), bag0 = (await page.evaluate(() => window.__game.state().well.bag)) as Bag;
    expect(w.map((x) => x.text.replace(/\d+/, 'N'))).toEqual(['夜雾 N', '袋子 N']);
    expect(w[0].size).toBe(w[1].size); expect(w[0].size * (await page.evaluate(() => window.__game.view.css))).toBeGreaterThanOrEqual(7.99);
    expect(bag0.shines).toBe(true);
    await page.screenshot({ path: `${SHOTS}/${tag}_161b_bag.png` });
    await freeze(page, false);

    // into the lamp's light with real keys: half a second of 夜雾 left does not run out there
    const lamp = await page.evaluate(() => { const g = window.__game.D.well.gear; return { x: g.lampX, y: g.lampY, r: g.lampR } as { x: number; y: number; r: number }; });
    await walkTo(page, lamp.x + lamp.r + 16, lamp.y);
    await page.waitForTimeout(400); // the next press is a walk, not a double tap's run
    await page.evaluate(() => {
      clearInterval(window.__bot); window.__seen = [] as number[][]; const G = window.__game;
      window.__bot = setInterval(() => { const s = G.state().well; if (s && !s.end && s.stand > 0) window.__seen.push([s.stand, s.fog]); }, 16);
      G.fog(1.5);
    });
    await page.keyboard.down('ArrowLeft');
    await expect.poll(() => page.evaluate(() => window.__game.state().well.stand as number), { intervals: [16] }).toBeGreaterThan(0);
    await page.waitForTimeout(80);
    await page.keyboard.up('ArrowLeft');
    await freeze(page, true); await drawn(page); await page.screenshot({ path: `${SHOTS}/${tag}_161b_lampFog.png` }); await freeze(page, false); // the pool of light over the fog, not greyed
    await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 5_000 });
    const held = await page.evaluate(() => { clearInterval(window.__bot); return window.__seen as number[][]; });
    expect(held.length).toBeGreaterThan(3); expect(new Set(held.map((h) => h[1])).size, JSON.stringify(held)).toBe(1);

    // the result: a row a piece, a row a material; together 带出来{件数}件
    const bag = (await page.evaluate(() => window.__game.state().well.bag)) as Bag;
    expect(bag.gone).toBe('home');
    await expect(page.locator('#rRecap')).toContainText(`从第 3 层带出来${bag.n}件东西。`);
    const rows = await page.locator('#rLoot li').allTextContents(), mats = await page.locator('#rLoot li.mat').allTextContents();
    expect(mats).toEqual(['星晶 ×2']);
    expect(rows.length - mats.length + mats.reduce((a, t) => a + Number(/×(\d+)$/.exec(t)![1]), 0)).toBe(bag.n);
    await page.locator('#rLoot li.mat').first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/${tag}_161b_result.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test(`${tag}: 探底 — 最深 only once there is one, the chest's line, a fall says 倒在了`, async ({ browser }) => {
    test.setTimeout(300_000);
    const { ctx, page } = await open(browser, vp, mobile, { ...CH2, branch });
    const errors = collectErrors(page, `${tag} `);
    await page.evaluate(() => window.__game.well({ mode: 'abyss', seed: 161, start: 5, short: true }));
    await drawn(page);
    expect(await line(page)).toEqual([]);
    await clearFloor(page);
    await drawn(page);
    const w = await line(page); expect(w.map((x) => x.text)).toEqual(['最深 5']);
    expect(w[0].size).toBe(await page.evaluate(() => Math.max(6, 8 / window.__game.view.css))); // as 夜雾's above
    // the 旧矿灯's chest, knocked open with real attacks
    const chest = await page.evaluate(() => window.__game.state().well.chest as { x: number; y: number });
    await walkTo(page, chest.x + 24, chest.y, 4);
    await page.keyboard.press('ArrowLeft');
    for (let i = 0; i < 12 && (await page.evaluate(() => window.__game.state().well.chest.state)) !== 'open'; i++) { await page.keyboard.press('KeyX'); await page.waitForTimeout(450); }
    await expect.poll(() => said(page)).toContain('星晶 ×2'); // since the floor began: a summoned knight may have knocked it open already
    await page.screenshot({ path: `${SHOTS}/${tag}_161b_deep.png` });
    // down to floor 6 and a fall there
    await page.evaluate(() => window.__game.well({ mode: 'abyss', seed: 161, start: 6, short: true }));
    await drawn(page);
    await page.evaluate(() => { const E = window.__game; E.game.god = false; E.hitTarget({ team: 1, atk: 999999, hit: 999999 }, E.hero, { mult: 1, knock: 100, lift: 200, stun: 1 }, E.hero.x - 10); });
    await expect(page.locator('#ovOver')).toHaveClass(/show/, { timeout: 6_000 });
    await press(page, '#ovOver button[data-t="town"]', mobile);
    await expect(page.locator('#rRecap')).toContainText('倒在了第 6 层。');
    await expect(page.locator('#rRecap')).not.toContainText('下到了');
    await page.screenshot({ path: `${SHOTS}/${tag}_161b_fell.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test(`${tag}: 巡井 — the three shards whole in the view, the card clear of 向右走`, async ({ browser }) => {
    test.setTimeout(300_000);
    const { ctx, page } = await open(browser, vp, mobile, { ...CH1, branch });
    const errors = collectErrors(page, `${tag} `);
    await page.evaluate(() => window.__game.well({ mode: 'rogue', seed: 161, short: true }));
    await clearFloor(page);
    const shards = await page.evaluate(() => window.__game.state().well.shards as { id: string; x: number; y: number }[]);
    expect(shards[1].x - shards[0].x).toBe(tag === 'p' ? 48 : 60);
    for (const [i, s] of shards.entries()) {
      await walkTo(page, s.x - 24, s.y, 4);
      await page.evaluate(() => { window.__game.hero.face = 1; });
      await expect.poll(() => page.evaluate(() => !!window.__game.boonCard && !window.__game.state().bubble)).toBe(true);
      await page.waitForTimeout(700); await drawn(page); // the camera has settled
      const r = await page.evaluate(() => { const G = window.__game, v = G.view; return { card: G.boonCard as Box, down: G.downLine as Box, w: v.w as number, xs: G.state().well.shards.map((q: { x: number }) => q.x - G.game.camX - v.x0) as number[] }; });
      await page.screenshot({ path: `${SHOTS}/${tag}_161b_card${i}.png` });
      expect(await page.evaluate(() => window.__game.state().well.card), 'the card is the shard faced').toBe(s.id);
      expect(overlap(r.card, r.down), JSON.stringify(r)).toBe(false);
      expect(r.down.x).toBeGreaterThanOrEqual(0); expect(r.card.x + r.card.w).toBeLessThanOrEqual(vp.width);
      for (const x of r.xs) { expect(x - 7, JSON.stringify(r)).toBeGreaterThanOrEqual(0); expect(x + 7, JSON.stringify(r)).toBeLessThanOrEqual(r.w); }
    }
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
