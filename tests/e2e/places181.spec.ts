import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// The second chapter's five places redrawn, and 落星镇 (BACKLOG 181, docs/ART.md 第二章的房间, 落星镇): every room of each on the
// three screens, no console errors, a picture of each looked at by hand (test-results/shots/*_181_*.png); the town with 0,
// 5 and 12 people lit, the menu of the longest save (every button on it) over nobody's head. What they are painted from is
// checked in tests/draw/places181.test.ts.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
const TWELVE = ['hock', 'bruno', 'tilly', 'harold', 'grin', 'finn', 'lyra', 'toby', 'amy', 'king', 'selene'];
/** The tallest anyone's head reaches over their feet, px (tests/draw/places181.test.ts). */
const TALL = 48;

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  const open = async (browser: import('@playwright/test').Browser) => (mobile ? newMobilePage(browser, vp) : (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })());

  test(`${tag}: the second chapter's five places, every room`, async ({ browser }) => {
    const { ctx, page } = await open(browser), errors = collectErrors(page, `${tag} `);
    await openGame(page);
    for (let d = 5; d < 10; d++) for (let r = 0; r < (d === 7 ? 4 : 3); r++) {
      await page.evaluate(([dg, rm]) => { const G = window.__game; G.game.frozen = false; G.goto('play', dg); if (rm) G.room(rm); G.game.god = true; G.hero.x = 520; G.hero.y = 222; }, [d, r]);
      // the monsters are in (past their white spawn outline), then hold still; the sealed chapel has none, only the king
      await page.waitForFunction((chapel) => { const G = window.__game; return G.game.time > 0.4 && (chapel || G.ents.some((e: { kind: string }) => e.kind !== 'prop')) && G.ents.every((e: { state: string }) => e.state !== 'spawn') && (G.game.frozen = true); }, d === 7 && r === 2, { timeout: 10_000 });
      expect(await page.evaluate(() => { const s = window.__game.state(); return [s.dungeon, s.room]; })).toEqual([d, r]);
      await page.screenshot({ path: `${SHOTS}/${tag}_181_${d + 1}_${r + 1}.png` });
    }
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test(`${tag}: 落星镇 with 0, 5 and 12 people, the menu over nobody's head`, async ({ browser }) => {
    const { ctx, page } = await open(browser), errors = collectErrors(page, `${tag} `);
    await page.goto('./');
    await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, FIXTURE);
    await openGame(page);
    for (const n of [0, 5, 12]) {
      await page.evaluate((ids) => { const G = window.__game; G.save.flags.rescued = {}; if (ids.length < 12) G.save.cleared = 4; else G.save.cleared = 10; /* past 审判庭地牢 玛格 is always free (BACKLOG 231) */ G.flags({ rescued: Object.fromEntries(ids.map((id) => [id, true])) }); G.goto('town'); }, n === 12 ? [...TWELVE, 'mag'] : TWELVE.slice(0, n));
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
      await expect.poll(() => page.evaluate(() => window.__game.state().town?.lit)).toBe(n);
      const t = await page.evaluate(() => {
        const G = window.__game, cv = document.getElementById('cv')!.getBoundingClientRect(), p = document.querySelector('#ovTown .panel')!.getBoundingClientRect();
        return { people: G.state().town!.people as { id: string; x: number }[], y: G.D.town.y as number, cv: { l: cv.left, t: cv.top, r: cv.right, b: cv.bottom }, p: { l: p.left, t: p.top, r: p.right, b: p.bottom } };
      });
      if (tag !== 'p') for (const q of t.people) { // the head's own box: 10 px wide, 14 high; portrait has the menu under the picture
        const k = (t.cv.b - t.cv.t) / 270, x = t.cv.l + q.x * k, top = t.cv.t + (t.y - TALL) * k, over = x + 5 * k > t.p.l && x - 5 * k < t.p.r && top < t.p.b && top + 14 * k > t.p.t;
        expect(over, `${n}: ${q.id}`).toBe(false);
      } else expect(t.p.t).toBeGreaterThanOrEqual(t.cv.b - 1);
      await page.screenshot({ path: `${SHOTS}/${tag}_181_town_${n}.png` });
    }
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
