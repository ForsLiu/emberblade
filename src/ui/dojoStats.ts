// 修炼场 panel, 伤害统计 block (BACKLOG 42): the numbers, 计时打桩 (one button per data/dojo.json timer), a table per move
// (命中次数 / 伤害 / 占比), 清零 and 导出 (copies the JSON to the clipboard and downloads it). Words from data/text.json `dojo`.
import { W } from '../logic/state';
import { TXT } from '../logic/text';
import { dojoExport } from '../logic/dojo';
import { isSkillKey } from '../logic/branch';
import { moveName } from '../logic/stats';
import { armTimer, clearDojoStats, dojoStats, TERM_KEYS, type DojoWay } from '../logic/dojoStats';
import { $ } from './dom';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e;
}
const NUMS = ['total', 'dps', 'maxCombo', 'maxHit', 'interrupts'] as const;
/** The four ways in the order the panel lists them (BACKLOG 72). */
const WAYS: DojoWay[] = ['direct', 'dot', 'pct', 'other'];
/** A term's average as the panel shows it: attack to 0.1, the factors to 3 places. */
const fmtTerm = (k: (typeof TERM_KEYS)[number], v: number): string => (k === 'atk' ? v.toFixed(1) : v.toFixed(3));
/** A move key as the table shows it: the skill's name, the key itself for the basic moves. */
const label = (k: string): string => (k.endsWith('.unleash') || isSkillKey(k) ? moveName(k) : k); // a 解放's own row by its name (BACKLOG 121)

/** Copies the export JSON to the clipboard (when the browser allows it) and downloads it as a file. Returns the JSON. */
export function exportStats(): string {
  const json = JSON.stringify(dojoExport(), null, 2);
  navigator.clipboard?.writeText(json).catch(() => { /* no clipboard permission: the download still happens */ });
  const a = el('a', { href: URL.createObjectURL(new Blob([json], { type: 'application/json' })), download: 'dojo-stats.json' });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return json;
}

/** The block's elements (appended to the panel body). */
export function statsBlock(): HTMLElement[] {
  const T = TXT.dojo;
  return [
    el('h4', { textContent: T.stats }),
    el('dl', { id: 'dkNums' }, ...NUMS.flatMap((k) => [el('dt', { textContent: T[k] }), el('dd', { id: 'dkN_' + k, textContent: '0' })])),
    el('div', { className: 'dr' }, el('span', { textContent: T.timer }),
      ...W.D.dojo.timers.map((sec) => { const b = el('button', { className: 'sm', textContent: T.timers[String(sec)] ?? String(sec), onclick: () => { armTimer(sec); refreshStats(); } }); b.dataset.timer = String(sec); return b; }),
      el('span', { id: 'dkLeft' })),
    // BACKLOG 72: the four ways (total and share), then each direct-hit term's average and the crits
    el('table', { id: 'dkWays' }, el('thead', {}, el('tr', {}, ...['', T.dmg, T.share].map((t) => el('th', { textContent: t })))),
      el('tbody', {}, ...WAYS.map((w) => { const tr = el('tr', {}, el('td', { textContent: T.ways[w] }), el('td', { id: 'dkW_' + w }), el('td', { id: 'dkWs_' + w })); tr.dataset.way = w; return tr; }))),
    el('div', { className: 'dsub', textContent: T.avg }),
    el('dl', { id: 'dkTerms' }, ...TERM_KEYS.flatMap((k) => [el('dt', { textContent: T.terms[k] }), el('dd', { id: 'dkT_' + k, textContent: '0' })]),
      el('dt', { textContent: T.crits }), el('dd', { id: 'dkT_crits', textContent: '0' })),
    el('table', { id: 'dkMoves' }, el('thead', {}, el('tr', {}, ...[T.move, T.hits, T.dmg, T.share].map((t) => el('th', { textContent: t })))), el('tbody')),
    el('div', { className: 'dr' },
      el('button', { id: 'dkZero', className: 'sm', textContent: T.zero, onclick: () => { clearDojoStats(); refreshStats(); } }),
      el('button', { id: 'dkExport', className: 'sm tst', textContent: T.export, onclick: exportStats })),
  ];
}

/** Writes the current numbers into the block. */
export function refreshStats(): void {
  const s = dojoStats(), body = $('dkMoves').querySelector('tbody'); if (!body) return;
  const fmt: Record<(typeof NUMS)[number], string> = { total: String(Math.round(s.total)), dps: s.dps.toFixed(1), maxCombo: String(s.maxCombo), maxHit: String(s.maxHit), interrupts: String(s.interrupts) };
  for (const k of NUMS) $('dkN_' + k).textContent = fmt[k];
  for (const b of document.querySelectorAll<HTMLButtonElement>('#dojo [data-timer]')) b.classList.toggle('on', s.timer.state !== 'off' && b.dataset.timer === String(s.timer.len));
  for (const w of WAYS) { $('dkW_' + w).textContent = String(Math.round(s.ways[w].dmg)); $('dkWs_' + w).textContent = Math.round(s.ways[w].share * 100) + '%'; }
  for (const k of TERM_KEYS) $('dkT_' + k).textContent = fmtTerm(k, s.direct.avg[k]);
  $('dkT_crits').textContent = String(s.direct.crits);
  $('dkLeft').textContent = s.timer.state === 'off' ? '' : s.timer.left.toFixed(1);
  body.textContent = '';
  for (const [k, m] of Object.entries(s.moves).sort((a, b) => b[1].dmg - a[1].dmg)) {
    const tr = el('tr', {}, el('td', { textContent: label(k) }), el('td', { textContent: String(m.hits) }), el('td', { textContent: String(Math.round(m.dmg)) }), el('td', { textContent: Math.round(m.share * 100) + '%' }));
    tr.dataset.move = k; if (isSkillKey(k)) tr.dataset.tip = k; body.append(tr); // the skill's info under the mouse (BACKLOG 77)
  }
}
