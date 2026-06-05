import { defineManifest } from '@crxjs/vite-plugin'
import pkg from '../package.json'
import { ALL_IMAGE_HOSTS } from './shared/image-hosts'

// ⚠️ Google Docs 一键上传（M15）：填你在 Google Cloud Console 建的「Chrome 扩展」型 OAuth 客户端 ID。
// 范围用最小权限 drive.file（仅本应用创建的文件，避开广 drive 范围的昂贵安全评估）。
// 留空则「导出到 Google Docs」会提示未配置。配置指引见 docs / 对话记录。
const GOOGLE_OAUTH_CLIENT_ID = '138929723206-f0l9dedj7t2kuu21sqnk386lcr050vb5.apps.googleusercontent.com'

// 用户可见名 = AI Chat Snapper；内部标识保留旧名（见 CLAUDE.md 顶部）。
export default defineManifest({
  manifest_version: 3,
  name: 'AI Chat Snapper',
  // description 走 Chrome 原生 i18n（public/_locales/<lang>/messages.json + __MSG__ 占位符 + default_locale），
  // 与 UI 的 vue-i18n 是两套机制：chrome://extensions 与商店据浏览器语言显示对应译文，找不到则回退 default_locale。
  // 英文原文仍记在 package.json.description（供构建/文档参考），本地化文案改这里的 _locales。
  description: '__MSG_extDescription__',
  default_locale: 'en',
  version: pkg.version,
  // 图标由 scripts/gen-icons.mjs 从根目录 AIChatSnapper.png 重采样生成，落在 public/icons/（Vite 拷到 dist 根）。
  // 换图标：替换源 PNG → npm run icons → npm run build。
  icons: {
    16: 'icons/icon-16.png',
    32: 'icons/icon-32.png',
    48: 'icons/icon-48.png',
    128: 'icons/icon-128.png',
  },
  action: {
    default_popup: 'src/popup/index.html',
    default_title: 'AI Chat Snapper',
    default_icon: {
      16: 'icons/icon-16.png',
      32: 'icons/icon-32.png',
      48: 'icons/icon-48.png',
      128: 'icons/icon-128.png',
    },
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
        'https://chat.deepseek.com/*',
        'https://grok.com/*',
        'https://www.perplexity.ai/*',
        'https://www.doubao.com/*',
        'https://www.kimi.com/*',
        'https://kimi.moonshot.cn/*',
        'https://chat.mistral.ai/*',
        'https://www.qianwen.com/*',
        'https://qianwen.com/*',
        'https://www.tongyi.com/*',
        'https://tongyi.com/*',
        'https://chat.qwen.ai/*',
      ],
      js: ['src/content/index.ts'],
      run_at: 'document_idle',
    },
  ],
  // activeTab + scripting：按需注入抽取；downloads：导出落盘；storage：设置/状态持久化；
  // offscreen：离屏渲染 PDF/Word；identity：Google OAuth（M15 一键上传 Google Docs）。
  permissions: ['activeTab', 'scripting', 'downloads', 'storage', 'offscreen', 'identity'],
  // 安装时必需的 host：Notion API（M14）+ Google Drive API（M15）SW 直连 + 各平台页面源
  // （content_scripts 注入范围；很多对话图是与页面同源的 backend-api 签名图，SW 取需对应 host 权限 + cookie）。
  host_permissions: [
    'https://api.notion.com/*',
    'https://www.googleapis.com/*',
    'https://chatgpt.com/*',
    'https://chat.openai.com/*',
    'https://claude.ai/*',
    'https://gemini.google.com/*',
    'https://chat.deepseek.com/*',
    'https://grok.com/*',
    'https://www.perplexity.ai/*',
    'https://www.doubao.com/*',
    'https://www.kimi.com/*',
    'https://kimi.moonshot.cn/*',
    'https://chat.mistral.ai/*',
    'https://www.qianwen.com/*',
    'https://www.tongyi.com/*',
    'https://chat.qwen.ai/*',
  ],
  // 跨域图床 CDN：改为【按需申请】（安装时不要，首次导出带图对话时按当前平台只申请该平台的图床）。
  // 随支持平台增长不再加重安装权限；用户授权一次记住，拒绝则图退占位、不阻断导出。映射见 shared/image-hosts.ts。
  optional_host_permissions: ALL_IMAGE_HOSTS,
  // Google Docs 一键上传（M15）：chrome.identity.getAuthToken 据此发起 OAuth；client_id 见文件顶部。
  oauth2: {
    client_id: GOOGLE_OAUTH_CLIENT_ID,
    scopes: ['https://www.googleapis.com/auth/drive.file'],
  },
})
