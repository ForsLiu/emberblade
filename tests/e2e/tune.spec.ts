import { test, expect, type Page } from '@playwright/test';
import { collectErrors, enterDungeon, openGame, newMobilePage, SHOTS, VIEWPORTS } from './helpers';

// Port of prototype/tests/test_tune.py

function setSlider(page: Page, sel: string, label: string, val: number): Promise<string | null> {
  return page.evaluate(([sel, label, val]) => {
    const rows = [...document.querySelectorAll(sel + ' .tr')];
    const r = rows.find((x) => x.querySelector('span')?.textContent === label);
    if (!r) return null;
    const i = r.querySelector('input') as HTMLInputElement;
    i.value = String(val); i.dispatchEvent(new Event('input', { bubbles: true }));
    return r.querySelector('output')!.textContent;
  }, [sel, label, val] as const);
}

function sliderOutput(page: Page, label: string): Promise<string | null | undefined> {
  return page.evaluate((label) => [...document.querySelectorAll('#tHero .tr')]
    .find((x) => x.querySelector('span')?.textContent === label)?.querySelector('output')?.textContent, label);
}

/** Puts the hero right next to the nearest live monster, facing it. */
function near(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const E = window.__game, h = E.hero;
    const alive = E.ents.filter((e: { dead: boolean }) => !e.dead);
    if (!alive.length) return false;
    let t = alive[0];
    for (const e of alive) if (Math.abs(e.x - h.x) < Math.abs(t.x - h.x)) t = e;
    const d = t.x >= h.x ? 1 : -1; h.x = t.x - 26 * d; h.y = t.y; h.face = d; return true;
  });
}

const ember = <T>(page: Page, fn: () => T) => page.evaluate(fn);

