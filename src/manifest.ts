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
  // 设置页（M8）：独立全屏页，open_in_tab。@crxjs 自动发现 manifest 内页面（同 popup），无需 vite 显式登记。
  options_ui: {
    page: 'src/options/index.html',
    open_in_tab: true,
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
  // Notion 原生块集成（M14）：SW 直连 Notion API（host_permissions → 扩展请求绕过 CORS）。
  host_permissions: ['https://api.notion.com/*'],
})
