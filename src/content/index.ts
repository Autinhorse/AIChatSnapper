// Content Script —— 运行在 AI 平台页面上下文。
// 平台探测应答 + 经各平台 DOMAdapter 抽取对话为 ConversationModel。
import { detectPlatform } from '@/shared/messages'
import type { ContentRequest, ContentResponse } from '@/shared/messages'
import { getAdapter } from './adapters'
import { inlineImages } from './inline-images'
import { collectDiagnostics } from './diagnostics'
import { initSelectionUI, setSelectionMode } from './selection'
import { loadSettings } from '@/shared/settings'
import { applyLocaleSetting } from '@/shared/i18n'

async function handle(msg: ContentRequest): Promise<ContentResponse> {
  switch (msg.type) {
    case 'PING':
    case 'DETECT_PLATFORM':
      return {
        type: 'PONG',
        platform: detectPlatform(location.href),
        url: location.href,
        title: document.title,
      }
    case 'EXTRACT_CONVERSATION': {
      const adapter = getAdapter(detectPlatform(location.href))
      if (!adapter) return { type: 'ERROR', message: '当前平台暂不支持抽取' }
      if (!adapter.canExtract()) return { type: 'ERROR', message: '未在页面找到对话内容（请确认已打开对话页）' }
      const { includeThinking } = await loadSettings()
      const conversation = await adapter.extract({ includeThinking })
      await inlineImages(conversation) // 页面上下文把图片抓成 data URL，使导出能真正嵌入图片
      return { type: 'CONVERSATION', conversation }
    }
    case 'COLLECT_DIAGNOSTICS': {
      const platform = detectPlatform(location.href)
      return { type: 'DIAGNOSTICS', platform, snippet: collectDiagnostics(platform) }
    }
    case 'SET_SELECTION_MODE':
      return { type: 'SELECTION_MODE', active: setSelectionMode(msg.on) }
    default:
      return { type: 'ERROR', message: `unknown content message: ${String((msg as { type?: unknown }).type)}` }
  }
}

chrome.runtime.onMessage.addListener((raw, _sender, sendResponse) => {
  handle(raw as ContentRequest)
    .then(sendResponse)
    .catch((e) => sendResponse({ type: 'ERROR', message: e instanceof Error ? e.message : String(e) }))
  return true // 异步应答（抽取需逐屏滚动）
})

console.log('[AIChatSnapper] content script ready ·', detectPlatform(location.href))

// 选择性导出（M7）：在受支持平台挂浮动工具条（幂等；非对话页等对话出现再挂）。
// 浮动面板文案随界面语言（M12）→ 先按设置应用语言，再初始化 UI。
try {
  const adapter = getAdapter(detectPlatform(location.href))
  if (adapter) {
    void loadSettings().then((s) => applyLocaleSetting(s.locale))
    initSelectionUI(adapter)
  }
} catch (e) {
  console.error('[AIChatSnapper] 选择性导出 UI 初始化失败：', e)
}
