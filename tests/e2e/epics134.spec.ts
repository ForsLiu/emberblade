import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// "打断！" over a 重创 steps this far up (data/epics.json flaw.num.brkUp, docs/ART.md 重创)
const BRK_UP: number = JSON.parse(fs.readFileSync('data/epics.json', 'utf8')).flaw.num.brkUp;

// BACKLOG 134 (SPEC M5 7., docs/ART.md 套装和史诗的特效、异常状态): in the 修炼场, 雷鸣 worn: 拔刀术 held by the real key (its
// touch button held on a phone) until the charge fills: an ivory bolt drops onto the nearest skeleton, which wears the 雷印
// icon. 破绽 worn: a boss in its wind-up, 挑天斩 (heavy) by the real key interrupts it: the long white-gold gash on it, the
// ring and the skeleton beside it knocked away. The numbers are checked in tests/unit/epics134.test.ts; the screenshots are
// for looking at. BACKLOG 145: the 重创's own number and "打断！" above it (shot 0.35 s on).

type TF = { marks: { kind: string; left: number }[]; bolts: number[]; flaws: number; flare: number };
const tf = (page: Page): Promise<TF> => page.evaluate(() => window.__game.state().epics as TF);
const freeze = (page: Page, on: boolean) => page.evaluate((f) => { window.__game.game.frozen = f; }, on);

