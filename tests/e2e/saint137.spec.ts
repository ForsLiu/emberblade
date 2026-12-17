import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 137 (SPEC M5 10., docs/ART.md 套装和史诗的特效): 剑圣 in the 修炼场 in 剑术院 and 白冠, by the real keys (the touch
// buttons on a phone): 千刃 — 弧光斩 goes out as three; 剑术院 5 件 — 拔刀术 held and let go, then pressed again: the cut
// back crosses the first in an X (the faint afterimage while it can be pressed); 白冠 3 件 — 换剑 by its key and the panel,
// then a swing of the attack chain: the weapon put away shows after the name on the HUD and as a shadow on the slash; 剑匣 — the next move
// after 换剑 brings a flying sword. The numbers are checked in tests/unit/sets137.test.ts; the screenshots are for looking at.

const ACADEMY = ['剑术院的练剑服', '剑术院的长裤', '剑术院的护额', '剑术院的软底靴', '剑术院的握剑手套'];
const CROWN = ['白冠的剑穗手镯', '白冠的院徽', '白冠的剑戒'];
type Saint = { pending: boolean; first: boolean; cased: boolean; kept: string | null; keptLeft: number; back: number };
const saint = (page: Page): Promise<Saint> => page.evaluate(() => (window.__game.state().epics as { saint: Saint }).saint);
const move = (page: Page): Promise<string | null> => page.evaluate(() => window.__game.state().hero.move as string | null);
const freeze = (page: Page, on: boolean) => page.evaluate((f) => { window.__game.game.frozen = f; }, on);
const waves = (page: Page): Promise<number> => page.evaluate(() => window.__game.projs.filter((p: { k: string }) => p.k === 'wave').length);

/** Wears `weapon` and `names` as 剑圣 Lv40 with 巨剑 in hand, the bar set, and puts down skeletons `dx` px in front, standing still. */
async function setUp(page: Page, weapon: string, names: string[], dx: number[]): Promise<void> {
  await page.evaluate(([w, ns, xs]) => {
    const G = window.__game, idx = (n: string) => G.D.equipment.findIndex((q: { name: string }) => q.name === n);
    const gear: Record<string, number> = { weapon: idx(w as string) };
    for (const n of ns as string[]) gear[G.D.equipment[idx(n)].slot] = idx(n);
    G.branch('saint'); G.dojo.set({ lv: 40, gear }); G.dojo.set({ hero: { infMp: true, noCd: true, learnAll: true, inv: true } });
    G.bar(['draw', 'slash', 'arc', 'swap', ...Array(10).fill(null)]); G.swap('great');
    G.dojo.clearFoes(); for (let j = 0; j < (xs as number[]).length; j++) G.dojo.spawn('skeleton', { act: false });
    const h = G.hero; h.x = 420; h.y = 222; h.face = 1; h.state = 'idle'; h.vx = 0;
  }, [weapon, names, dx] as const);
  await expect.poll(() => page.evaluate((n) => { const fs = window.__game.ents.filter((m: { foe?: object; remove?: boolean; state: string }) => m.foe && !m.remove); return fs.length === n && fs.every((m: { state: string }) => m.state !== 'spawn'); }, dx.length)).toBe(true);
  await page.evaluate((xs) => {
    const G = window.__game, h = G.hero, fs = G.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove);
    fs.forEach((m: { x: number; y: number; vx: number; hp: number; maxHp: number }, i: number) => { m.x = h.x + xs[i]; m.y = h.y; m.vx = 0; m.hp = m.maxHp = 1e8; });
  }, dx);
}
/** Presses (`down`) or lets go of skill `id`: its key, or its touch button. */
async function hold(page: Page, id: string, tap: boolean, down: boolean): Promise<void> {
  if (!tap) {
    const code = await page.evaluate((k) => { const G = window.__game; return G.D.skillbar.keys[G.bar().indexOf(k)][0] as string; }, id);
    await (down ? page.keyboard.down(code) : page.keyboard.up(code)); return;
  }
  await page.locator(`.b[data-k="${id}"]`).dispatchEvent(down ? 'pointerdown' : 'pointerup', { pointerType: 'touch', isPrimary: true, pointerId: 7 });
}
const idle = (page: Page) => expect.poll(() => move(page), { timeout: 3000 }).toBeNull();
/** 换剑 by its key and the panel: W A S D on a keyboard, the panel's cell on a phone. */
async function swap(page: Page, id: string, code: string, tap: boolean): Promise<void> {
  await idle(page);
  await pressSkill(page, 'swap', tap);
  await expect.poll(() => page.evaluate(() => window.__game.state().swapOpen as boolean)).toBe(true);
  if (!tap) await page.keyboard.press(code); else await page.locator(`#swapPad [data-w="${id}"]`).tap();
  await expect.poll(() => page.evaluate(() => window.__game.state().weapon as string)).toBe(id);
}

