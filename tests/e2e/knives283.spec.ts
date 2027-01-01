import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, fastFights, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 283: with ?dev a 刺客 can be made: the class card, the opening lines, 「独眼凯的活儿」 played by hand (飞刀 thrown, drawn out, a roll round 独眼凯 for the purse, the
// door), 落星镇, the forge and the panel telling the same number, 黑泥洼's first room. Without ?dev it can be picked too (BACKLOG 293).
interface Yard { phase: string; turns: number; fly: number; kai: { x: number; y: number; face: number }; straw: { x: number; y: number; stuck: number; down: boolean }[] }
const yard = (page: Page): Promise<Yard | null> => page.evaluate(() => window.__game.state().yard?.knife ?? null);
const seen = (page: Page): Promise<string[]> => page.evaluate(() => (window.__game.save.flags.seen as string[]).filter((k) => k.startsWith('knife.')));
const shot = (page: Page, name: string) => page.screenshot({ path: `${SHOTS}/283_d_${name}.png` });
/** Runs `f(yard.knife, hero)` every frame in the page until it is true. */
const when = (page: Page, f: string): Promise<void> => page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('k', 'h', `return ${src}`) as (k: unknown, h: unknown) => boolean, look = (): void => { if (ok(window.__game.state().yard.knife, window.__game.hero)) done(); else requestAnimationFrame(look); }; look(); }), f);
async function make(page: Page): Promise<void> {
  await openGame(page, '?dev'); await page.click('#ovTitle button[data-act="new"]'); await page.click('#rsCards [data-new]'); await page.click('#ovName button[data-act="nameOk"]');
  await expect(page.locator('#clsCards .shut')).toHaveCount(0) /* (the 骑士's opens with ?dev: BACKLOG 317) */; await page.click('#clsCards [data-cls="assassin"]'); await expect(page.locator('#clsOk')).toHaveText('就选刺客');
}

test('d: ?dev: the 刺客 from the class card through 独眼凯\'s job to 黑泥洼', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await make(page); const card = page.locator('#clsCards [data-cls="assassin"]'); await expect(card).toContainText('近战和远程都有，速度快，靠位置和技巧。'); await expect(card).toContainText('扫腿、烟雾弹'); await expect(card).toContainText('能拜师'); await shot(page, 'class');
  await page.click('#clsOk'); for (let n = 0; n < 3; n++) await page.click('#ovStory');
  await expect.poll(async () => (await yard(page))?.phase).toBe('throw'); await page.waitForTimeout(400); await shot(page, 'yard'); expect(await page.evaluate(() => [window.__game.stored().started, window.__game.state().bubble?.key])).toEqual([true, 'knife.start']);
  // thrown from where he starts, then on foot up to it and the third blow
  await page.keyboard.down('KeyX'); await when(page, 'k.straw[0].stuck >= 3'); await page.keyboard.up('KeyX'); await expect.poll(() => seen(page)).toEqual(['knife.start', 'knife.pull']); await shot(page, 'stuck');
  await page.keyboard.down('ArrowRight'); await when(page, 'k.straw[0].x - h.x < 34'); await page.keyboard.up('ArrowRight'); await page.keyboard.down('KeyX'); await when(page, `k.phase !== 'throw'`); await page.keyboard.up('KeyX');
  await when(page, `k.phase === 'show'`); await page.waitForTimeout(250); await shot(page, 'show'); await when(page, `k.phase === 'purse'`);
  // up to him, a roll past: the purse
  await page.keyboard.down('ArrowRight'); await when(page, 'k.kai.x - h.x < 40'); await page.keyboard.up('ArrowRight'); await page.keyboard.down('ArrowUp'); await when(page, 'h.y <= k.kai.y + 4'); await page.keyboard.up('ArrowUp'); await shot(page, 'front');
  await page.keyboard.down('ArrowRight'); await page.keyboard.press('KeyC'); await when(page, `k.phase === 'done' && k.fly > 0.15`); await page.keyboard.up('ArrowRight'); await shot(page, 'purse');
  await expect.poll(() => seen(page)).toEqual(['knife.start', 'knife.pull', 'knife.purse', 'knife.good', 'knife.go', 'knife.reply']); await expect.poll(() => page.evaluate(() => window.__game.state().bubble?.key), { timeout: 15_000 }).toBe('knife.good'); await shot(page, 'good');
  // a 草人 knocked apart, and up again
  await page.evaluate(() => { const E = window.__game, m = E.ents.find((e: any) => e.post?.straw), h = E.hero; m.hp = 1; h.x = m.x - 22; h.y = m.y; h.face = 1; }); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.keyboard.press('KeyA'); await when(page, 'k.straw[0].down'); await page.waitForTimeout(400); await shot(page, 'heap'); await when(page, '!k.straw[0].down');
  expect(await page.evaluate(() => window.__game.stats().maxLock)).toBe(0);
  await page.keyboard.down('ArrowRight'); await expect(page.locator('#ovTown')).toHaveClass(/show/, { timeout: 20_000 }); await page.keyboard.up('ArrowRight'); await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.start');
  for (const b of ['#bTrain', '#bWell', '#bLake']) await expect(page.locator(b)).toBeHidden();
  await page.click('#ovTown button[data-act="equip"]'); await expect(page.locator('#ovEquip')).toContainText('独眼凯的旧匕首'); await expect(page.locator('#eqStats')).toContainText('物理攻击'); await shot(page, 'equip'); await page.click('#ovEquip button[data-act="panelBack"]');
  // the forge: the number it promises is the one the panel then shows (the first levels never fail)
  await page.evaluate(() => { const E = window.__game; E.save.flags.rescued.bruno = true; E.save.cleared = 1; E.addGold(5000); E.goto('town'); }); await page.click('#bForgePanel'); const gain = /物理攻击 (\d+) → (\d+)/.exec(await page.locator('#fGain').innerText())!; expect(Number(gain[2])).toBeGreaterThan(Number(gain[1]));
  await page.click('#bForge'); await expect.poll(async () => (await page.locator('#fGain').innerText()).includes(`物理攻击 ${gain[2]} →`)).toBe(true); await shot(page, 'forge'); await page.click('#ovForge button[data-act="town"]'); await page.click('#ovTown button[data-act="equip"]'); await expect(page.locator('#eqStats')).toContainText(`物理攻击 ${gain[2]}`); await page.click('#ovEquip button[data-act="panelBack"]');
  await departTo(page, 0, false); await fastFights(page); await page.evaluate(() => window.__game.auto(true, { style: 'fast' })); await expect.poll(() => page.evaluate(() => window.__game.game.room), { timeout: 60_000 }).toBe(1); await page.evaluate(() => window.__game.auto(false)); await shot(page, 'mud');
  // 继续, and without ?dev: straight to 落星镇, the 刺客 still
  await openGame(page); await page.click('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); expect(await page.evaluate(() => [window.__game.save.cls, window.__game.state().yard])).toEqual(['assassin', null]);
  expect(errors).toEqual([]); await ctx.close();
});

