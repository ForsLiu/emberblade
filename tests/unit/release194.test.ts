// BACKLOG 194 (SPEC M7 8.): the download page's text, and who may write what in the workflows that publish the Windows build.
import { it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const flow = (f: string): string => fs.readFileSync(`.github/workflows/${f}`, 'utf8'), HASH = 'ab'.repeat(32);
const notes = (sum: string): string => execFileSync(process.execPath, ['desktop/notes.mjs', '1234567890'], { input: sum, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
/** One job of a workflow: from its name to the next one. */
const job = (text: string, name: string): string => text.split('\njobs:\n')[1].split(/^(?= {2}\w+:$)/m).find((j) => j.startsWith(`  ${name}:`))!;

it('the notes are 下载页 of docs/STORY.md word for word, with the checksum; a broken one stops it', () => {
  const said = fs.readFileSync('docs/STORY.md', 'utf8').split('### 下载页（')[1].split('\n### ')[0].split('\n').filter((l) => l.startsWith('> ')).map((l) => l.slice(2)), n = notes(`${HASH}  zhuixing-setup.exe\n`);
  expect(said.length).toBeGreaterThan(4); const has = fs.readFileSync('data/text.json', 'utf8').includes('"导入存档"'); // 195 brings the two buttons
  for (const l of said) expect(n).toContain(`${has ? l : l.replace(/想把网页版的角色带过来：.*“导入存档”。/, '')}\n`);
  expect(n.includes('导入存档')).toBe(has);
  expect(n).toContain(`SHA-256：\`${HASH}\``); expect(n).toContain('+1234567\n'); expect(n).not.toContain('月');
  expect(() => notes('nothing')).toThrow();
});
it('only the job that publishes may write, only on master, only after the build was played', () => {
  const d = flow('desktop.yml'), p = flow('pages.yml');
  expect(d.match(/: write/g)).toHaveLength(1); expect(job(d, 'release')).toContain('contents: write');
  expect(job(d, 'release')).toContain('needs: windows'); expect(job(d, 'release')).toContain("if: github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/master'");
  expect(p.match(/actions: write/g)).toHaveLength(1); expect(job(p, 'desktop')).toContain('actions: write');
  expect(job(p, 'deploy')).toMatch(/id: deployment\n +continue-on-error: true[^]*run: sleep 30\n +- id: again\n +if: steps\.deployment\.outcome == 'failure'/); // at once it would find nothing again
  for (const n of ['desktop', 'deploy']) expect(job(p, n), n).not.toContain('needs:');
});