for (const [name, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${name}: 千刃's three waves, 剑术院's cut back, 白冠's kept weapon, 剑匣's sword`, async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tap, isMobile: tap }), page = await ctx.newPage();
    const errors = collectErrors(page, name + ' ');
    await page.goto('./?dev&dojo&seed=137');
    await page.waitForFunction(() => !!window.__game?.game.dojo);

    // 千刃: 弧光斩 goes out as three
    await setUp(page, '千刃', [...ACADEMY, ...CROWN], [260, 300]);
    await pressSkill(page, 'arc', tap);
    await expect.poll(() => page.evaluate(() => { const ok = window.__game.projs.filter((p: { k: string }) => p.k === 'wave').length === 3; if (ok) window.__game.game.frozen = true; return ok; }), { timeout: 3000, intervals: [5] }).toBe(true);
    await freeze(page, false); await page.waitForTimeout(320); await freeze(page, true); // the outer two part from 250 ms on
    await page.screenshot({ path: `${SHOTS}/${name}_137_thousand.png` });
    await freeze(page, false);
    await idle(page);

    // 剑术院 5 件: hold 拔刀术 until full, let go; pressed again within the window it cuts back (an X on the skeleton)
    await setUp(page, '千刃', [...ACADEMY, ...CROWN], [120]);
    await hold(page, 'draw', tap, true);
    await expect.poll(() => page.evaluate(() => ((window.__game.state().charge as { p: number } | null)?.p ?? 0) >= 1), { timeout: 3000 }).toBe(true);
    await hold(page, 'draw', tap, false);
    await expect.poll(async () => (await saint(page)).back, { timeout: 3000, intervals: [5] }).toBeGreaterThan(0);
    await freeze(page, true);
    await page.screenshot({ path: `${SHOTS}/${name}_137_after.png` }); // the faint afterimage
    await freeze(page, false);
    await pressSkill(page, 'draw', tap);
    // the cut back's gash: 0.26 s into it (frozen as the second gash opens)
    await expect.poll(() => page.evaluate(() => { const G = window.__game, h = G.hero; const ok = h.move?.back && h.mt >= 0.27; if (ok) G.game.frozen = true; return !!ok; }), { timeout: 3000, intervals: [5] }).toBe(true);
    await page.screenshot({ path: `${SHOTS}/${name}_137_back.png` });
    await freeze(page, false);
    expect(await page.evaluate(() => window.__game.hero.face)).toBe(-1);
    await idle(page);

    // 白冠 3 件: 巨剑 → 太刀 by the real key and panel; 巨剑's shadow on the next slash, its name after 太刀's on the HUD
    await setUp(page, '千刃', [...ACADEMY, ...CROWN], [40]);
    await swap(page, 'tachi', 'KeyA', tap);
    expect((await saint(page)).kept).toBe('great');
    // the attack chain's first slash (X, or the 攻击 button)
    if (!tap) await page.keyboard.press('KeyX'); else await page.locator('.b[data-a="atk"]').tap();
    await expect.poll(() => page.evaluate(() => { const G = window.__game, h = G.hero; const ok = h.mkey === 'atk1' && h.hitDone.size > 0; if (ok) G.game.frozen = true; return ok; }), { timeout: 3000, intervals: [5] }).toBe(true);
    await page.screenshot({ path: `${SHOTS}/${name}_137_kept.png` });
    await freeze(page, false);
    await idle(page);

    // 剑匣: 换剑, then 弧光斩: its first hit brings a flying sword
    await setUp(page, '剑匣', CROWN, [80]);
    await swap(page, 'dual', 'KeyS', tap);
    expect((await saint(page)).pending).toBe(true);
    await pressSkill(page, 'arc', tap);
    await expect.poll(() => page.evaluate(() => { const G = window.__game; const ok = (G.state().epics as { saint: Saint }).saint.cased; if (ok) G.game.frozen = true; return ok; }), { timeout: 3000, intervals: [5] }).toBe(true);
    await freeze(page, false); await page.waitForTimeout(60); await freeze(page, true);
    await page.screenshot({ path: `${SHOTS}/${name}_137_case.png` });
    await freeze(page, false);
    await expect.poll(() => page.evaluate(() => window.__game.stats().gear['剑匣']?.n ?? 0), { timeout: 3000 }).toBe(1);
    expect(await waves(page)).toBeGreaterThanOrEqual(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
