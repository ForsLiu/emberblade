// BACKLOG 193: what the page shows with ?desktop (the Windows build's window) and without. The build itself: desktop/smoke.mjs.
import { test, expect } from '@playwright/test';
import { collectErrors, openGame, SHOTS, VIEWPORTS } from './helpers';

const WEB = '整个游戏都在浏览器里运行，不连接任何服务器。', DESK = '整个游戏都在这台电脑上运行，不连接任何服务器。', FULL = '全屏时按到 Ctrl+W 也不会关掉页面。';

test('?desktop: 退出游戏, its own line, no Ctrl+W line in the help; the website as before', async ({ page }) => {
  const errors = collectErrors(page); await page.setViewportSize(VIEWPORTS.desktop);
  for (const desk of [true, false]) {
    await openGame(page, desk ? '?desktop' : ''); const title = page.locator('#ovTitle'), quit = title.locator('[data-act="quitGame"]');
    await expect(title.getByText(DESK)).toBeVisible({ visible: desk }); await expect(title.getByText(WEB)).toBeVisible({ visible: !desk });
    await expect(quit).toBeVisible({ visible: desk }); if (desk) { await expect(quit).toHaveText('退出游戏'); await page.screenshot({ path: `${SHOTS}/193-title.png` }); }
    await page.click('#ovTitle [data-act="help"]'); await expect(page.locator('#ovHelp')).toHaveClass(/show/);
    await expect(page.getByText(FULL)).toBeVisible({ visible: !desk });
  }
  expect(errors).toEqual([]);
});
