// Visible Chinese notice for broken game data: a full-page panel when the bundled data is unusable,
// or a closable banner when the edited data saved in this browser was ignored.

/**
 * Shows `title` and the problem list. `fatal` covers the whole page (the game does not start);
 * otherwise it is a banner at the top with a close button.
 */
export function showDataError(title: string, issues: string[], fatal: boolean): void {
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
  const ul = document.createElement('ul');
  ul.style.cssText = 'margin:0;padding-left:1.4em;font-size:14px';
  for (const m of issues.slice(0, 20)) { const li = document.createElement('li'); li.textContent = m; ul.append(li); }
  if (issues.length > 20) { const li = document.createElement('li'); li.textContent = `还有 ${issues.length - 20} 处问题`; ul.append(li); }
  box.append(h, ul);
  if (!fatal) {
    const b = document.createElement('button');
    b.textContent = '知道了';
    b.style.cssText = 'margin-top:8px;padding:4px 14px;border-radius:8px;border:1px solid var(--line,#3b3048);background:transparent;cursor:pointer';
    b.addEventListener('click', () => box.remove());
    box.append(b);
  }
  document.body.append(box);
}
