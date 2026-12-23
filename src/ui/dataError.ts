// Visible Chinese notice for broken game data: a full-page panel when the bundled data is unusable,
// or a closable banner when the edited data saved in this browser was ignored.

import { TXT } from '../logic/text';

/** The box and its heading, not on the page yet. */
function panel(title: string, fatal: boolean): HTMLElement {
  const box = document.createElement('div');
  box.id = fatal ? 'dataFatal' : 'dataNotice';
  box.setAttribute('role', 'alert');
  box.style.cssText = (fatal
    ? 'inset:0;display:flex;flex-direction:column;justify-content:center;padding:24px max(16px,calc((100% - 640px) / 2));background:var(--bg,#120d18)'
    : 'top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:min(560px,calc(100% - 32px));max-height:45vh;padding:12px 16px;border-radius:12px;border:1px solid var(--line,#3b3048);background:var(--panel,#1a1422)')
    + ';position:fixed;z-index:100;box-sizing:border-box;overflow:auto;color:var(--ink,#efe6d8);-webkit-user-select:text;user-select:text;touch-action:auto';
  const h = document.createElement('p');
  h.style.cssText = 'margin:0 0 8px;font-weight:700;color:#ff9a8a';
  h.textContent = title;
  box.append(h);
  return box;
}
function button(text: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = text;
  b.style.cssText = 'margin-top:8px;padding:4px 14px;border-radius:8px;border:1px solid var(--line,#3b3048);background:transparent;cursor:pointer';
  b.addEventListener('click', onClick);
  return b;
}

/**
 * Shows `title` and the problem list. `fatal` covers the whole page (the game does not start);
 * otherwise it is a banner at the top with a close button.
 */
export function showDataError(title: string, issues: string[], fatal: boolean): void {
  const box = panel(title, fatal);
  const ul = document.createElement('ul');
  ul.style.cssText = 'margin:0;padding-left:1.4em;font-size:14px';
  for (const m of issues.slice(0, 20)) { const li = document.createElement('li'); li.textContent = m; ul.append(li); }
  if (issues.length > 20) { const li = document.createElement('li'); li.textContent = `还有 ${issues.length - 20} 处问题`; ul.append(li); }
  box.append(ul);
  if (!fatal) box.append(button('知道了', () => box.remove()));
  document.body.append(box);
}

/** Copies `text`; without the clipboard (a page not over https, no permission) through a text box. */
async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* the old way */ }
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
  const ok = document.execCommand('copy'); t.remove(); return ok;
}
/** The game stopped (BACKLOG 186): the whole page, with 复制错误 (what `errors` gives) and 重新打开. The keys no longer reach the game. */
export function showCrash(errors: () => string): void {
  const T = TXT.crash, box = panel(T.title, true), p = document.createElement('p'), row = document.createElement('div');
  p.style.cssText = 'margin:0;font-size:14px'; p.textContent = T.text;
  row.style.cssText = 'display:flex;gap:12px;margin-top:8px';
  const c = button(T.copy, () => { void copy(errors()).then((ok) => { if (ok) c.textContent = T.copied; }); }), again = button(T.reload, () => location.reload());
  for (const b of [c, again]) b.style.minHeight = '44px';
  row.append(c, again); box.append(p, row); document.body.append(box);
  box.tabIndex = -1; box.style.outline = 'none'; box.focus(); // not a button: a jump key held down right now would press it
  for (const k of ['keydown', 'keyup'] as const) addEventListener(k, (e) => e.stopImmediatePropagation(), true);
}
