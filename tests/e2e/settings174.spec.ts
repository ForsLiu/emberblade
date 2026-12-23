import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 174 (SPEC M6 验收·设置和改键): the settings page from the title, 落星镇 and the pause menu. On a desktop real keys:
// 普攻, slot 1 and 向左 on new keys work and the old ones do nothing; two actions swap; the keys that cannot be used; every
// key name written on screen follows; kept over a reload and for the other character; 恢复默认. A touch screen has only 声音,
// and its sliders move under a finger. Rosters stored before this (静音 only) are what every test here starts from.

const HERO = { gold: 0, bag: [{ id: 0, lv: 0, fails: 0 }], worn: { weapon: 0 }, cleared: 5, best: '', mute: false, forgot: [], forgotLog: [], started: true, finished: true,
  name: '甲', cls: 'swordsman', branch: 'saint', lv: 50, exp: 0, flags: { rescued: { hock: true, bruno: true, harold: true }, cage_broken: true, sat_down: false, invitation: 'cut', seen: [] } };
async function load(page: Page): Promise<void> {
  await page.goto('./');
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, { ...s, name: '乙' }, null, null, null, null], at: [2, 1, 0, 0, 0, 0], last: 0, mute: true })); }, HERO);
  await openGame(page);
}
const row = (page: Page, act: string) => page.locator(`#stKeys [data-act2="${act}"]`);
const caps = (page: Page, act: string) => row(page, act).locator('kbd').allTextContents();
const words = (page: Page) => page.evaluate(() => window.__game.keyWords as { hint: string; slots: string[]; pick: Record<string, string> });
const mkey = (page: Page) => page.evaluate(() => window.__game.hero.mkey as string | null);
const idle = (page: Page) => expect.poll(() => page.evaluate(() => !window.__game.hero.mkey && !window.__game.inp.buf && window.__game.hero.state === 'idle')).toBe(true);
/** Every enemy gone, the room kept open, so nothing interrupts the keys being tried. */
const calm = (page: Page) => page.evaluate(() => { const G = window.__game; for (const e of G.ents) if (e.kind !== 'hero') { e.x = 900; e.cd = 999; e.hp = e.maxHp = 1e9; } G.hero.hp = G.hero.maxHp; });

