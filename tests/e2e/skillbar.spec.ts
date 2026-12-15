import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 83: the 14-slot skill bar on a desktop, with real key presses in the 修炼场. Shift+H shows the hit boxes and H
// casts what sits in the H slot; a skill moved off its old slot no longer casts from there; Ctrl and Alt are skill keys,
// and in a fight scene the browser's own Ctrl+S is stopped. The new bar is screenshotted (cooldown numbers in the corner).

/** No move going and no press still buffered (Ctrl+S presses two slots: 弧光斩 and then 坠星斩 may follow). */
const idle = (page: Page) => expect.poll(() => page.evaluate(() => !window.__game.hero.mkey && !window.__game.inp.buf)).toBe(true);
const move = (page: Page) => page.evaluate(() => window.__game.hero.mkey as string | null);

test('d: skill bar — H casts the H slot, Shift+H the boxes, Ctrl casts its slot and Ctrl+S is stopped', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&branch=blood');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => { window.__game.dojo.set({ hero: { infMp: true, learnAll: true } }); });
  // 整理: the four common skills and 格挡 (BACKLOG 112), then the branch's (夺血 since BACKLOG 88)
  expect(await page.evaluate(() => window.__game.bar())).toEqual(['rise', 'meteor', 'spin', 'arc', 'guard', 'cleave', 'drain', 'frenzy', 'bloodRush', 'bloodLink', 'guillotine', 'bloodStar', ...Array(2).fill(null)]); // 血星 (BACKLOG 113); 格挡 (BACKLOG 112); 暴走 (BACKLOG 90); 饮血突进, 鲜血链接, 断头台 (BACKLOG 94) by 学会全部技能

  // Shift+H: the hit boxes, no skill
  await page.keyboard.down('Shift'); await page.keyboard.press('KeyH'); await page.keyboard.up('Shift');
  expect(await page.evaluate(() => window.__game.game.showBoxes)).toBe(true);
  expect(await move(page)).toBeNull();
  await page.keyboard.down('Shift'); await page.keyboard.press('KeyH'); await page.keyboard.up('Shift');
  expect(await page.evaluate(() => window.__game.game.showBoxes)).toBe(false);

  // 裂骨斩 moved from G to H: H casts it, G does nothing; Ctrl holds 弧光斩
  await page.evaluate(() => { window.__game.bar(['rise', 'meteor', 'spin', null, null, 'cleave', ...Array(6).fill(null), 'arc', null]); });
  await page.keyboard.press('KeyH');
  await expect.poll(() => move(page)).toBe('cleave');
  await idle(page);
  await page.evaluate(() => { window.__game.dojo.set({ hero: { noCd: true } }); });
  await page.keyboard.press('KeyG'); await page.waitForTimeout(150);
  expect(await move(page)).toBeNull();
  await page.keyboard.press('KeyF'); await page.waitForTimeout(150); // 弧光斩 is no longer on F
  expect(await move(page)).toBeNull();

  // Ctrl casts its slot; the browser's Ctrl+S (save page) is stopped in a fight scene
  await page.evaluate(() => {
    const w = window as unknown as { keyLog: [string, boolean][] }; w.keyLog = [];
    addEventListener('keydown', (e) => { w.keyLog.push([e.code, e.defaultPrevented]); });
  });
  await page.keyboard.press('ControlRight'); // either Ctrl: 弧光斩
  await expect.poll(() => move(page)).toBe('arc');
  await idle(page);
  await page.keyboard.down('Control'); await page.keyboard.press('KeyS'); await page.keyboard.up('Control');
  const log = await page.evaluate(() => (window as unknown as { keyLog: [string, boolean][] }).keyLog);
  expect(log).toContainEqual(['ControlLeft', true]);
  expect(log).toContainEqual(['KeyS', true]);
  await idle(page);
  await page.keyboard.press('AltLeft'); await page.waitForTimeout(150); // the Alt slot is empty
  expect(await move(page)).toBeNull();

  // the new bar: a few skills cooling down, the numbers small in the corner
  await page.evaluate(() => { window.__game.dojo.set({ hero: { noCd: false } }); window.__game.bar(['rise', 'meteor', 'spin', 'arc', 'cleave', 'bloodRush', ...Array(6).fill(null), 'arc', null].map((k, i) => (i === 12 ? null : k))); });
  for (const k of ['KeyD', 'KeyG', 'KeyA']) { await page.keyboard.press(k); await idle(page); }
  await page.screenshot({ path: `${SHOTS}/d_skillbar83.png` });
  const keys = await page.evaluate(() => window.__game.hudKeys);
  expect(keys.rise.cd).not.toBe(''); expect(keys.cleave.hp).not.toBe('');
  expect(errors).toEqual([]);
  await ctx.close();
});
