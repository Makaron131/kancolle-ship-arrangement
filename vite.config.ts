import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  // 相对路径：GitHub Pages 子路径 与 dist/index.html 双击（file://）都能跑
  base: './',
  plugins: [vue()],
  build: { outDir: 'dist', emptyOutDir: true },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
})
