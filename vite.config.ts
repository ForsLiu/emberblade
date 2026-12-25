import { defineConfig } from 'vitest/config';
import { execSync } from 'node:child_process';
import { packData } from './scripts/build/packData.mjs';
import { mathNames } from './scripts/build/mathNames.mjs';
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
    return { code: code.replace(/const FormatDictionary = \{[^}]*\};/, 'const FormatDictionary = { regex: "input" };').replace(/^ *if \(_issue\.format === "(?:starts_with|ends_with|includes)"\)(?: \{\n[^\n]*\n *\}|\n[^\n]*)\n/gm, ''), map: null };
  },
};

/** No check of the game's waits for anything, coerces, runs backward or stops at the first issue: those ways through zod are left out, with the Standard Schema door and the helpers of an error nobody calls (BACKLOG 223). What it finds and says is the same. */
const noAsyncChecks = {
  name: 'no-async-checks', apply: 'build' as const,
  transform(code: string, id: string): { code: string; map: null } | undefined {
    const at = /zod\/v4\/(core|classic)\/(schemas|checks|parse|errors)\.js$/.exec(id.split('?')[0]); if (!at) return undefined;
    if (at[2] === 'errors') return at[1] === 'classic' ? { code: code.replace(/^    const proto = Object\.getPrototypeOf\(inst\);\n[\s\S]*?^\};\n/m, '};\n'), map: null } : undefined;
    return { code: code.replace(/\b\w+ instanceof Promise\b/g, 'false').replace(/\bdef\.coerce\b/g, 'false').replace(/\b_?ctx\??\.direction === "backward"/g, 'false').replace(/\b_?ctx\??\.direction !== "backward"/g, 'true').replace(/\b_?ctx\??\.(?:skipChecks|abortEarly)\b/g, 'false')
      .replace(/^    [gs]et "~standard"\(\w*\) \{\n[\s\S]*?\n    \},\n/gm, '').replace(/^    parseAsync: [\s\S]*?\n    \},\n/gm, '').replace(/^    [gs]et spa\([\s\S]*?\n    \},\n/gm, '').replace(/^    toJSONSchema\(params\) \{\n[\s\S]*?\n    \},\n/gm, '')
      // nor what no schema here asks of a number, a list of names or a tuple (BACKLOG 224)
      .replace(/^    (?:safe|nonnegative|negative|nonpositive|step|finite|lte|gte|unwrap)\([^)]*\) \{\n        return [^\n]*;\n    \},\n/gm, '').replace(/^    (?:minValue|maxValue|isInt|format|minLength|maxLength): \(inst\) => (?:\{\n[\s\S]*?\n    \}|[^\n]*?),?\n/gm, '')
      .replace(/^    inst\.(?:extract|exclude) = \(values, params\) => \{\n[\s\S]*?\n    \};\n/gm, ''), map: null };
  },
};

/** data/*.json as scripts/build/packData.mjs writes it. */
const dataPacked = {
  name: 'data-packed', apply: 'build' as const, enforce: 'pre' as const,
  transform(code: string, id: string): { code: string; moduleType: 'js'; map: null } | undefined {
    const name = /\/data\/(\w+)\.json$/.exec(id)?.[1]; return name ? { code: `export default ${packData(name, code)}`, moduleType: 'js', map: null } : undefined;
  },
};

/** The page without its lines' indents and the notes written for whoever edits it (BACKLOG 225). */
const bareHtml = { name: 'bare-html', apply: 'build' as const, transformIndexHtml: { order: 'post' as const, handler: (html: string): string => html.replace(/<!--[\s\S]*?-->/g, '').replace(/\n\s+/g, '\n') } };

export default defineConfig(({ command }) => ({
  plugins: [bareHtml, noJsonSchema, noStringKinds, noFormatNames, noAsyncChecks, dataPacked, mathNames],
  // Relative asset paths so the build also works under a GitHub Pages sub-path
  base: './',
  // One script, and every browser that runs it knows `modulepreload`; the data as plain objects zips smaller (BACKLOG 220)
  build: { modulePreload: { polyfill: false }, rolldownOptions: { treeshake: { manualPureFunctions: ['z', 'num'] }, output: { minify: { compress: { maxIterations: 20, treeshake: { propertyReadSideEffects: false, unknownGlobalSideEffects: false } }, mangle: { toplevel: true }, codegen: true } } } }, json: { stringify: false },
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
