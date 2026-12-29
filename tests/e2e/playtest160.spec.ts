import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SECOND, SHOTS, THIRD, VIEWPORTS, walkTo, wearFromBag } from './helpers';

// BACKLOG 160 (reports/M5.5-刷图模式.md 必修的 bug), on the three screens:
// 1. the hero's first words on 残光 (well.boon) keep off its card;
// 2. with the branch's own gear on, down 探底 on 冒险: the gear row keeps clear of the room line (the clock past 4 minutes),
//    the pickup lines come up under it, a 史诗 off the view lights that edge, and the lit 井灯 off the view has its line.
const CH1 = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8')), CH2 = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
const SETS = { saint: ['academy', 'whiteCrown'], blood: ['bloodOath', 'wolfFang'], rune: ['gravekeeper', 'swordTomb'] } as const;
type Box = { x: number; y: number; w: number; h: number };
const overlap = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

async function open(browser: import('@playwright/test').Browser, vp: { width: number; height: number }, mobile: boolean, save: object, dpr = 3) {
  const { ctx, page } = mobile && dpr !== 3 ? await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: dpr, isMobile: true, hasTouch: true }); return { ctx: c, page: await c.newPage() }; })() : mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
  await page.goto('./');
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, save);
  await openGame(page);
  await press(page, '#tCont', mobile);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  return { ctx, page };
}
/** The floor's last room cleared by the debug API's quickest way: the fast auto-fighter, stopped once the cage or lamp is up and its last swing over.
 * `to`: put there in the frame the floor is clear, a cage already going down with him called back: the last enemy may fall
 * with the hero in the 井口, and while the cage sinks no line is drawn (BACKLOG 277). */
async function clearFloor(page: Page, to: number | null = null): Promise<void> {
  await page.evaluate((to) => {
    const G = window.__game; G.game.god = true; G.auto(true, { style: 'fast' });
    // four times as fast (`fastFights`' rule, BACKLOG 199), at 1 again from the frame the floor is clear
    G.speed(4); const slow = () => { const w = G.state().well; if (w && !w.lit && !w.cage) { requestAnimationFrame(slow); return; } G.speed(1); if (w && to !== null) { G.auto(false); G.hero.x = to; G.game.well!.sink = 0; } }; slow();
  }, to);
  await page.waitForFunction(() => {
    const G = window.__game, w = G.state().well, h = G.hero;
    if (!w || !(w.lit || w.cage) || !['idle', 'walk', 'run'].includes(h.state) || h.z > 0) return false;
    if (G.projs.some((p: { team?: number }) => p.team !== 1)) return false; // a wave of its last swing still out would take a 残光 once it is off (BACKLOG 159, 184)
    G.auto(false); for (const k in G.inp.held) G.inp.held[k] = false; return true;
  }, undefined, { polling: 'raf', timeout: 200_000 });
}
/** Two drawn frames, so what the canvas last reported is the state just set. */
const drawn = (page: Page) => page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));

