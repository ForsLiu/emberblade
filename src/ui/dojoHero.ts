// 修炼场 panel, the hero's 等级 and 改属性 (BACKLOG 72, SPEC M3.5 14.): the level (1 to the cap, stats follow at once),
// the four main stats 改成 a number (blank: as class and gear give), the result stats 另加 on top (ratios in %), and
// 清掉改动, and the 残光 ticked on (BACKLOG 152). All on the save copy, like the rest of the panel. Words from data/text.json `dojo` and `statNames`.
import { game, W } from '../logic/state';
import { boons } from '../logic/boons';
import { TXT } from '../logic/text';
import { MAIN_STATS, type StatKey } from '../logic/data';
import { clearAttrs, setAttrs, setHeroLv, setMain } from '../logic/dojo';
import { heroLv, maxLv } from '../logic/level';
import { $ } from './dom';

/** The result stats 另加 offers (SPEC M3.5 14.), and which of them are entered in %. */
export const ADD_KEYS = ['patk', 'matk', 'crit', 'critDmg', 'aspd', 'cspd', 'ms', 'range', 'cdr', 'dotUp'] as const satisfies readonly StatKey[];
const PCT = new Set<StatKey>(['crit', 'critDmg', 'aspd', 'cspd', 'ms', 'range', 'cdr', 'dotUp']);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e;
}
/** A number box; `on` gets its value (NaN when blank) after a change, then `after` brings the panel in line. */
function numBox(id: string, on: (v: number) => void, after: () => void, step = '1'): HTMLInputElement {
  const box = el('input', { type: 'number', id, step });
  box.addEventListener('change', () => { on(box.value.trim() === '' ? NaN : Number(box.value)); box.blur(); after(); });
  return box;
}

/** The block's elements (the panel puts them under 主角); `after` is the panel's sync. */
export function heroBlock(after: () => void): HTMLElement[] {
  const T = TXT.dojo, N = TXT.statNames;
  const lv = numBox('dkHeroLv', (v) => setHeroLv(v), after); lv.min = '1'; lv.max = String(maxLv());
  return [
    el('label', {}, T.heroLv, lv),
    el('h4', { textContent: T.attrs }),
    el('div', { className: 'dsub', textContent: T.setTo }),
    ...MAIN_STATS.map((k) => el('label', {}, N[k], numBox('dkSet_' + k, (v) => setMain({ [k]: Number.isFinite(v) ? v : null }), after))),
    el('div', { className: 'dsub', textContent: T.addTo }),
    ...ADD_KEYS.map((k) => el('label', {}, N[k], numBox('dkAdd_' + k, (v) => setAttrs({ [k]: Number.isFinite(v) ? (PCT.has(k) ? v / 100 : v) : 0 }), after, PCT.has(k) ? '5' : '10'), PCT.has(k) ? '%' : '')),
    el('div', { className: 'dr' }, el('button', { id: 'dkClearAttrs', className: 'sm', textContent: T.clearAttrs, onclick: () => { clearAttrs(); after(); } })),
    // 残光 (BACKLOG 152, SPEC M5.5 6.): any of them ticked on for the 修炼场's fights
    el('h4', { textContent: T.boons }),
    ...Object.entries(W.D.well.boons).map(([id, b]) => {
      const box = el('input', { type: 'checkbox', id: 'dkBoon_' + id });
      box.addEventListener('change', () => { boons.dojo = box.checked ? [...boons.dojo.filter((k) => k !== id), id] : boons.dojo.filter((k) => k !== id); box.blur(); after(); });
      return el('label', {}, box, b.name);
    }),
  ];
}

/** Writes the level and the changes into the boxes (a box being typed in is left alone). */
export function syncHeroBlock(): void {
  const run = game.dojo; if (!run) return;
  const put = (id: string, v: string): void => { const b = $<HTMLInputElement>(id); if (document.activeElement !== b) b.value = v; };
  put('dkHeroLv', String(heroLv()));
  for (const k of MAIN_STATS) put('dkSet_' + k, run.set[k] === undefined ? '' : String(run.set[k]));
  for (const id of Object.keys(W.D.well.boons)) { const b = $<HTMLInputElement>('dkBoon_' + id); if (b) b.checked = boons.dojo.includes(id); }
  for (const k of ADD_KEYS) { const v = run.attrs[k]; put('dkAdd_' + k, v === undefined ? '' : String(PCT.has(k) ? Math.round(v * 1000) / 10 : v)); }
}