/** Wears the 史诗 named `name`, the bar `bar`, and puts down `kinds` (standing still unless a boss) at `dx` px from the hero. */
async function setUp(page: Page, name: string, bar: string[], kinds: string[], dx: number[]): Promise<void> {
  await page.evaluate(([n, b, ks]) => {
    const G = window.__game, i = G.D.equipment.findIndex((q: { name: string }) => q.name === n);
    G.dojo.set({ lv: 40, gear: { weapon: i } }); G.dojo.set({ hero: { infMp: true, noCd: true, learnAll: true, inv: true } });
    G.bar([...(b as string[]), ...Array(14 - (b as string[]).length).fill(null)]);
    G.dojo.clearFoes(); for (const k of ks as string[]) G.dojo.spawn(k, { act: k !== 'skeleton' });
    const h = G.hero; h.x = 420; h.face = 1; h.state = 'idle'; h.vx = 0;
  }, [name, bar, kinds] as const);
  await expect.poll(() => page.evaluate((n) => { const fs = window.__game.ents.filter((m: { foe?: object; remove?: boolean; state: string }) => m.foe && !m.remove); return fs.length === n && fs.every((m: { state: string }) => m.state !== 'spawn'); }, kinds.length)).toBe(true);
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

for (const [name, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${name}: 雷鸣's bolt and 雷印 at a full charge, 破绽's 重创 on an interrupt`, async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tap, isMobile: tap }), page = await ctx.newPage();
    const errors = collectErrors(page, name + ' ');
    await page.goto('./?dev&dojo&seed=134');
    await page.waitForFunction(() => !!window.__game?.game.dojo);

    // 雷鸣: hold 拔刀术 until it fills; the bolt is lit 3 frames: freeze in one of them
    await setUp(page, '雷鸣', ['draw', 'rise'], ['skeleton', 'skeleton'], [110, 170]);
    await hold(page, 'draw', tap, true);
    await expect.poll(() => page.evaluate(() => {
      const b = (window.__game.state().epics as TF).bolts, ok = b.length > 0 && b[b.length - 1] <= 0.04; if (ok) window.__game.game.frozen = true; return ok;
    }), { timeout: 5000, intervals: [5] }).toBe(true);
    await page.screenshot({ path: `${SHOTS}/${name}_134_bolt.png` });
    let s = await tf(page);
    expect(s.marks).toHaveLength(1); expect(s.marks[0].left).toBeGreaterThan(7.5);
    // the icon over its head, a moment later (still charging)
    await freeze(page, false);
    await expect.poll(async () => { const b = (await tf(page)).bolts; return b[b.length - 1] >= 0.5; }, { intervals: [10] }).toBe(true);
    await freeze(page, true);
    expect((await tf(page)).marks).toHaveLength(1); // still charging (it lets go by itself 0.6 s after full)
    await page.screenshot({ path: `${SHOTS}/${name}_134_mark.png` });
    await freeze(page, false);
    await hold(page, 'draw', tap, false);
    // the cut through it is the hero's own next hit: the mark is used and it flies
    await expect.poll(async () => (await tf(page)).marks.length, { timeout: 3000 }).toBe(0);
    expect((await page.evaluate(() => window.__game.stats().gear['雷鸣']?.n)) ?? 0).toBe(1);

    // 破绽: a boss winds up next to the hero; 挑天斩 (heavy) in its wind-up interrupts it
    await setUp(page, '破绽', ['rise', 'draw'], ['hawk', 'skeleton'], [46, 120]);
    for (let i = 0; i < 8 && (await tf(page)).flaws === 0; i++) {
      // wait for a wind-up (hold the boss still next to the hero, its interrupt cooldown run out)
      await expect.poll(() => page.evaluate(() => {
        const G = window.__game, h = G.hero, b = G.ents.find((m: { kind: string; remove?: boolean }) => m.kind === 'boss' && !m.remove);
        b.x = h.x + 46; b.y = h.y; h.face = 1; const ok = b.state === 'wind' && b.brkCd <= 0 && b.st < 0.1 && h.state === 'idle'; return ok;
      }), { timeout: 8000, intervals: [5] }).toBe(true);
      await hold(page, 'rise', tap, true); await hold(page, 'rise', tap, false);
      // 挑天斩 under way, then either its hit interrupted the wind-up (freeze at once: the gash lasts 0.2 s) or it is over
      await expect.poll(() => page.evaluate(() => window.__game.hero.mkey === 'rise'), { timeout: 2000, intervals: [5] }).toBe(true);
      await expect.poll(() => page.evaluate(() => {
        const E = window.__game.state().epics as TF, ok = E.flaws > 0; if (ok) window.__game.game.frozen = true; return ok || window.__game.hero.mkey !== 'rise';
      }), { timeout: 3000, intervals: [5] }).toBe(true);
    }
    s = await tf(page); expect(s.flaws).toBe(1); expect(s.flare).toBeLessThan(0.1);
    await page.screenshot({ path: `${SHOTS}/${name}_134_flaw.png` });
    // BACKLOG 145 (docs/ART.md 伤害数字 重创): the 重创's own number (× 1.5, the gash on its left, held 0.6 s); "打断！" 12 px above it
    type N = { kind: string; z: number; gash?: boolean; t: number; ref: object };
    const nums = await page.evaluate(() => {
      const G = window.__game, b = G.ents.find((m: { kind: string; remove?: boolean }) => m.kind === 'boss' && !m.remove);
      return (G.nums as N[]).filter((n) => n.ref === b).map((n) => ({ kind: n.kind, z: n.z, gash: !!n.gash, t: n.t }));
    });
    const gash = nums.find((n) => n.gash), brk = nums.find((n) => n.kind === 'brk');
    expect(gash, '重创 number').toBeTruthy(); expect(brk, '打断！').toBeTruthy();
    expect(brk!.z - gash!.z).toBeCloseTo(BRK_UP, 6);
    // 0.35 s on: the 重创 still where it came up, "打断！" floating on above it (frozen there for the shot)
    await freeze(page, false);
    await expect.poll(() => page.evaluate(() => {
      const G = window.__game, n = (G.nums as N[]).find((x) => x.gash), ok = !n || n.t >= 0.35; if (ok) G.game.frozen = true; return ok && !!n;
    }), { timeout: 3000, intervals: [5] }).toBe(true);
    await page.screenshot({ path: `${SHOTS}/${name}_145_gash.png` });
    await freeze(page, false);
    expect((await page.evaluate(() => window.__game.stats().gear['破绽']?.n)) ?? 0).toBeGreaterThanOrEqual(2); // the 重创 and the skeleton in the ring
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