test('d: keys — changed on the title, used in a fight, written everywhere, kept, given back', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await load(page);
  await page.click('#ovTitle button[data-act="settings"]');
  await expect(page.locator('#stTabs button:visible')).toHaveText(['声音', '按键', '手柄']);
  await expect(page.locator('#stMute')).toHaveAttribute('aria-pressed', 'true'); await page.click('#stMute'); await expect(page.locator('#stMute')).toHaveAttribute('aria-pressed', 'false');
  await page.click('#stTabKeys'); await expect(page.locator('#stKeys .kRow')).toHaveCount(26);
  expect(await caps(page, 'atk')).toEqual(['X', 'J']);

  // keys that cannot be used: the row says so and goes on waiting; Esc stops the waiting, and does not close the page
  await row(page, 'atk').click(); await expect(row(page, 'atk').locator('em')).toHaveText('按下新的键');
  await page.screenshot({ path: `${SHOTS}/d_settings174_wait.png` });
  for (const k of ['F5', 'F12', 'Tab', 'Meta', 'CapsLock']) { await page.keyboard.press(k); await expect(row(page, 'atk')).toContainText('这个键不能用。'); await expect(row(page, 'atk').locator('em')).toBeVisible(); }
  await page.keyboard.down('Escape'); await page.keyboard.down('Escape'); await page.keyboard.up('Escape'); /* held: the repeat does not close the page */ await expect(row(page, 'atk').locator('em')).toHaveCount(0); await expect(page.locator('#ovSettings')).toHaveClass(/show/);
  expect(await caps(page, 'atk')).toEqual(['X', 'J']);
  // a free key; keys that are other actions': 第 1 格 takes 普攻's old one, 向左 swaps with 第 2 格; Space and Enter are taken as keys, not as presses of a button
  const set = async (act: string, key: string): Promise<void> => { await row(page, act).click(); await page.keyboard.press(key); await expect(row(page, act).locator('em')).toHaveCount(0); };
  await set('atk', 'Digit1'); expect(await caps(page, 'atk')).toEqual(['1']);
  await set('slot0', 'KeyX'); expect(await caps(page, 'slot0')).toEqual(['X']);
  await set('left', 'KeyS'); await expect(row(page, 'left')).toContainText('和「技能栏第 2 格」换了'); expect([await caps(page, 'left'), await caps(page, 'slot1')]).toEqual([['S'], ['←']]);
  await page.screenshot({ path: `${SHOTS}/d_settings174_keys.png` });
  await set('roll', 'Space'); await expect(row(page, 'roll')).toContainText('和「跳」换了'); await set('roll', 'KeyC');
  await set('gear', 'Enter'); expect(await caps(page, 'gear')).toEqual(['Enter']); await set('gear', 'KeyO');
  await page.keyboard.press('Escape'); await expect(page.locator('#ovTitle')).toHaveClass(/show/);
  await page.click('#ovTitle button[data-act="help"]');
  await expect(page.locator('#ovHelp .kb')).toContainText('S→↑↓ 移动'); await expect(page.locator('#ovHelp .kb')).toContainText('O 装备'); await expect(page.locator('#helpSlots')).toHaveText('X←DFGHQWERTYCtrlAlt');
  await expect(page.locator('#ovHelp .kb')).toContainText('在「设置」里能换键，也能接手柄。'); await page.click('#ovHelp [data-act="back"]');

  // kept over a reload and for the other character
  await openGame(page);
  await page.click('#ovTitle button[data-act="new"]'); await page.click('#rsCards [data-slot="1"] b'); await expect(page.locator('#ovTown')).toHaveClass(/show/);
  expect(await page.evaluate(() => window.__game.settings.keys)).toEqual({ atk: 'Digit1', slot0: 'KeyX', left: 'KeyS', slot1: 'ArrowLeft', gear: 'KeyO' });
  await page.keyboard.press('KeyI'); await expect(page.locator('#ovEquip')).not.toHaveClass(/show/);
  await page.keyboard.press('KeyO'); await expect(page.locator('#ovEquip')).toHaveClass(/show/); await expect(page.locator('#eqClose')).toHaveText('再按 O 或 Esc 关上。'); await page.keyboard.press('KeyO');
  await page.keyboard.press('KeyK'); await expect(page.locator('#skBar [data-slot="0"] small')).toHaveText('X'); await expect(page.locator('#skFixed')).toContainText('空中再按 1 是空中斩。'); await page.keyboard.press('KeyK');

  // in a fight: the new keys do it, the old ones do nothing
  await departTo(page, 0); await calm(page);
  await expect.poll(async () => (await words(page)).hint).toBe('↑ S ↓ → 移动 · 1 攻击 · 空格 跳 · C 前滚翻 · Z 后跳 · 双击方向奔跑 · O 装备 · K 技能');
  expect((await words(page)).slots.slice(0, 3)).toEqual(['X', '←', 'D']);
  await page.screenshot({ path: `${SHOTS}/d_settings174_fight.png` });
  await idle(page); await page.keyboard.press('KeyJ'); await page.keyboard.press('KeyA'); await page.waitForTimeout(150); expect(await mkey(page)).toBeNull();
  await page.keyboard.press('Digit1'); await expect.poll(() => mkey(page)).toBe('atk1'); await idle(page);
  const first = await page.evaluate(() => window.__game.bar()[0] as string);
  await page.keyboard.press('KeyX'); await expect.poll(() => mkey(page)).toBe(first); await idle(page);
  const x = () => page.evaluate(() => window.__game.hero.x as number);
  await page.evaluate(() => { window.__game.hero.x = 200; }); await page.keyboard.down('KeyS'); await expect.poll(x).toBeLessThan(190); await page.keyboard.up('KeyS'); await idle(page);
  // the double tap runs on the new key too
  await page.keyboard.press('KeyS'); await page.keyboard.down('KeyS'); await expect.poll(() => page.evaluate(() => window.__game.inp.run)).toBe(true); await page.keyboard.up('KeyS'); await idle(page);
  // the skill card, and the 换剑 panel: 太刀 is on 向左's new key
  await page.evaluate((k) => { window.__game.game.card = { key: k, t: 0 }; }, first);
  await expect.poll(() => page.evaluate(() => window.__game.state().card?.[1] ?? '')).toBe('按 X 试试'); await page.evaluate(() => { window.__game.game.card = null; });
  await page.evaluate(() => { const G = window.__game; G.bar(['swap', ...Array(13).fill(null)]); G.hero.cds.swap = 0; G.swap('great'); G.D.skills.swap.panel.open = 30; });
  await page.keyboard.press('KeyX'); await expect.poll(async () => (await words(page)).pick).toEqual({ great: 'W', tachi: 'S', dual: '↓', light: 'D' });
  await page.screenshot({ path: `${SHOTS}/d_settings174_swap.png` });
  await page.keyboard.press('KeyS'); await expect.poll(() => page.evaluate(() => window.__game.state().weapon)).toBe('tachi');

  // the pause menu: a volume with the arrow keys and the mouse, M in the page, then 恢复默认 on each page
  await idle(page); await page.keyboard.press('KeyP'); await page.click('#ovPause button[data-act="settings"]');
  const audio = () => page.evaluate(() => window.__game.state().audio);
  await page.locator('[data-vol="music"]').focus(); await page.keyboard.press('ArrowRight'); expect((await audio()).vol.music).toBe(7);
  const b = (await page.locator('[data-vol="ambient"]').boundingBox())!; await page.mouse.click(b.x + 3, b.y + b.height / 2); expect((await audio()).vol.ambient).toBe(0);
  await page.keyboard.press('KeyM'); await expect(page.locator('#stMute')).toHaveAttribute('aria-pressed', 'true'); expect((await audio()).gain).toBe(0);
  await page.screenshot({ path: `${SHOTS}/d_settings174_sound.png` });
  expect(await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('ember-trial-roster')!); return [r.settings.vol, r.mute]; })).toEqual([{ master: 8, music: 7, sfx: 8, ambient: 0 }, true]);
  await page.click('#stReset'); expect((await audio()).vol).toEqual({ master: 8, music: 6, sfx: 8, ambient: 7 }); expect((await audio()).muted).toBe(false);
  await page.click('#stTabKeys'); await page.click('#stReset'); expect(await caps(page, 'atk')).toEqual(['X', 'J']); expect(await page.evaluate(() => window.__game.settings)).toEqual({ vol: {}, keys: {} });
  await page.keyboard.press('KeyP'); await expect(page.locator('#ovPause')).toHaveClass(/show/); await page.keyboard.press('KeyP');
  await page.keyboard.press('KeyX'); await expect.poll(() => mkey(page)).toBe('atk1');
  expect(errors).toEqual([]); await ctx.close();
});

