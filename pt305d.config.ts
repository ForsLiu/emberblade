import base from './playwright.config';
export default { ...base, use: { ...base.use, baseURL: 'http://localhost:4190/' }, webServer: { command: 'npx vite preview --port 4190 --strictPort --outDir /tmp/claude-0/-home-user-emberblade/0fa0613f-039c-505f-81e5-0702c9cedc5f/scratchpad/dist305d', url: 'http://localhost:4190/', reuseExistingServer: false, timeout: 120000 } };
