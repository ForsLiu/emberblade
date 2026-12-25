// BACKLOG 193: what the page shows with ?desktop (the Windows build's window) and without. The build itself: desktop/smoke.mjs.
// BACKLOG 234: the title is the name, the subtitle and buttons, with a save too; the help on a computer has no touch column.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, openGame, SHOTS, VIEWPORTS } from './helpers';

const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));

test('?desktop: 退出游戏; both: only the name, the subtitle and buttons on the title, keys only in the help', async ({ page }) => {
  const errors = collectErrors(page); await page.setViewportSize(VIEWPORTS.desktop);
  await page.goto('./'); await page.evaluate((s) => localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })), FIXTURE);
  for (const desk of [true, false]) {
    await openGame(page, desk ? '?desktop' : ''); const title = page.locator('#ovTitle'), quit = title.locator('[data-act="quitGame"]');
    const words = (await title.innerText()).split('\n').map((x) => x.trim()).filter(Boolean);
    expect(words).toEqual(['坠星', '长夜将至', '继续', '选择角色', '设置', '操作说明', ...(desk ? ['退出游戏'] : [])]);
    await expect(quit).toBeVisible({ visible: desk }); await page.screenshot({ path: `${SHOTS}/${desk ? '193-title' : '234-title'}.png` });
    await page.click('#ovTitle [data-act="help"]'); await expect(page.locator('#ovHelp')).toHaveClass(/show/);
    await expect(page.locator('#ovHelp').getByRole('heading', { level: 3 })).toHaveText(['键盘', '技巧']);
    await page.screenshot({ path: `${SHOTS}/234-help.png` });
  }
  expect(errors).toEqual([]);
});