for (const [tag, vp] of [['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: touch — only 声音, the sliders follow a finger, kept over a reload; from 落星镇 and the pause menu`, async ({ browser }) => {
    const { ctx, page } = await newMobilePage(browser, vp), errors = collectErrors(page, `${tag} `); await load(page);
    await press(page, '#ovTitle button[data-act="cont"]', true); await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await page.screenshot({ path: `${SHOTS}/${tag}_settings174_town.png` });
    await press(page, '#ovTown button[data-act="settings"]', true);
    await expect(page.locator('#stTabs button:visible')).toHaveText(['声音']); await expect(page.locator('#stKeys')).toBeHidden();
    const panel = (await page.locator('#ovSettings .panel').boundingBox())!; expect(panel.y >= 0 && panel.y + panel.height <= vp.height).toBe(true);
    const cdp = await ctx.newCDPSession(page), s = page.locator('[data-vol="sfx"]'), b = (await s.boundingBox())!, y = b.y + b.height / 2, at = (v: number): number => b.x + 9 + (b.width - 18) * v / 10;
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] });
    await touch('touchStart', at(8)); for (const v of [7, 6, 5, 4, 3]) await touch('touchMove', at(v)); await touch('touchEnd');
    await expect(s).toHaveValue('3'); expect(await page.evaluate(() => window.__game.state().audio.vol.sfx)).toBe(3);
    await page.screenshot({ path: `${SHOTS}/${tag}_settings174_sound.png` });
    await press(page, '#ovSettings [data-act="back"]', true); await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await openGame(page); expect(await page.evaluate(() => window.__game.state().audio.vol)).toEqual({ master: 8, music: 6, sfx: 3, ambient: 7 });
    await press(page, '#ovTitle button[data-act="cont"]', true); await departTo(page, 0, true);
    await page.evaluate(() => { window.__game.game.mode === 'play' && document.querySelector<HTMLElement>('[data-act="pause"]')!.click(); });
    await press(page, '#ovPause button[data-act="settings"]', true); await expect(s).toHaveValue('3'); await press(page, '#ovSettings [data-act="back"]', true); await expect(page.locator('#ovPause')).toHaveClass(/show/);
    expect(errors).toEqual([]); await ctx.close();
  });
}
