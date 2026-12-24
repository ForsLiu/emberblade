// BACKLOG 193 (SPEC M7 8.): what must stay as it is about the Windows build. Playing it is desktop/smoke.mjs, on Windows, in desktop.yml.
import { it, expect } from 'vitest';
import fs from 'node:fs';
import text from '../../data/text.json';
import pkg from '../../desktop/package.json';

const read = (f: string): string => fs.readFileSync(f, 'utf8'), main = read('desktop/main.js');

it('where the saves are never changes: the name, the address of the page, the id', () => {
  expect(main).toContain("const SCHEME = 'zhuixing', ORIGIN = `${SCHEME}://game`, NAME = '坠星', APP_ID = 'io.github.forsliu.emberblade';");
  expect(main).toContain("app.setPath('userData', path.join(app.getPath('appData'), NAME));");
  expect([pkg.build.appId, pkg.productName, pkg.build.productName, pkg.name]).toEqual(['io.github.forsliu.emberblade', text.title, text.title, 'zhuixing']);
  expect(pkg.build.nsis).toMatchObject({ artifactName: 'zhuixing-setup.exe', oneClick: true, perMachine: false, shortcutName: text.title, deleteAppDataOnUninstall: false });
});
it('Electron is only in desktop/, the versions pinned', () => {
  for (const f of ['package.json', 'package-lock.json']) expect(read(f), f).not.toMatch(/"(?:node_modules\/)?electron(?:-builder)?"/);
  for (const [n, v] of Object.entries(pkg.devDependencies)) expect(v, n).toMatch(/^\d+\.\d+\.\d+$/);
});
it('the page has no Node, and the window no menu', () => {
  expect(main).toContain('nodeIntegration: false, contextIsolation: true, sandbox: true'); expect(main).toContain('Menu.setApplicationMenu(null)');
});
