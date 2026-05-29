// Content Script —— 运行在 AI 平台页面上下文。
// 平台探测应答 + 经各平台 DOMAdapter 抽取对话为 ConversationModel。
import { detectPlatform } from '@/shared/messages'
import type { ContentRequest, ContentResponse } from '@/shared/messages'
import { getAdapter } from './adapters'
import { collectDiagnostics } from './diagnostics'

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
      return { type: 'CONVERSATION', conversation: await adapter.extract() }
    }
    case 'COLLECT_DIAGNOSTICS': {
      const platform = detectPlatform(location.href)
      return { type: 'DIAGNOSTICS', platform, snippet: collectDiagnostics(platform) }
    }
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
