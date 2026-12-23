import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS, wearFromBag } from './helpers';

// BACKLOG 141 (SPEC M5.5 1a, 验收 e2e “战斗里的装备一排”): from the 已通关 save (tests/fixtures/ch2end.json), `__game.give`
// this branch's 防具套 5 pieces, 首饰套 3 and one own 史诗, worn with the real equipment panel → 普通 星阶: the HUD shows three
// cells with the right counts and lit counts; the auto-fighter fights until an effect goes off: that cell lights and a
// name tag comes up, the same source gives no second tag within view.fxTag.gap s; the three cells' boxes stay clear of
// the HP bars, the skill keys (desktop) or touch buttons, and the boss bar.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
const STAIRS = 8;
const SETS = { saint: ['academy', 'whiteCrown'], blood: ['bloodOath', 'wolfFang'], rune: ['gravekeeper', 'swordTomb'] } as const;
type Box = { x: number; y: number; w: number; h: number };
const overlap = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const st = (page: Page) => page.evaluate(() => window.__game.state());

async function fromFixture(page: Page, branch: string, tap: boolean): Promise<void> {
  await page.goto('./');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
  }, { ...FIXTURE, branch });
  await openGame(page);
  await press(page, '#tCont', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}

for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'saint'], ['l', VIEWPORTS.landscape, true, 'blood'], ['p', VIEWPORTS.portrait, true, 'rune']] as const) {
  test(`${tag}: the gear row in a fight — three cells, a flash and a name tag (${branch})`, async ({ browser }) => {
    test.setTimeout(600_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await fromFixture(page, branch, mobile);
    const [armor, acc] = SETS[branch];
    const got = await page.evaluate(([a, c, b]) => {
      const G = window.__game, E = G.D.equipment as { name: string; set?: string; tier: number; slot: string; branch?: string }[];
      const one = (id: string) => E.filter((q) => q.set === id).map((q) => G.give(q.name) as number);
      const epic = E.find((q) => q.tier === 4 && q.slot === 'weapon' && q.branch === b)!;
      return { armor: one(a), acc: one(c), epic: G.give(epic.name) as number, name: epic.name };
    }, [armor, acc, branch] as const);
    await page.evaluate(() => window.__game.goto('town'));
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await press(page, '#ovTown button[data-act="equip"]', mobile);
    await expect(page.locator('#ovEquip')).toHaveClass(/show/);
    for (const i of [got.epic, ...got.armor, ...got.acc]) await wearFromBag(page, i, mobile);
    await press(page, '#ovEquip button[data-act="panelBack"]', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await expect(page.locator('#ovSelect')).toHaveClass(/show/);
    await press(page, '#dgTabs button[data-diff="normal"]', mobile);
    await press(page, `#dgList button[data-dg="${STAIRS}"]`, mobile);
    await expect.poll(async () => (await st(page)).mode).toBe('play');

    // three cells: the armor set 5/5 with 2, 3, 5 lit; the accessory set 3/3 with 2, 3 lit; the 史诗, none dimmed
    expect((await st(page)).gearHud).toEqual([
      { id: armor, n: 5, lit: [2, 3, 5], dim: false, at: null, flashAt: null },
      { id: acc, n: 3, lit: [2, 3], dim: false, at: null, flashAt: null },
      { id: 'epic', n: 0, lit: [], dim: false, at: null, flashAt: null },
    ]);
    await expect.poll(() => page.evaluate(() => window.__game.gearRow.length)).toBe(3);
    if (tag === 'p') { const f = await page.evaluate(() => window.__game.gearRow.map((c: { font: number }) => c.font).filter((n: number) => n > 0)); expect(f.length).toBeGreaterThan(0); for (const n of f) expect(n).toBeGreaterThanOrEqual(8); } // BACKLOG 183b
    await page.screenshot({ path: `${SHOTS}/${tag}_141_row.png` });

    // fight until one goes off: its cell lit, a name tag up
    await page.evaluate(() => { window.__game.game.god = true; window.__game.auto(true, { style: 'fast' }); });
    await expect.poll(async () => (await st(page)).gearHud.some((c: { at: number | null }) => c.at !== null), { timeout: 300_000, intervals: [100] }).toBe(true);
    await page.evaluate(() => { window.__game.game.frozen = true; });
    const fired = await page.evaluate(() => ({ hud: window.__game.state().gearHud, tags: window.__game.gearTags, atime: window.__game.game.atime }));
    await page.screenshot({ path: `${SHOTS}/${tag}_141_fired.png` });
    expect(fired.tags.length, JSON.stringify(fired)).toBeGreaterThanOrEqual(1);
    const lit = fired.hud.filter((c: { at: number | null }) => c.at !== null);
    expect(lit.length).toBeGreaterThanOrEqual(1);
    for (const c of lit) expect(c.flashAt, 'a cell that went off has flashed').not.toBeNull();
    // one tag per source within the gap: the tags up are from distinct sources
    expect(new Set(fired.tags.map((t: { text: string }) => t.text)).size).toBe(fired.tags.length);
    await page.evaluate(() => { window.__game.game.frozen = false; });

    // the cells stay clear of the HP bars, the skill keys / touch buttons and the boss bar (checked through the run)
    const clearOf = async (): Promise<void> => {
      const r = await page.evaluate(() => ({ row: window.__game.gearRow, bars: window.__game.hudBars, boss: window.__game.bossBar, keys: Object.values(window.__game.keyRects) }));
      const touch = mobile ? await page.locator('.b[data-a]').evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent).map((e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; })) : [];
      expect(r.row.length).toBe(3);
      for (const c of r.row) for (const o of [r.bars, r.boss, ...r.keys, ...touch]) if (o && o.w > 0) expect(overlap(c, o), `${JSON.stringify(c)} vs ${JSON.stringify(o)}`).toBe(false);
    };
    await clearOf();
    await expect.poll(async () => (await st(page)).mode !== 'play' || !!(await page.evaluate(() => window.__game.bossBar)), { timeout: 300_000, intervals: [250] }).toBe(true);
    if ((await st(page)).mode === 'play') { await clearOf(); await page.screenshot({ path: `${SHOTS}/${tag}_141_boss.png` }); }
    await page.evaluate(() => { window.__game.auto(false); window.__game.game.god = false; });

    expect(errors).toEqual([]);
    await ctx.close();
  });
}