test('desktop: tuning panel, debug tools, save / reset, editor rebuild', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await ctx.newPage();
  const errors = collectErrors(page);
  await openGame(page, '?dev');
  await enterDungeon(page);
  // 旋刃 (D) is used below: as if 黑泥洼 and 旧矿坑 were cleared (BACKLOG 24, skills unlock by first clears)
  await page.evaluate(() => { window.__game.save.cleared = 2; window.__game.save.lv = 9; window.__game.bar('tidy'); }); // 整理 puts 旋刃 on D (BACKLOG 83)
  await expect.poll(() => ember(page, () => window.__game.game.mode)).toBe('play');
  await page.waitForTimeout(1200);

  const stageW = () => page.evaluate(() => document.getElementById('stage')!.getBoundingClientRect().width);
  const w0 = await stageW();
  await page.keyboard.press('Shift+KeyT'); // T is a skill key since BACKLOG 83
  await expect(page.locator('#tune')).toBeVisible();
  const st = await page.evaluate(() => ({
    hidden: (document.getElementById('tune') as HTMLElement).hidden,
    w: document.getElementById('stage')!.getBoundingClientRect().width,
    tools: document.getElementById('tools')!.getBoundingClientRect().right,
    hero: document.querySelectorAll('#tHero .tr').length,
    mv: document.querySelectorAll('#tMoveRows .tr').length,
    mon: document.querySelectorAll('#tMonRows .tr').length,
    on: document.getElementById('bTune')!.classList.contains('on'),
  }));
  expect(!st.hidden && st.on, 'T opens panel and highlights tool button').toBe(true);
  expect([w0, st.w], 'stage shrinks from 1280 to 920 so panel does not cover it').toEqual([1280, 920]);
  expect(st.tools, 'tool buttons move left of the panel').toBeLessThanOrEqual(920);
  expect(st.hero >= 4 && st.mv >= 8 && st.mon >= 3, 'hero / move / monster rows built (HP, MP, attack, crit left hero.json in BACKLOG 63)').toBe(true);

  // slider -> data, live
  // (max HP and attack come from the level and gear since BACKLOG 63: data/growth.json, not hero sliders)
  expect(await setSlider(page, '#tHero', '跳跃力', 400), 'hero jump slider output').toBe('400');
  expect(await ember(page, () => window.__game.D.hero.jump), 'hero jump slider writes data live').toBe(400);

  // real mouse drag on a slider, then keyboard goes back to the game
  const box = await page.evaluate(() => {
    const r = [...document.querySelectorAll('#tHero .tr')].find((x) => x.querySelector('span')!.textContent === '走速')!;
    const b = r.querySelector('input')!.getBoundingClientRect(); return [b.x, b.y, b.width, b.height];
  });
  await page.mouse.move(box[0] + box[2] * 0.5, box[1] + box[3] / 2); await page.mouse.down();
  await page.mouse.move(box[0] + box[2] * 0.8, box[1] + box[3] / 2, { steps: 5 }); await page.mouse.up();
  expect(await ember(page, () => window.__game.D.hero.walk), 'mouse drag changes walk speed').toBeGreaterThan(120);
  expect(await page.evaluate(() => document.activeElement!.tagName), 'drag returns focus').toBe('BODY');
  let x0 = await ember(page, () => window.__game.hero.x);
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(300); await page.keyboard.up('ArrowLeft');
  expect(await ember(page, () => window.__game.hero.x), 'arrow keys move hero after slider drag').toBeLessThan(x0 - 5);

  // keyboard on a focused slider: adjusts slider, Esc gives keys back
  await page.evaluate(() => ([...document.querySelectorAll('#tHero .tr')]
    .find((x) => x.querySelector('span')!.textContent === '跳跃力')!.querySelector('input') as HTMLInputElement).focus());
  x0 = await ember(page, () => window.__game.hero.x);
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(100);
  expect(await ember(page, () => window.__game.D.hero.jump), 'arrow on focused slider adjusts value').toBe(405);
  expect(Math.abs((await ember(page, () => window.__game.hero.x)) - x0), 'hero stays').toBeLessThan(1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(50);
  expect(await page.evaluate(() => document.activeElement!.tagName), 'Esc on slider only blurs').toBe('BODY');
  expect(await page.evaluate(() => document.querySelectorAll('.ov.show').length), 'Esc on slider does not pause').toBe(0);

  // move selector
  const subs = () => page.evaluate(() => [...document.querySelectorAll('#tMoveRows .ts')].map((x) => x.textContent));
  await page.selectOption('#tMove', 'spin');
  expect(await subs(), 'D rows show multi-hit section').toContain('多段判定');
  await setSlider(page, '#tMoveRows', '多段间隔', 0.2);
  expect(await ember(page, () => window.__game.D.skills.spin.multi.every), 'multi interval slider writes data').toBeCloseTo(0.2, 9);
  await page.selectOption('#tMove', 'meteor');
  expect(await subs(), 'S rows show slam').toContain('落地冲击');
  expect(await subs(), 'S rows show nested wave').toContain('弧光 / 冲击波');
  expect(await page.evaluate(() => document.querySelector('#tMoveRows .tc input') !== null), 'armor checkbox present for 坠星斩').toBe(true);

  // monster selector, live atk
  await page.selectOption('#tMon', 'slime');
  await setSlider(page, '#tMonRows', '攻击', 10);
  const sl = await ember(page, () => {
    const s = window.__game.ents.filter((e: { kind: string }) => e.kind === 'slime');
    return [s.length, s.every((e: { atk: number }) => e.atk === 10)] as const;
  });
  expect(sl[0] > 0 && sl[1], `monster atk applies to live slimes ${sl}`).toBe(true);
  await setSlider(page, '#tMonRows', '移动速度', 100);
  expect(await ember(page, () => window.__game.D.monsters.slime.speed), 'monster speed slider').toBe(100);

  // hitboxes, slow-mo, freeze, step
  await page.keyboard.press('Shift+KeyH'); await page.waitForTimeout(50);
  expect(await ember(page, () => window.__game.game.showBoxes), 'H toggles boxes').toBe(true);
  await expect(page.locator('#tBoxes'), 'H syncs checkbox').toBeChecked();
  await page.click('label:has(#tFree)'); await page.click('label:has(#tFollow)'); await page.click('label:has(#tSlow)');
  expect(await ember(page, () => window.__game.game.slowmo && window.__game.game.freeSkills && window.__game.game.followMove),
    'slow / free / follow checkboxes set flags').toBe(true);
  expect(await page.evaluate(() => document.activeElement!.tagName), 'checkbox click gives keys back').toBe('BODY');
  await near(page); await page.keyboard.press('x'); await page.waitForTimeout(420);
  expect(await ember(page, () => window.__game.dbg.boxes.length), 'attack recorded debug boxes').toBeGreaterThan(0);
  expect(await page.inputValue('#tMove'), 'follow switches selector to atk1').toBe('atk1');
  await page.waitForTimeout(700);
  await near(page); await page.keyboard.press('d'); await page.waitForTimeout(900);
  await page.click('label:has(#tFreeze)'); await page.waitForTimeout(100);
  const clocks = () => ember(page, () => [window.__game.game.atime, window.__game.hero.mt] as number[]);
  const t0 = await clocks(); await page.waitForTimeout(300);
  const t1 = await clocks();
  expect(t1, 'freeze stops time').toEqual(t0);
  expect(await page.inputValue('#tMove'), 'follow switches selector to 旋刃').toBe('spin');
  await page.screenshot({ path: `${SHOTS}/t_frozen.png` });
  await page.click('#tStep'); await page.waitForTimeout(120);
  const t2 = await clocks();
  expect(t2[1] - t1[1], 'one step at slow-mo = 1/240 s').toBeCloseTo(0.25 / 60, 6);
  expect(t2[0] - t1[0], 'animation clock steps with the move clock').toBeCloseTo(t2[1] - t1[1], 6);
  const m0 = await ember(page, () => window.__game.hero.mt);
  await page.keyboard.press('n'); await page.waitForTimeout(100);
  const m1 = await ember(page, () => window.__game.hero.mt);
  expect(await ember(page, () => window.__game.game.frozen), 'N keeps the game frozen').toBe(true);
  expect(m1 - m0, 'N key steps one frame').toBeCloseTo(0.25 / 60, 6);
  await page.click('label:has(#tFreeze)'); await page.click('label:has(#tSlow)'); await page.waitForTimeout(100);

  // god mode
  await page.click('label:has(#tGod)');
  await page.evaluate(() => {
    const E = window.__game;
    E.hitTarget({ team: 1, atk: 999999, hit: 999999 }, E.hero, { mult: 1, knock: 10, stun: 0.1 }, E.hero.x - 10);
  });
  // full again on the first step after the hit-stop (0.08 s: 7 steps, about 0.12 s, more on a busy machine)
  expect(await ember(page, () => window.__game.hero.dead), 'god mode survives a lethal hit').toBeFalsy();
  await expect.poll(() => ember(page, () => !window.__game.hero.dead && window.__game.hero.hp === window.__game.hero.maxHp),
    { message: 'god mode survives a lethal hit' }).toBe(true);
  await page.click('label:has(#tGod)');
  await page.evaluate(() => { window.__game.hero.mp = 0; window.__game.hero.cds.rise = 5; });
  await page.waitForTimeout(80);
  expect(await ember(page, () => window.__game.hero.mp === window.__game.hero.maxMp && window.__game.hero.cds.rise === 0),
    'free skills refill MP and cooldowns').toBe(true);

  // save / copy / reset
  await page.click('#tSave');
  const saved = await page.evaluate(() => localStorage.getItem('ember-trial-data'));
  expect(saved && JSON.parse(saved).hero.jump, 'save writes tuned data').toBe(405);
  await page.click('#tCopy');
  await expect(page.locator('#tMsg'), 'copy reports a message').toContainText('复制');
  await page.click('#tReset');
  expect(await ember(page, () => window.__game.D.hero.jump), 'reset restores defaults').toBe(330);
  expect(await page.evaluate(() => localStorage.getItem('ember-trial-data')), 'reset clears save').toBeNull();
  expect(await sliderOutput(page, '跳跃力'), 'reset rebuilds sliders').toBe('330');

  // pause overlay with panel open stays clear of the panel
  await page.keyboard.press('p');
  await expect(page.locator('#ovPause')).toHaveClass(/show/);
  expect(await page.evaluate(() => document.getElementById('ovPause')!.getBoundingClientRect().right),
    'pause overlay stops at the panel edge').toBeLessThanOrEqual(920);
  await page.screenshot({ path: `${SHOTS}/t_paused.png` });
  // editor replaces data -> panel rebuilt
  await page.click('#ovPause >> text=修改数据');
  const d = JSON.parse(await page.inputValue('#edText')); d.hero.run = 321;
  await page.fill('#edText', JSON.stringify(d));
  await page.click('text=应用并重新开始');
  await expect.poll(() => sliderOutput(page, '跑速'), { message: 'editor apply rebuilds panel' }).toBe('321');

  // close via the x button
  await page.click('#tune .xb');
  await expect(page.locator('#tune')).toBeHidden();
  expect(await stageW(), 'x closes panel and restores stage').toBe(1280);
  await page.evaluate(() => localStorage.clear());

  expect(errors).toEqual([]);
  await ctx.close();
});

