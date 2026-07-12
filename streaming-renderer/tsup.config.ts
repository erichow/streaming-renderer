import { defineConfig } from 'tsup'

export default defineConfig({
  entry: {
    index: 'src/index.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  outDir: 'dist',
  // Core is zero-dependency; peer deps are external.
  // Note: IIFE / UMD is intentionally omitted — dynamic imports (mermaid, echarts) would
  // cause esbuild to bundle ~12MB. Browser users should use ESM via <script type="module">
  // or a bundler. See examples/basic.html for a working ESM setup with CDN import maps.
  external: ['dompurify', 'highlight.js', 'marked', 'mermaid', 'echarts'],
})