test('d: not gone round in six turns he looks at the sky, his back to the 刺客, who can then have it', async ({ page }) => {
  const errors = collectErrors(page); await make(page); await page.click('#clsOk'); for (let n = 0; n < 3; n++) await page.click('#ovStory'); await expect.poll(async () => (await yard(page))?.phase).toBe('throw');
  await page.keyboard.down('KeyX'); await when(page, 'k.straw[0].stuck >= 3'); await page.keyboard.up('KeyX'); await page.keyboard.down('ArrowRight'); await when(page, 'k.straw[0].x - h.x < 34'); await page.keyboard.up('ArrowRight'); await page.keyboard.down('KeyX'); await when(page, `k.phase !== 'throw'`); await page.keyboard.up('KeyX'); await when(page, `k.phase === 'purse'`);
  for (let i = 0; i < 6; i++) { const t = (await yard(page))!.turns; await page.evaluate(() => { const E = window.__game, k = E.state().yard.knife.kai; E.hero.x = k.x + k.face * -44; E.hero.y = k.y + 24; }); await when(page, `k.turns > ${t}`); } await when(page, `k.phase === 'sky'`); await page.waitForTimeout(300); await shot(page, 'sky');
  await page.evaluate(() => { const E = window.__game, k = E.state().yard.knife.kai; E.hero.x = k.x - k.face * 30; E.hero.y = k.y; }); const k = (await yard(page))!.kai, key = k.face > 0 ? 'ArrowRight' : 'ArrowLeft'; await page.keyboard.down(key); await when(page, `k.phase === 'done'`); await page.keyboard.up(key); expect(errors).toEqual([]);
});

test('d: straight to the door without a throw; every door says what is still missing; without ?dev the card can be picked too', async ({ page }) => {
  const errors = collectErrors(page); await make(page); await page.click('#clsOk'); for (let n = 0; n < 3; n++) await page.click('#ovStory'); await expect.poll(async () => (await yard(page))?.phase).toBe('throw');
  await page.keyboard.down('ArrowRight'); await expect(page.locator('#ovTown')).toHaveClass(/show/, { timeout: 20_000 }); await page.keyboard.up('ArrowRight'); expect(await seen(page)).toEqual(['knife.start']);
  await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 5, finished: true }); G.level(30); G.goto('town'); }); await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.pick'); await expect(page.locator('#bTrain')).toBeVisible();
  await page.click('#bChange'); await expect(page.locator('#chCards .pcard')).toHaveCount(4) /* 影舞者, 毒牙, 猎人 (BACKLOG 287 to 289) */; await expect(page.locator('#chCards')).toContainText('不拜师，只用刺客自己的技能，没有被动。'); await page.click('#ovChange button[data-act="town"]');
  await page.click('#ovTown button[data-act="depart"]'); const d6 = page.locator('#dgList button[data-dg="5"]'); await expect(d6).toBeDisabled(); await expect(d6).toHaveAttribute('data-lock', '先去训练场拜师'); // chapter two is open (BACKLOG 296)
  await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 8 }); G.branch('hunter'); G.goto('town'); }); await page.click('#ovTown button[data-act="depart"]'); await expect(page.locator('#dgList button[data-dg="5"]')).toBeEnabled(); await expect(page.locator('#dgList button[data-dg="8"]')).toHaveAttribute('data-lock', '先救出玛格（审判庭地牢）'); await shot(page, 'later'); // the 镜湖 is open (BACKLOG 304)
  await openGame(page); await page.click('#ovTitle button[data-act="new"]'); await page.click('#rsCards [data-new]'); await page.click('#ovName button[data-act="nameOk"]'); const card = page.locator('#clsCards [data-cls="assassin"]'); await expect(card.locator('.lk')).toHaveCount(0);
  await card.click(); await expect(page.locator('#clsOk')).toHaveText('就选刺客'); expect(errors).toEqual([]);
});