for (const [tag, vp] of [['land', VIEWPORTS.landscape], ['port', VIEWPORTS.portrait]] as const) {
  test(`${tag}: tuning panel on touch`, async ({ browser }) => {
    const { ctx, page } = await newMobilePage(browser, vp);
    const errors = collectErrors(page, `${tag} `);
    await openGame(page, '?dev');
    await enterDungeon(page, 0, true);
    await expect.poll(() => ember(page, () => window.__game.game.mode)).toBe('play');
    await page.waitForTimeout(600);
    const sw = await page.evaluate(() => document.getElementById('stage')!.getBoundingClientRect().width);
    // portrait folds the system buttons into 菜单
    if (vp.height > vp.width) await page.tap('#bMenu');
    await page.tap('#bTune');
    await expect(page.locator('#tune')).toBeVisible();
    await page.waitForTimeout(100);
    const r = await page.evaluate(() => {
      const t = document.getElementById('tune')!.getBoundingClientRect();
      const s = document.getElementById('stage')!.getBoundingClientRect();
      return {
        hidden: (document.getElementById('tune') as HTMLElement).hidden, x: t.x, y: t.y, w: t.width,
        pad: getComputedStyle(document.getElementById('pad')!).display, stage: s.width, stageB: s.bottom,
        tools: document.getElementById('tools')!.getBoundingClientRect().right,
      };
    });
    expect(!r.hidden && r.pad === 'none' && r.stage === sw, `${tag}: panel opens over stage, pad hidden`).toBe(true);
    if (vp.height > vp.width) {
      expect(r.y - r.stageB, `${tag}: portrait panel sits under the stage`).toBeGreaterThanOrEqual(0);
      expect(r.y - r.stageB, `${tag}: portrait panel sits right under the stage`).toBeLessThanOrEqual(20);
      expect(r.w, `${tag}: portrait panel is full width`).toBe(vp.width);
    } else {
      expect(r.w, `${tag}: landscape drawer width 340`).toBe(340);
      expect(r.tools, `${tag}: tool buttons sit left of the drawer`).toBeLessThanOrEqual(r.x);
    }
    await page.tap('label:has(#tBoxes)'); await page.waitForTimeout(80);
    expect(await ember(page, () => window.__game.game.showBoxes), `${tag}: tap checkbox turns on boxes`).toBe(true);
    await page.screenshot({ path: `${SHOTS}/t_${tag}.png` });
    await page.tap('#tune .xb'); await page.waitForTimeout(150);
    expect(await page.evaluate(() => getComputedStyle(document.getElementById('pad')!).display),
      `${tag}: closing panel brings pad back`).not.toBe('none');
    await page.tap('.b[data-a="atk"]'); await page.waitForTimeout(250);

    expect(errors).toEqual([]);
    await ctx.close();
  });
}
