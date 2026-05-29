import { defineManifest } from '@crxjs/vite-plugin'
import pkg from '../package.json'

// 用户可见名 = AI Chat Snapper；内部标识保留旧名（见 CLAUDE.md 顶部）。
export default defineManifest({
  manifest_version: 3,
  name: 'AI Chat Snapper',
  description: pkg.description,
  version: pkg.version,
  action: {
    default_popup: 'src/popup/index.html',
    default_title: 'AI Chat Snapper',
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  content_scripts: [
    {
      // 三大平台统一适配（ChatGPT / Claude / Gemini）
      matches: [
        'https://chatgpt.com/*',
        'https://chat.openai.com/*',
        'https://claude.ai/*',
        'https://gemini.google.com/*',
      ],
      js: ['src/content/index.ts'],
      run_at: 'document_idle',
    },
  ],
  // activeTab + scripting：按需注入抽取；downloads：导出落盘；storage：设置/状态持久化；
  // offscreen：在有 DOM/Blob URL 的离屏文档里渲染 PDF（SW 两者都没有）。
  permissions: ['activeTab', 'scripting', 'downloads', 'storage', 'offscreen'],
})
