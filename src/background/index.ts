// Service Worker（MV3 非持久化）。M0 仅做版本应答，验证三层通路；
// 后续里程碑在此编排导出（PDF/Word 渲染、Notion 上传等长任务，状态须落 chrome.storage）。
import type { BackgroundRequest, BackgroundResponse } from '@/shared/messages'

chrome.runtime.onInstalled.addListener(() => {
  console.log('[AIChatSnapper] service worker installed')
})

chrome.runtime.onMessage.addListener((raw, _sender, sendResponse) => {
  const msg = raw as BackgroundRequest
  try {
    switch (msg.type) {
      case 'GET_VERSION': {
        const res: BackgroundResponse = {
          type: 'VERSION',
          version: chrome.runtime.getManifest().version,
        }
        sendResponse(res)
        break
      }
      default:
        sendResponse({
          type: 'ERROR',
          message: `unknown background message: ${String((msg as { type?: unknown }).type)}`,
        })
    }
  } catch (e) {
    sendResponse({ type: 'ERROR', message: e instanceof Error ? e.message : String(e) })
  }
  return false // 同步应答
})