// p1: a phone with 1 device px per CSS px, where the HUD's smallest font is widest (the room line ran into the gear row there)
for (const [tag, vp, mobile, branch, dpr] of [['d', VIEWPORTS.desktop, false, 'blood', 1], [...SECOND, 'rune', 3], [...THIRD, 'saint', 3], ['p1', VIEWPORTS.portrait, true, 'rune', 1]] as const) {
  test(`${tag}: the first words on 残光 keep off its card`, async ({ browser }) => {
    const { ctx, page } = await open(browser, vp, mobile, { ...CH1, branch }, dpr);
    const errors = collectErrors(page, `${tag} `);
    await page.evaluate(() => window.__game.well({ mode: 'rogue', seed: 160, short: true }));
    await clearFloor(page);
    // the line held on screen while the hero walks up to the middle shard with real keys
    await expect.poll(() => page.evaluate(() => window.__game.state().bubble?.key ?? '')).toBe('well.boon');
    await page.evaluate(() => { window.__game.game.talk[0].dur = 60; });
    const mid = await page.evaluate(() => window.__game.state().well.shards[1] as { x: number; y: number });
    await walkTo(page, mid.x - 24, mid.y, 4);
    await page.evaluate(() => { window.__game.hero.face = 1; });
    await expect.poll(() => page.evaluate(() => !!window.__game.boonCard)).toBe(true);
    await drawn(page);
    const r = await page.evaluate(() => ({ card: window.__game.boonCard as Box, bubble: window.__game.state().bubble as Box }));
    await page.screenshot({ path: `${SHOTS}/${tag}_160_card.png` });
    expect(overlap(r.card, r.bubble), JSON.stringify(r)).toBe(false);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test(`${tag}: the gear row, the pickup lines, a 史诗 off the view and the 井灯's line`, async ({ browser }) => {
    const { ctx, page } = await open(browser, vp, mobile, { ...CH2, branch }, dpr);
    const errors = collectErrors(page, `${tag} `);
    const [armor, acc] = SETS[branch];
    const ids = await page.evaluate(([a, c, b]) => {
      const G = window.__game, E = G.D.equipment as { name: string; set?: string; tier: number; slot: string; branch?: string }[];
      const epic = E.find((q) => q.tier === 4 && q.slot === 'weapon' && q.branch === b)!;
      const out = [G.give(epic.name), ...E.filter((q) => q.set === a || q.set === c).map((q) => G.give(q.name))] as number[];
      G.goto('town'); return out;
    }, [armor, acc, branch] as const);
    await press(page, '#ovTown button[data-act="equip"]', mobile);
    for (const i of ids) await wearFromBag(page, i, mobile);
    await press(page, '#ovEquip button[data-act="panelBack"]', mobile);
    await page.evaluate(() => { window.__game.well({ mode: 'abyss', seed: 160, start: 6, short: true }); });
    await drawn(page);

    // the clock at 4:39 and three pieces picked up at once
    await page.evaluate(() => {
      const G = window.__game; G.game.frozen = true; G.game.stats.t = 279; G.game.banner = null;
      for (const n of ['星核钢链坠', '晨曦圣纹护腿', '流星雨']) G.game.msgs.push({ text: `获得【稀有】${n}，放进背包`, col: '#efe6d8', t: 0 });
    });
    await drawn(page);
    const row = await page.evaluate(() => ({ cells: window.__game.gearRow as Box[], line: window.__game.roomLine as Box, bars: window.__game.hudBars as Box }));
    await page.screenshot({ path: `${SHOTS}/${tag}_160_row.png` });
    expect(row.cells.length).toBe(3);
    if (tag === 'p1') expect(row.line.x + row.line.w, 'the room line reaches where the row used to start').toBeGreaterThan((112 * 390) / 320);
    for (const c of row.cells) { expect(overlap(c, row.line), JSON.stringify(row)).toBe(false); expect(overlap(c, row.bars)).toBe(false); expect(c.x + c.w).toBeLessThan(vp.width); }

    // a 史诗 lying at x 200, the view at the right end of the room, then on it
    await page.evaluate(() => {
      const G = window.__game, v = G.D.equipment.findIndex((e: { tier: number }) => e.tier === 4);
      G.game.msgs.length = 0; G.items.push({ isItem: true, k: 'eq', v, x: 200, y: 215, z: 0, vx: 0, vy: 0, vz: 0, t: 1, w: 6, shown: true });
      G.hero.x = 900; G.game.camX = 520;
    });
    await drawn(page);
    expect(await page.evaluate(() => window.__game.epicEdges)).toEqual([-1]);
    await page.screenshot({ path: `${SHOTS}/${tag}_160_epic.png` });
    await page.evaluate(() => { window.__game.hero.x = 200; window.__game.game.camX = 0; });
    await drawn(page);
    expect(await page.evaluate(() => window.__game.epicEdges)).toEqual([]);

    // the floor cleared and the hero by the 井口: the lamp off the left has its line there
    await page.evaluate(() => { const G = window.__game; G.items.length = 0; G.game.frozen = false; });
    await clearFloor(page, 620);
    // put there, not walked: a key held on a busy machine goes on too long, and 56 px farther is the 井口, the next floor (BACKLOG 263)
    await page.evaluate(() => { const G = window.__game; Object.assign(G.hero, { x: 860, y: 215, vx: 0, vy: 0 }); });
    await page.waitForFunction(() => { const G = window.__game; return G.D.well.gear.lampX - G.game.camX - G.view.x0 < 0; });
    await drawn(page);
    const x = await page.evaluate(() => { const G = window.__game; return G.D.well.gear.lampX - G.game.camX - G.view.x0; });
    expect(x, 'the lamp is off the view').toBeLessThan(0);
    await page.screenshot({ path: `${SHOTS}/${tag}_160_lamp.png` });
    expect(await page.evaluate(() => window.__game.lampFar), JSON.stringify(await page.evaluate(() => { const G = window.__game, w = G.state().well; return [G.hero.x, G.game.mode, w?.d, w?.lit, w?.sink]; }))).toBe('← 向左走，回落星镇');
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
