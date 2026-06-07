// Content Script —— 运行在 AI 平台页面上下文。
// 平台探测应答 + 经各平台 DOMAdapter 抽取对话为 ConversationModel。
import { detectPlatform } from '@/shared/messages'
import type { ContentRequest, ContentResponse } from '@/shared/messages'
import { getAdapter } from './adapters'
import { collectDiagnostics } from './diagnostics'
import { initSelectionUI, setSelectionMode } from './selection'
import { loadSettings } from '@/shared/settings'
import { applyLocaleSetting } from '@/shared/i18n'
import { fetchImageAsDataUrl, imageElementToDataUrl } from '@/shared/image-fetch'

/** 在页面里找与给定 URL 对应的 `<img>`（不论是否加载完成；就绪由 ensureImgDecoded 负责）。 */
function findImgEl(url: string): HTMLImageElement | null {
  for (const im of Array.from(document.images)) {
    if (im.src === url || im.currentSrc === url || im.getAttribute('src') === url) return im
  }
  return null
}

/**
 * 确保 `<img>` 解码就绪再读像素。Kimi 等平台的内容图（工具结果图/插图）是 `loading="lazy"`——滚出视口
 * 时未解码（`complete=false` / `naturalWidth=0`），即便导出时滚过一遍，读像素的时刻也可能尚未就绪 →
 * `imageElementToDataUrl` 直接返回 null、退占位。修：取像素前强制 `loading="eager"` 触发加载 + `decode()`
 * 等解码完成（最多 ~4s 防个别图挂死）。对已就绪的图立即返回、不等待。
 */
async function ensureImgDecoded(img: HTMLImageElement | null): Promise<void> {
  if (!img || (img.complete && img.naturalWidth)) return
  try {
    if (img.loading === 'lazy') img.loading = 'eager' // 触发懒加载图立即加载
  } catch {
    /* 只读属性环境忽略 */
  }
  await Promise.race([
    img.decode().catch(() => {}), // 解码完成（或失败静默）即继续
    new Promise<void>((r) => setTimeout(r, 4000)),
  ])
}

/** URL 是否与当前页面同源（blob: 等解析到页面源也算同源）。 */
function isSameOrigin(url: string): boolean {
  try {
    return new URL(url, location.href).origin === location.origin
  } catch {
    return false
  }
}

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
      // 抽取小结（页面控制台可见，便于排查导出问题）：消息数 + 图片块数。
      let imgBlocks = 0
      const countImgs = (blocks: typeof conversation.messages[number]['content']): void => {
        for (const b of blocks) {
          if (b.type === 'image') imgBlocks++
          else if (b.type === 'quote' || b.type === 'thinking') countImgs(b.blocks)
        }
      }
      conversation.messages.forEach((m) => countImgs(m.content))
      console.log(`[AIChatSnapper] 抽取完成：${conversation.messages.length} 消息，${imgBlocks} 图片块`)
      // 图片内联（抓字节嵌入导出）移到 SW（host_permissions 绕 CORS；content fetch 受 CORS 限制取不到）。
      return { type: 'CONVERSATION', conversation }
    }
    case 'COLLECT_DIAGNOSTICS': {
      const platform = detectPlatform(location.href)
      return { type: 'DIAGNOSTICS', platform, snippet: collectDiagnostics(platform) }
    }
    case 'SET_SELECTION_MODE':
      return { type: 'SELECTION_MODE', active: setSelectionMode(msg.on) }
    case 'FETCH_IMAGES': {
      // SW 委托：在页面上下文取图字节。优先【读页面里已加载的 <img> 像素】——绕过签名图 fetch 被 403
      // （<img> 能显示但 fetch 的 Sec-Fetch-Dest/Referer 不同被拒），且【同源/CORS干净加载的图不污染 canvas】。
      // 跨域图能否读像素取决于其 <img> 是否 crossorigin 加载（污染则像素读返回 null，由 SW fetch 兜底）。
      // 读像素失败的兜底：【同源】退同源 fetch；【跨域】不在此 fetch（受页面 origin CORS 限制、必失败）→ 交 SW。
      const map: Record<string, { dataUrl: string; bytes: number }> = {}
      let viaPixels = 0
      for (const url of msg.urls) {
        const el = findImgEl(url)
        await ensureImgDecoded(el) // 懒加载图先强制加载 + 解码就绪，再读像素（Kimi 工具图 loading=lazy）
        let r = await imageElementToDataUrl(el)
        if (r) viaPixels++
        else if (isSameOrigin(url)) r = await fetchImageAsDataUrl(url, ['include'], (m) => console.warn('[AIChatSnapper] 页面取图 ' + m))
        if (r) map[url] = r
        else {
          // 三态诊断：无元素 / 找到但未解码（懒加载没就绪） / 找到且就绪但读像素失败（跨域 canvas 污染）。
          const why = !el
            ? '页面无匹配 <img>'
            : !(el.complete && el.naturalWidth)
              ? `<img> 未就绪（complete=${el.complete} natW=${el.naturalWidth} loading=${el.loading}）`
              : '读像素失败（跨域 canvas 污染 → 退 SW fetch）'
          console.warn(`[AIChatSnapper] 页面取图未果 ${url.slice(0, 90)} → ${why}`)
        }
      }
      console.log(`[AIChatSnapper] 页面取图：${Object.keys(map).length}/${msg.urls.length}（像素 ${viaPixels}）`)
      return { type: 'IMAGES_FETCHED', map }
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
