import { test, expect, type Page } from '@playwright/test';
import { pressSkill, SHOTS } from './helpers';
import { cast, dress, steps } from './look229';
import { strip, yard } from './strips';

// BACKLOG 229: what changed to look at in the 修炼场 (`229_*.png`), by the real keys: 灰烬 5 件 backing off, 巡夜者 5 件's small ones set off by a
// bullet, 焚城's fire as deep as it burns with the mark in the middle of the heat bar, 总动员's arcs, 穿甲弹's diamond; and the new lines of the words.
type E = any;
const shot = (page: Page, name: string): Promise<unknown> => page.screenshot({ path: `${SHOTS}/229_${name}.png` });
const until = (page: Page, src: string): Promise<unknown> => page.evaluate((s) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${s}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), src);
const go = (page: Page): Promise<void> => page.evaluate(() => { window.__game.game.frozen = false; });

test('d: 229: the sets, the fire, the arcs, the diamond', async ({ browser }) => {
  test.setTimeout(90_000); const { page, errors } = await yard(browser, '');
  await dress(page, 'cannon', ['fanfire', 'grenade', 'flamer', 'gatling'], ['ash']);
  await strip(page, 'ash', { ...cast('fanfire', 56), keys: async (p) => { await pressSkill(p, 'fanfire', false); await steps(p, 6); await p.keyboard.down('ArrowLeft'); }, up: 'ArrowLeft' }, 229);
  expect(await page.evaluate(() => window.__game.hero.x)).toBeLessThan(240);
  await dress(page, 'cannon', ['grenade'], ['nightwatch']); await page.evaluate(() => { const h = window.__game.hero; Object.assign(h, { x: 240, y: 224, face: 1 }); });
  await pressSkill(page, 'grenade', false); await until(page, `E.projs.filter((p) => p.small).length === 3 && E.projs.find((p) => p.small).t > 0.2`); await shot(page, 'mines'); await go(page);
  await page.keyboard.press('KeyX'); await until(page, `E.projs.filter((p) => p.small).length < 3`); await shot(page, 'mines_shot'); await go(page);
  await dress(page, 'cannon', ['flamer', 'gatling'], ['siege'], '焚城'); await page.evaluate(() => { const G = window.__game; Object.assign(G.hero, { x: 260, y: 224, face: 1 }); G.heat(0); }); await pressSkill(page, 'flamer', false); await until(page, `h.mkey === 'flamer' && h.mt > 0.8`); await shot(page, 'flamer'); await go(page);
  await until(page, `h.state === 'idle'`); await shot(page, 'fire'); await go(page);
  await dress(page, 'clock', ['muster', 'turret', 'bees', 'ironGuard', 'kick'], []); for (const k of ['turret', 'bees', 'ironGuard', 'muster']) { await pressSkill(page, k, false); await page.waitForTimeout(900); }
  await page.waitForTimeout(700); await shot(page, 'arcs'); await pressSkill(page, 'kick', false); await until(page, `h.mkey === 'kick' && h.mt > 0.02`); await shot(page, 'arcs_lit'); await go(page);
  await dress(page, 'pistol', ['ammo', 'spinKick'], []); await page.evaluate(() => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post') as E; Object.assign(G.hero, { x: p.x - 90, y: p.y, face: 1 }); });
  await pressSkill(page, 'ammo', false); await page.waitForTimeout(150); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300); await page.keyboard.down('KeyX'); await page.waitForTimeout(900); await page.keyboard.up('KeyX'); await shot(page, 'pct');
  expect(errors).toEqual([]); await page.context().close();
});

test('d: 229: the words on the skill page', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await dress(page, 'cannon', ['gatling', 'flamer', 'bigShot'], ['siege', 'gunsmith'], '焚城');
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  for (const [k, w] of [['flamer', '烧 6 秒。踩上去就灼烧；已经在烧的，再多烧一份。']] as const) { await page.hover(`#skList [data-row="${k}"] .tipName`); const t = page.locator('#skillTip'); await expect(t).toContainText(w); const b = (await t.boundingBox())!; expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(720); await shot(page, `tip_${k}`); }
  expect(errors).toEqual([]); await page.context().close();
});
