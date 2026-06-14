import { defineManifest } from '@crxjs/vite-plugin'
import pkg from '../package.json'
import { ALL_IMAGE_HOSTS } from './shared/image-hosts'

// ⚠️ Google Docs 一键上传（M15）—— 首发【暂下线】：按钮隐藏（popup SHOW_GDOCS=false）+ 本 manifest 移除
// identity / oauth2 / googleapis host + listing 删 Google Docs 文案，使权限与露出功能一致、过审更顺。
// 【上架拿到稳定扩展 ID 后恢复】：① 在 Google Cloud Console 建「Chrome 扩展」型 OAuth 客户端、用该扩展 ID；
// ② 取消下面注释、填回 client_id、恢复 oauth2 块 + 'identity' 权限 + 'https://www.googleapis.com/*' host；
// ③ popup SHOW_GDOCS=true + 恢复 store-listing 的 Google Docs 文案。范围用最小 drive.file（避广 drive 范围评估）。
// const GOOGLE_OAUTH_CLIENT_ID = '138929723206-f0l9dedj7t2kuu21sqnk386lcr050vb5.apps.googleusercontent.com'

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
  // activeTab + scripting：按需注入抽取；downloads：导出落盘；storage：设置/状态持久化；offscreen：离屏渲染 PDF/Word。
  // （Google Docs 首发下线 → 不带 identity；恢复见文件顶部说明。）
  permissions: ['activeTab', 'scripting', 'downloads', 'storage', 'offscreen'],
  // 安装时必需的 host：Notion API（M14）SW 直连 + 各平台页面源
  // （content_scripts 注入范围；很多对话图是与页面同源的 backend-api 签名图，SW 取需对应 host 权限 + cookie）。
  // （Google Drive API host 首发下线，恢复见文件顶部说明。）
  host_permissions: [
    'https://api.notion.com/*',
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
  // Google Docs 一键上传（M15）首发下线 → 不带 oauth2 块；恢复见文件顶部说明。
})
