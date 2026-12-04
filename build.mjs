import { build, context } from 'esbuild';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';

const watch = process.argv.includes('--watch');

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
cpSync('public', 'dist', { recursive: true });

const options = {
  entryPoints: {
    content: 'src/content/index.ts',
    background: 'src/background/service-worker.ts',
    popup: 'src/popup/main.tsx',
  },
  outdir: 'dist',
  bundle: true,
  format: 'iife',
  target: 'chrome110',
  sourcemap: watch ? 'inline' : false,
  minify: !watch,
  jsx: 'automatic',
  logLevel: 'info',
  // Fonts are copied from public/ by cpSync, so CSS url() tokens must stay as written
  // (relative to the emitted dist/popup.css) instead of being bundled from src/popup/.
  external: ['fonts/*'],
};

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
  console.log(
    'Watching… after each rebuild, click Reload on the extension card and refresh the page.',
  );
} else {
  await build(options);
  // Eval bundle (never shipped): used by the Playwright harness in Phase 9.
  if (existsSync('src/eval/entry.ts')) {
    await build({
      ...options,
      entryPoints: { 'eval-bundle': 'src/eval/entry.ts' },
      outdir: 'dist-eval',
      minify: false,
    });
  }
}
