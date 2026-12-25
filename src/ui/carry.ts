// The two small buttons under 选择角色 (BACKLOG 195, docs/STORY.md M7 用的文案·存档): 导出存档 saves every character as one
// file, 导入存档 adds a file's characters to the empty slots. What came of it is written on the panel.
import { exportText, importText } from '../logic/carry';
import { firstEmpty, roster } from '../logic/roster';
import { fill, lampCount, TXT } from '../logic/text';
import { $, download } from './dom';
import { keepStorage, rereadRoster, stored, storeRoster } from './persist';
import { ui } from './uiState';

/** The panel's line: `text`, or that there is no slot left. */
export function carryNote(text = ''): void { $('rsFull').textContent = text || (firstEmpty() < 0 ? TXT.roster.full : ''); }

/** Names the buttons; with nobody to take along there is nothing to export. */
export function syncCarry(): void {
  const out = $<HTMLButtonElement>('rsOut'); out.textContent = TXT.roster.out; out.disabled = !roster.data.slots.some((s) => s?.started) && !roster.data.stash.length;
  $('rsIn').textContent = TXT.roster.in;
}

/** Reads the file picked and says what came of it; `redraw` shows the cards anew. */
async function take(file: File, redraw: () => void): Promise<void> {
  const text = await file.text().catch(() => ''); // gone or too big: as good as not a save
  if (ui.curOv !== 'ovRoster') return; // left meanwhile
  rereadRoster(); const T = TXT.roster, r = importText(text, storeRoster);
  if (r.is === 'ok') keepStorage();
  redraw();
  carryNote(r.is === 'ok' ? fill(T.took, { 人数: lampCount(r.n) }) : r.is === 'full' ? T.noRoom : r.is === 'bad' ? T.notSave : r.is !== 'newer' && stored.note === 'other' ? TXT.saveOther.join('') : TXT.saveNote[r.is === 'newer' || stored.note === 'newer' ? 'newer' : 'blocked']);
}

/** `data-act` of the two buttons; false for others. */
export function carryAct(a: string): boolean {
  if (a === 'saveOut') { rereadRoster(); download('zhuixing-save.json', exportText()); carryNote(TXT.roster.gave); return true; }
  if (a === 'saveIn') { $('rsFile').click(); return true; }
  return false;
}

export function installCarry(redraw: () => void): void {
  const pick = $<HTMLInputElement>('rsFile');
  pick.addEventListener('change', () => { const f = pick.files?.[0]; if (f) void take(f, redraw).finally(() => { pick.value = ''; }); }); // (emptied: the same file can be picked again)
}
