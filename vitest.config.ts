import { defineConfig } from 'vitest/config'
import { fileURLToPath, URL } from 'node:url'

// 独立于 vite.config（不加载 @crxjs 插件，避免污染测试）。
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
  },
})
