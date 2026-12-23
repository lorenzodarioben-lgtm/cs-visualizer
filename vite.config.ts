import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Hooks need a DOM. Every other plain .ts test is pure logic and runs faster without one. */
const HOOK_TESTS = ['src/lib/animation/**/*.test.ts', 'src/lib/utils/**/useLocalStorage.test.ts'];

/** Lets the browser fetch the 3D engine and the two first fonts before any script has run. */
function preload(): Plugin {
  return {
    name: 'preload',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_, { bundle }) {
        const files = Object.keys(bundle ?? {});
        const engine = files.filter((file) => /engine-.*\.js$/.test(file));
        const fonts = files.filter((file) =>
          /(anybody-latin-wdth|instrument-sans-latin-wght)-normal.*\.woff2$/.test(file),
        );
        return [
          ...fonts.map((file) => ({
            tag: 'link',
            attrs: {
              rel: 'preload',
              as: 'font',
              type: 'font/woff2',
              href: `/${file}`,
              crossorigin: '',
            },
            injectTo: 'head-prepend' as const,
          })),
          ...engine.map((file) => ({
            tag: 'link',
            attrs: { rel: 'modulepreload', href: `/${file}`, crossorigin: '' },
            injectTo: 'head' as const,
          })),
        ];
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), preload()],
  // The 3D engine is one lazy chunk, about 165 kB compressed.
  build: { chunkSizeWarningLimit: 700 },
  test: {
    globals: true,
    pool: 'threads',
    maxWorkers: 2,
    projects: [
      {
        extends: true,
        test: {
          name: 'logic',
          environment: 'node',
          include: ['src/**/*.test.ts'],
          exclude: HOOK_TESTS,
        },
      },
      {
        extends: true,
        test: {
          name: 'interface',
          environment: 'jsdom',
          // Rendering whole pages can take a while on a busy machine.
          testTimeout: 20000,
          setupFiles: './src/test/setup.ts',
          include: ['src/**/*.test.tsx', ...HOOK_TESTS],
        },
      },
    ],
  },
});
