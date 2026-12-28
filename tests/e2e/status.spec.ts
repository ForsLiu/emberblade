import { test, expect, type Page } from '@playwright/test';
import { collectErrors, enterDungeon, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

/** `white`/`red`/`yellow`: changed pixels mostly covered by that colour (a solid outline pixel); `blend`: changed pixels
 * that are a partial blend toward one of them; `other`: anything else. */
type Tally = { diff: number; white: number; red: number; yellow: number; blend: number; other: number; outside: number };

/**
 * With the game frozen, reads the canvas once with status outlines hidden (dbg.noOutline, a render-only switch) and once
 * shown (a few times over, to skip pixels that change by themselves), and sorts the pixels that differ by colour. `who` picks the actor: 'hero', 'boss', or a monster kind.
 * Pixels that differ outside a box around that actor count as `outside`.
 */
function compare(page: Page, who: string): Promise<Tally> {
  return page.evaluate((w) => new Promise<Tally>((done) => {
    const G = window.__game, cv = document.getElementById('cv') as HTMLCanvasElement, c = cv.getContext('2d')!, V = G.view, S = cv.width / V.w;
    const e = w === 'hero' ? G.hero : w === 'boss' ? G.game.boss : G.ents.find((m: { kind: string }) => m.kind === w);
    // view: a portrait phone shows a crop of the world starting at buffer column x0, below a HUD strip `top` px high
    // the box reaches 60 px past the body, or for a boss past its longest drawn part (老霍克's halberd is 100 px, BACKLOG 28)
    const reach = Math.max(e.w / 2 + 60, e.kind === 'boss' ? Math.max(...Object.values(G.D.bosses[e.bid].parts as Record<string, number>)) + 10 : 0);
    const cam = G.game.camX + V.x0, x0 = (e.x - cam - reach) * S, x1 = (e.x - cam + reach) * S, y0 = (V.top + e.y - e.z - Math.max(e.h + 60, reach + 50)) * S, y1 = (V.top + e.y + 18) * S;
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    (async () => {
      // frames alternate hidden / shown; a pixel counts only if it is steady across every hidden frame and every shown
      // one, so anything that changes on its own (HUD effects running on real time) is skipped
      const grab = async (hide: boolean) => { G.dbg.noOutline = hide; await frame(); return c.getImageData(0, 0, cv.width, cv.height).data; };
      const offs = [await grab(true)], ons = [await grab(false)];
      offs.push(await grab(true)); ons.push(await grab(false)); offs.push(await grab(true)); G.dbg.noOutline = false;
      const off = offs[0], on = ons[0];
      const steady = (fs: Uint8ClampedArray[], i: number) => fs.every((f) => f[i] === fs[0][i] && f[i + 1] === fs[0][i + 1] && f[i + 2] === fs[0][i + 2]);
      const COLS: [string, number[]][] = [['white', [255, 255, 255]], ['red', [255, 59, 47]], ['yellow', [255, 210, 63]]];
      const t: Tally = { diff: 0, white: 0, red: 0, yellow: 0, blend: 0, other: 0, outside: 0 };
      for (let i = 0; i < on.length; i += 4) {
        if (!steady(offs, i) || !steady(ons, i)) continue;
        // a change of a few levels (rounding, or a faint blend whose colour cannot be told) is not counted
        if (Math.max(Math.abs(on[i] - off[i]), Math.abs(on[i + 1] - off[i + 1]), Math.abs(on[i + 2] - off[i + 2])) <= 10) continue;
        t.diff++;
        const p = i / 4, x = p % cv.width, y = Math.floor(p / cv.width);
        if (x < x0 || x > x1 || y < y0 || y > y1) t.outside++;
        // whether some outline colour (white #ffffff, red #ff3b2f, yellow #ffd23f) explains the change: on = off + a·(colour − off)
        // with one blend factor a for all three channels (anti-aliased edges of rotated swords and see-through
        // parts of the body let it through partly; the vignette darkens a little)
        let err = 1e9, best = '', alpha = 0;
        for (const [name, col] of COLS) {
          let num = 0, den = 0;
          for (let k = 0; k < 3; k++) { const d = col[k] - off[i + k]; num += (on[i + k] - off[i + k]) * d; den += d * d; }
          const a = den ? num / den : 0; if (a < 0.02) continue;
          let e2 = 0; for (let k = 0; k < 3; k++) e2 = Math.max(e2, Math.abs(off[i + k] + a * (col[k] - off[i + k]) - on[i + k]));
          if (e2 < err) { err = e2; best = name; alpha = a; }
        }
        // mostly covered (a ≥ 0.6): a solid outline pixel of that colour; less: a blend at an anti-aliased edge
        if (err >= 40) t.other++; else if (alpha >= 0.6) t[best as 'white']++; else t.blend++;
      }
      done(t);
    })();
  }), who);
}

/**
 * Every changed pixel is around the actor and is the outline colour or a partial blend toward an outline colour (anti-
 * aliased sword edges); the solid outline pixels are all `colour`, and there are enough of them.
 */
function expectOutline(t: Tally, colour: 'white' | 'red' | 'yellow', S2: number, what: string): void {
  expect(t[colour], `${what}: solid ${colour} outline pixels`).toBeGreaterThan(30 * S2);
  expect(t.white + t.red + t.yellow - t[colour], `${what}: no solid pixels of another outline colour`).toBe(0);
  expect(t.other, `${what}: nothing but outline colours`).toBe(0);
  expect(t.outside, `${what}: only around the actor`).toBe(0);
}
/** Red or yellow, whichever is showing now. */
function armorColour(t: Tally): 'red' | 'yellow' { return t.red >= t.yellow ? 'red' : 'yellow'; }

/** Freezes inside the page on the first frame where `cond(hero)` holds. */
function freezeHeroWhen(page: Page, cond: string): Promise<void> {
  return page.evaluate((c) => new Promise<void>((done) => {
    const G = window.__game, f = new Function('h', `return ${c}`) as (h: unknown) => boolean;
    const check = () => { if (f(G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }), cond);
}

async function run(page: Page, tag: string, tap: boolean): Promise<void> {
  const errors = collectErrors(page, tag + ' ');
  await openGame(page);
  await enterDungeon(page, 0, tap);
  const S2 = await page.evaluate(() => { const s = (document.getElementById('cv') as HTMLCanvasElement).width / window.__game.view.w; return s * s; });
  // 坠星斩 (S) is used below: as if 黑泥洼 was cleared (BACKLOG 24, skills unlock by first clears)
  await page.evaluate(() => { window.__game.game.god = true; window.__game.save.cleared = 1; window.__game.save.lv = 5; window.__game.bar('tidy'); }); // 坠星斩 on the bar (BACKLOG 83)
  await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: { state: string }) => e.state !== 'spawn')), { timeout: 15000 }).toBe(true);
  // keep the room's monsters out of the way
  await page.evaluate(() => { const G = window.__game; G.hero.x = 200; G.hero.y = 222; for (const e of G.ents) Object.assign(e, { x: 900, cd: 99, state: 'idle', inv: 0 }); });
  await page.waitForTimeout(200);

  // hero back-step: white
  await page.evaluate(() => { const G = window.__game; G.inp.buf = 'back'; G.inp.bufT = G.game.atime; });
  await freezeHeroWhen(page, "h.mkey === 'back' && h.mt > 0.03 && h.mt < 0.2");
  await page.screenshot({ path: `${SHOTS}/${tag}_status_back.png` });
  expectOutline(await compare(page, 'hero'), 'white', S2, 'back-step');

  // hero 坠星斩: red or yellow, and the other one a few frames later
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
  await page.evaluate(() => { const G = window.__game; G.hero.inv = 0; G.inp.buf = 'meteor'; G.inp.bufT = G.game.atime; });
  await freezeHeroWhen(page, "h.mkey === 'meteor' && h.mt > 0.05 && h.inv <= 0");
  await page.screenshot({ path: `${SHOTS}/${tag}_status_fallstar.png` });
  const first = await compare(page, 'hero'), c1 = armorColour(first);
  expectOutline(first, c1, S2, '坠星斩');
  let flipped: Tally | null = null;
  for (let n = 0; n < 5 && !flipped; n++) {
    await page.evaluate(() => { window.__game.game.stepN = 1; });
    await expect.poll(() => page.evaluate(() => window.__game.game.stepN)).toBe(0);
    const t = await compare(page, 'hero');
    if (armorColour(t) !== c1) flipped = t;
  }
  expect(flipped, '坠星斩 outline flips colour within ~0.06 s').not.toBeNull();
  expectOutline(flipped!, c1 === 'red' ? 'yellow' : 'red', S2, '坠星斩 after a few frames');
  await page.screenshot({ path: `${SHOTS}/${tag}_status_fallstar2.png` });

  // night slime getting up: white
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await expect.poll(() => page.evaluate(() => { const h = window.__game.hero; return h.state === 'idle' && h.inv <= 0; })).toBe(true);
  await page.evaluate(() => {
    const G = window.__game, s = G.ents.find((e: { kind: string }) => e.kind === 'slime');
    for (const e of G.ents) if (e !== s) e.remove = true;
    Object.assign(s, { x: G.hero.x + 120, y: 222, z: 0, vx: 0, vz: 0, state: 'getup', st: 0, inv: 0.4 }); G.game.frozen = true;
  });
  await page.screenshot({ path: `${SHOTS}/${tag}_status_getup.png` });
  expectOutline(await compare(page, 'slime'), 'white', S2, 'slime getting up');

  // boss swing wind-up: red-yellow while the weak spot is lit (a first clear again, so it is 老霍克 himself, not his star shade)
  await page.evaluate(() => { const G = window.__game; G.game.frozen = false; G.save.cleared = 0; G.save.lv = 1; G.room(2); });
  await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state), { timeout: 15000 }).toMatch(/idle|walk/);
  // the dust of its landing settles first (it lives 0.45 s): frozen in it, the outline laid over a grain at its feet is no pixel of the outline's own colour (BACKLOG 275)
  const down = await page.evaluate(() => { const G = window.__game; Object.assign(G.game.boss, { cd: 99 }); G.hero.inv = 9; return G.game.atime as number; });
  await expect.poll(() => page.evaluate(() => window.__game.game.atime as number)).toBeGreaterThan(down + 0.6);
  await page.evaluate(() => {
    const G = window.__game, b = G.game.boss; G.hero.x = b.x - 140; G.hero.y = b.y; G.hero.inv = 0;
    Object.assign(b, { state: 'wind', mv: 'sweep', st: 0.1, brkCd: 0, vx: 0, kb: 0 }); G.game.frozen = true;
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: `${SHOTS}/${tag}_status_boss.png` });
  const boss = await compare(page, 'boss');
  expectOutline(boss, armorColour(boss), S2, 'boss swing wind-up');
  // the weak spot is lit at the same time (the wind-up can be interrupted: logic/combat.ts breakable)
  expect(await page.evaluate(() => { const b = window.__game.game.boss; return b.state === 'wind' && b.brkCd <= 0 && !b.jumped && !b.dead; })).toBe(true);
  expect(errors).toEqual([]);
}

// BACKLOG 40: super armor shows a red-yellow outline, invincibility a white one (docs/PILLARS.md 状态提示).
test('d: status outlines on the hero, a night slime and the boss', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  await run(page, 'd', false);
  await ctx.close();
});

test('p: status outlines on a portrait phone', async ({ browser }) => {
  const { ctx, page } = await newMobilePage(browser, VIEWPORTS.portrait);
  await run(page, 'p', true);
  await ctx.close();
});
