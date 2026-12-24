// What `npm run balance:same` compares (BACKLOG 200). Pure: tests/unit/same200.test.ts reads it too.

/** The lines a balance command prints itself: after vitest's `RUN` line, before its list of files; no empty lines. */
export function tables(out) {
  const lines = out.replace(/\x1b\[[0-9;]*m/g, '').split(/\r?\n/), from = lines.findIndex((l) => /^\s*RUN\s+v\d/.test(l)) + 1;
  if (!from) return [];
  const end = lines.findIndex((l, i) => i >= from && /^\s*(✓|❯|×|⎯|Test Files\b|FAIL\b)/.test(l));
  return lines.slice(from, end < 0 ? undefined : end).map((l) => l.trimEnd()).filter(Boolean);
}

/** Two lines the same, cell by cell; a cell that had NaN in it may hold anything now. */
export function sameLine(was, now) {
  if (was === now) return true;
  if (was === undefined || now === undefined) return false;
  const a = was.split('|'), b = now.split('|');
  return a.length === b.length && a.every((c, i) => c === b[i] || c.includes('NaN'));
}

/** Every line that differs, counted from 1. */
export function firstDiffs(was, now) {
  const out = [];
  for (let i = 0; i < Math.max(was.length, now.length); i++) if (!sameLine(was[i], now[i])) out.push({ line: i + 1, was: was[i], now: now[i] });
  return out;
}
