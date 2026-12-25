import { defineConfig } from 'vitest/config';
import { execSync } from 'node:child_process';
import pkg from './package.json' with { type: 'json' };

/** The commit being built ('dev' outside a git checkout). */
function commit(): string {
  try { return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'dev'; }
}

/**
 * zod can write a schema out as JSON Schema. The game never does, but every schema carries the methods, so none of it is shaken
 * out: some 5 KB zipped of the page's 480 (BACKLOG 217). In the build these two files keep their exports and lose what is in them.
 */
const noJsonSchema = {
  name: 'no-json-schema', apply: 'build' as const,
  transform(code: string, id: string): { code: string; map: null } | undefined {
    if (!/zod\/v4\/core\/(json-schema-processors|to-json-schema)\.js$/.test(id.split('?')[0])) return undefined;
    const names = [...code.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]);
    const as = [...code.matchAll(/^export \{ (\w+) as (\w+) \};/gm)].map((m) => m[0]);
    return { code: [...names.map((n) => `export const ${n} = () => undefined;`), ...as].join('\n'), map: null };
  },
};

/** The same for z.string()'s own kinds (email, jwt, ip addresses, dates…; BACKLOG 219): each method names its class, so all of them stayed in. The game's strings are plain; without the methods their classes go too (so z.string().email() and the like type-check, but are not there in the built game: do not use them). */
const noStringKinds = {
  name: 'no-string-kinds', apply: 'build' as const,
  transform(code: string, id: string): { code: string; map: null } | undefined {
    if (!/zod\/v4\/classic\/schemas\.js$/.test(id.split('?')[0])) return undefined;
    return { code: code.replace(/^    \w+\(params\) \{\n        return this\.check\((?:core\._\w+\(Zod\w+, params\)|iso\.\w+\(params\))\);\n    \},\n/gm, '')
      // nor its checks no schema here uses, nor what keeps a parse from going round for ever in data that holds itself: JSON cannot (BACKLOG 220)
      .replace(/^    (?:includes|startsWith|endsWith|lowercase|uppercase|trim|normalize|toLowerCase|toUpperCase|slugify)\([^)]*\) \{\n        return this\.check\(checks\.\w+\([^)]*\)\);\n    \},\n/gm, '').replace(/^    _ensureDefaultMemoizer\(\);\n/gm, '')
      // nor the other ways to run one: only parse and safeParse are called
      .replace(/^    (?:async )?(?:validate|encode|decode|safeEncode|safeDecode|safeParse)(?:Async)?(?:: (?:async )?function \w+)?\((?:data), params\) \{\n        return (?:await )?parse\.(?!safeParse\()\w+\(.*\);\n    \},\n/gm, '').replace(/^    (?:prefault|nonoptional|exactOptional|readonly|catch)\(\w*\) \{\n        return \w+\(.*\);\n    \},\n/gm, '').replace(/^    inst\._zod\.processJSONSchema = .*;\n/gm, '')
      // nor the ways to make one schema out of others that no schema here uses; and an object is read key by key, as zod itself does where a page may not write code as it runs (BACKLOG 221)
      .replace(/^    (?:with|overwrite|nullish|or|and|transform|pipe|describe|meta|apply|isOptional|isNullable|register|brand|keyof|passthrough|loose|strip|safeExtend|merge|pick|omit|exactPartial|required)\([^)]*\) \{\n(?:        .*\n)+?    \},\n/gm, '').replace('core.$ZodObjectJIT.init(', 'core.$ZodObject.init('), map: null };
  },
};

/** Its English messages name some thirty kinds of string; the game's own checks know only a pattern (BACKLOG 221). */
const noFormatNames = {
  name: 'no-format-names', apply: 'build' as const,
  transform(code: string, id: string): { code: string; map: null } | undefined {
    if (!/zod\/v4\/locales\/en\.js$/.test(id.split('?')[0])) return undefined;
    return { code: code.replace(/const FormatDictionary = \{[^}]*\};/, 'const FormatDictionary = { regex: "input" };'), map: null };
  },
};

export default defineConfig(({ command }) => ({
  plugins: [noJsonSchema, noStringKinds, noFormatNames],
  // Relative asset paths so the build also works under a GitHub Pages sub-path
  base: './',
  // One script, and every browser that runs it knows `modulepreload`; the data as plain objects zips smaller (BACKLOG 220)
  build: { modulePreload: { polyfill: false }, rolldownOptions: { treeshake: { manualPureFunctions: ['z', 'num'] } } }, json: { stringify: false },
  // (making a schema changes nothing else, so one that no check asks for is left out: `z` and `num` are zod's names alone, a function called either whose answer nobody takes would go too; BACKLOG 222)
  // Written next to every error kept in the browser (src/ui/errors.ts)
  define: { __VERSION__: JSON.stringify(`${pkg.version}+${commit()}`), __CHECK_WORDS__: String(command === 'serve') },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/draw/**/*.test.ts', 'tests/sim/**/*.test.ts'],
    // Threads kept from file to file (BACKLOG 187); tests/setup.ts gives each file its own copy of the game
    pool: 'threads',
    isolate: false,
    setupFiles: ['tests/setup.ts'],
  },
}));
