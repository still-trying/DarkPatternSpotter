// esbuild resolves CSS side-effect imports (Phase 0: src/popup/tokens.css → dist/popup.css).
// TypeScript has no built-in declaration for them, so declare the module shape here.
declare module '*.css';
