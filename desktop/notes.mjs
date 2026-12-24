// The text of the download page: docs/STORY.md “下载页” word for word, then which build it is. node notes.mjs <commit> < zhuixing-setup.exe.sha256
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

export function notes(sum, commit) {
  const part = root('docs/STORY.md').split('### 下载页（')[1].split('\n### ')[0];
  let text = part.split('\n').filter((l) => l.startsWith('>')).map((l) => l.replace(/^> ?/, '')).join('\n');
  // the two buttons come with BACKLOG 195; until the game has them the page does not send anyone looking for them
  if (!root('data/text.json').includes('"导入存档"')) text = text.replace(/想把网页版的角色带过来：.*?“导入存档”。/, '');
  const hash = sum.trim().split(/\s+/)[0];
  if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error(`not a SHA-256: ${sum}`);
  return `${text}\n\nSHA-256：\`${hash}\`\n\n${JSON.parse(root('package.json')).version}+${commit.slice(0, 7)}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(notes(readFileSync(0, 'utf8'), process.argv[2]));
