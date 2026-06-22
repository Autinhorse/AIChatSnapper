import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { crx } from '@crxjs/vite-plugin'
import manifest from './src/manifest'

export default defineConfig({
  // mathjax-full 的 js/ 文件引用构建期常量 PACKAGE_VERSION（缺失会去 require 不存在的文件）；
  // 在打包期注入即可让其走正常分支。仅 mathjax 使用此名。
  define: { PACKAGE_VERSION: '"3.2.2"' },
  plugins: [vue(), tailwindcss(), crx({ manifest })],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // pdfmake 的 browser 字段是字符串，vite 解析深路径会失败；锚到绝对路径绕过。
      'pdfmake/build/pdfmake.js': fileURLToPath(new URL('./node_modules/pdfmake/build/pdfmake.js', import.meta.url)),
      'pdfmake/build/vfs_fonts.js': fileURLToPath(
        new URL('./node_modules/pdfmake/build/vfs_fonts.js', import.meta.url),
      ),
    },
  },
  build: {
    target: 'esnext',
    rollupOptions: {
      // offscreen / preview 不在 manifest 的 popup/options/content 中，@crxjs 不会自动发现，
      // 必须显式登记为构建入口，否则 dist 无此页（同 dev-ref 独立页面经验）。
      input: { offscreen: 'src/offscreen/index.html', preview: 'src/preview/index.html', history: 'src/history/index.html' },
    },
  },
  server: {
    cors: { origin: [/chrome-extension:\/\//] },
  },
})
