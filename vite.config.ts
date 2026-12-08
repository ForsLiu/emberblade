import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths so the build also works under a GitHub Pages sub-path
  base: './',
  plugins: [
    {
      // The prototype has no icon; served over http the browser asks for /favicon.ico and logs a 404.
      // An empty inline icon keeps the console clean without touching index.html.
      name: 'empty-favicon',
      transformIndexHtml: () => [{ tag: 'link', attrs: { rel: 'icon', href: 'data:,' }, injectTo: 'head' }],
    },
  ],
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
});
