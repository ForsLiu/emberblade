import fs from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, SHOTS } from './helpers';

// BACKLOG 183d (docs/ART.md 面板能往下滑的提示, 角花让位): the smallest phones. A panel with more under its foot shows a gold
// arrow, gone once it is slid there; everything on it can be reached by a finger and nothing lies on anything else; the
// upper right scroll of the frame gives way to a system button on it. Screenshots `{n,s}_183d_*.png`.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
type R = { x: number; y: number; width: number; height: number };
const meets = (a: R, b: R): boolean => a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1;
const box = async (page: Page, sel: string): Promise<R> => (await page.locator(sel).boundingBox())!;
const left = (page: Page, ov: string): Promise<number> => page.evaluate((o) => { const p = document.querySelector(`#${o} > .panel`)!; return p.scrollHeight - p.clientHeight - p.scrollTop; }, ov);
const knot = (page: Page, ov: string): Promise<boolean> => page.evaluate((o) => document.querySelector(`#${o} > .panel`)!.classList.contains('noKnot'), ov);

/** A finger slides panel `ov` up from its title until it stops (real touches: a panel that does not scroll would fail here). */
async function slide(page: Page, ov: string): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  for (let i = 0; i < 8 && await left(page, ov) > 1; i++) {
    const b = await box(page, `#${ov} > .panel`), x = Math.round(b.x + 8), y0 = Math.round(b.y + b.height - 40), step = (y0 - b.y - 20) / 10;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
    for (let k = 1; k <= 10; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 - k * step }] }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(r))); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
}

for (const [tag, vp] of [['n', { width: 360, height: 640 }], ['s', { width: 667, height: 320 }]] as const) {
  test(`${tag}: ${vp.width}×${vp.height}: what is under a panel's foot is pointed at and reached`, async ({ browser }) => {
    const { ctx, page } = await newMobilePage(browser, vp), errors = collectErrors(page, `${tag} `), arrow = page.locator('#more'), shot = (n: string) => page.screenshot({ path: `${SHOTS}/${tag}_183d_${n}.png` });
    await openGame(page);
    // a new game's class panel
    await press(page, '#ovTitle button[data-act="new"]', true); await press(page, '#rsCards [data-new]', true); await press(page, '#ovName button[data-act="nameOk"]', true); await expect(page.locator('#ovClass')).toHaveClass(/show/);
    const reach = async (ov: string, foot: string): Promise<void> => {
      const more = await left(page, ov) > 6; if (more) await expect(arrow).toBeVisible(); else await expect(arrow).toBeHidden();
      if (more) { const a = await box(page, '#more'), p = await box(page, `#${ov} > .panel`); expect(a.y).toBeLessThan(p.y + p.height); expect(p.y + p.height - a.y).toBeLessThanOrEqual(15); expect(a.y + a.height).toBeLessThanOrEqual(vp.height); expect(meets(a, await box(page, foot)), `${ov}: over its button`).toBe(false); await slide(page, ov); expect(await left(page, ov)).toBeLessThanOrEqual(6); await expect(arrow).toBeHidden(); }
      const f = await box(page, foot), p = await box(page, `#${ov} > .panel`); expect(f.y + f.height, foot).toBeLessThanOrEqual(p.y + p.height); expect(f.y, foot).toBeGreaterThanOrEqual(p.y);
    };
    await shot('class'); await reach('ovClass', '#clsOk');

    await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, FIXTURE); await openGame(page, '?dev'); // (转职 is only there with ?dev, BACKLOG 191)
    await press(page, '#tCont', true); await expect(page.locator('#ovTown')).toHaveClass(/show/);
    for (const [act, ov] of [['well', 'ovWell'], ['book', 'ovBook'], ['change', 'ovChange']] as const) {
      await press(page, `#ovTown [data-act="${act}"]`, true); await expect(page.locator(`#${ov}`)).toHaveClass(/show/); await shot(act);
      if (act === 'well') expect(await left(page, ov)).toBeGreaterThan(6); // it does not fit on either
      if (act === 'change') expect(await page.locator('#chCards button').evaluateAll((l) => l.filter((b) => b.getBoundingClientRect().right > b.closest('.pcard')!.getBoundingClientRect().right).length)).toBe(0);
      await reach(ov, `#${ov} > .panel > .row button`); await press(page, `#${ov} > .panel > .row button`, true); await expect(page.locator('#ovTown')).toHaveClass(/show/); // tapped where it lies
    }
    await expect(arrow).toBeVisible({ visible: await left(page, 'ovTown') > 6 }); // 落星镇's own menu is a little too tall for the narrow one

    // the forge's 分解 tab: one under another
    await press(page, '#ovTown [data-act="forgePanel"]', true); await press(page, '#fTabSmash', true); await shot('smash');
    const parts = ['#smTools', '#smList', '#smAllRow', '#smNoEpic', '#ovForge > .panel > .row']; const at = await Promise.all(parts.map((q) => box(page, q)));
    expect(at[1].height).toBeGreaterThan(50); for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) expect(meets(at[i], at[j]), `${parts[j]} / ${parts[i]}`).toBe(false);
    await reach('ovForge', '#ovForge > .panel > .row button'); await shot('smash2'); await press(page, '#ovForge > .panel > .row button', true);

    // the skill panel starts at the top of the screen: its corner gives way to the button on it; the town's menu is clear of them
    expect(await knot(page, 'ovTown')).toBe(false); await press(page, '#ovTown [data-act="skills"]', true); await expect.poll(() => knot(page, 'ovSkills')).toBe(true); await shot('skills');
    await press(page, '#ovSkills [data-act="panelBack"]', true); await page.evaluate(() => { window.__game.goto('play', 0); }); await page.waitForFunction(() => window.__game.game.mode === 'play' && window.__game.game.time > 0.2); await page.evaluate(() => (document.querySelector('#tools [data-act="pause"]') as HTMLElement).click()); await expect(page.locator('#ovPause')).toHaveClass(/show/); await expect(page.locator('#tipHint')).toBeVisible(); expect(meets(await box(page, '#tipHint'), await box(page, '#ovPause > .panel'))).toBe(false); await shot('pause');
    expect(errors).toEqual([]); await ctx.close();
  });
}
