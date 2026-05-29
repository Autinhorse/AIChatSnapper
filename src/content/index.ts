// Content Script —— 运行在 AI 平台页面上下文。M0 仅做平台探测应答；
// M1 起在此挂载各平台 DOMAdapter 抽取对话为 ConversationModel。
import { detectPlatform } from '@/shared/messages'
import type { ContentRequest, ContentResponse } from '@/shared/messages'

chrome.runtime.onMessage.addListener((raw, _sender, sendResponse) => {
  const msg = raw as ContentRequest
  try {
    switch (msg.type) {
      case 'PING':
      case 'DETECT_PLATFORM': {
        const res: ContentResponse = {
          type: 'PONG',
          platform: detectPlatform(location.href),
          url: location.href,
          title: document.title,
        }
        sendResponse(res)
        break
      }
      default:
        sendResponse({
          type: 'ERROR',
          message: `unknown content message: ${String((msg as { type?: unknown }).type)}`,
        })
    }
  } catch (e) {
    sendResponse({ type: 'ERROR', message: e instanceof Error ? e.message : String(e) })
  }
  return false // 同步应答
})

console.log('[AIChatSnapper] content script ready ·', detectPlatform(location.href))
