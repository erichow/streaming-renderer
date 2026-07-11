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
  // Core is zero-dependency; peer deps are external
  external: ['dompurify', 'highlight.js', 'marked', 'mermaid', 'echarts'],
})
