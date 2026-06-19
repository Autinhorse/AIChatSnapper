<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { sendToBackground, sendToTab, detectPlatform } from '@/shared/messages'
import type { DetectedPlatform } from '@/shared/messages'
import { serialize, type ExportFormat } from '@/shared/serializers'
import type { Conversation } from '@/shared/conversation'
import { loadSettings, saveSettings, sanitizeFilename } from '@/shared/settings'
import { conversationHasArabic } from '@/shared/cjk'
import { buildObsidianUri, obsidianUriFits } from '@/shared/obsidian'
import { buildFeedbackUrl } from '@/shared/feedback'
import { ensureImageHostAccess, ensurePlatformHostAccess, hasPlatformHostAccess } from '@/shared/permissions'
import { IMAGE_HOSTS } from '@/shared/image-hosts'
import { isOnDemandPlatform } from '@/shared/platform-hosts'

const { t, locale } = useI18n()

const swVersion = ref('…')
const platform = ref<DetectedPlatform | ''>('')
const pageTitle = ref('')
const status = ref('')
const error = ref(false)
const busy = ref(false)
// 抽取失败时允许用户上报匿名诊断信息（帮助定位平台改版导致的选择器失效）。
const canDiagnose = ref(false)
// 长尾平台页面 host 是否已授权（核心 3 平台恒 true）。未授权 → 显示「启用」引导、导出前先申请。
const platformGranted = ref(true)

function platformLabel(p: DetectedPlatform): string {
  return p === 'unknown'
    ? t('common.platformUnknown')
    : { chatgpt: 'ChatGPT', claude: 'Claude', gemini: 'Gemini', deepseek: 'DeepSeek', grok: 'Grok', perplexity: 'Perplexity', doubao: '豆包', kimi: 'Kimi', mistral: 'Mistral', qwen: '通义千问' }[p]
}

// PDF(M5) / Word(M6) / Markdown / TXT / JSON。M8 接入「记住上次格式」与设置页。
const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: 'pdf', label: 'PDF' },
  { value: 'docx', label: 'Word' },
  { value: 'image', label: 'PNG' },
  { value: 'markdown', label: 'MD' },
  { value: 'txt', label: 'TXT' },
  { value: 'json', label: 'JSON' },
]
const format = ref<ExportFormat>('pdf')
const notionConfigured = ref(false)
const obsidianVault = ref('')
// Google Docs 入口已恢复：OAuth 客户端已用稳定扩展 ID 在 Google Cloud 登记（manifest oauth2 + identity 已恢复）。
const SHOW_GDOCS = true

// 记忆上次格式（M8）：选择即存，下次打开恢复。
async function setFormat(f: ExportFormat): Promise<void> {
  format.value = f
  await saveSettings({ lastFormat: f })
}
function openSettings(): void {
  chrome.runtime.openOptionsPage()
}

// 多平台统一适配。
const SUPPORTED: DetectedPlatform[] = ['chatgpt', 'claude', 'gemini', 'deepseek', 'grok', 'perplexity', 'doubao', 'kimi', 'mistral', 'qwen']
const canExport = computed(() => SUPPORTED.includes(platform.value as DetectedPlatform))
// 当前是【已支持的长尾平台】但页面 host 未授权 → 显示「启用」引导（核心 3 平台 platformGranted 恒 true）。
const needsPlatformGrant = computed(() => canExport.value && isOnDemandPlatform(platform.value) && !platformGranted.value)
const currentPlatformLabel = computed(() => platformLabel((platform.value || 'unknown') as DetectedPlatform))

// 「启用 <平台>」：在用户点击手势内申请该平台页面 host 权限；成功则放开导出。
async function grantPlatform(): Promise<void> {
  if (busy.value) return
  status.value = ''
  error.value = false
  const ok = await ensurePlatformHostAccess(platform.value as DetectedPlatform)
  platformGranted.value = ok
  if (!ok) {
    error.value = true
    status.value = t('common.platformNotGranted', { platform: platformLabel(platform.value as DetectedPlatform) })
  }
}

async function activeTab(): Promise<chrome.tabs.Tab | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  return tab
}

/**
 * 确保目标标签页的 content script 在线（返回是否就绪）。
 * 扩展更新后旧页面里的 content script 会失联（context invalidated，消息不通）→ 按需注入，免手动刷新。
 * ⚠️ @crxjs 注入的是 loader，内部 `await import()` 异步加载真正模块，`executeScript` 返回时
 *    `onMessage` 监听器**尚未注册** → 必须轮询 PING 等就绪，否则立即抽取会撞「Receiving end does not exist」。
 */
async function ensureContentScript(tabId: number): Promise<boolean> {
  if ((await sendToTab(tabId, { type: 'PING' })).type === 'PONG') return true
  const files = chrome.runtime.getManifest().content_scripts?.[0]?.js ?? []
  if (!files.length) return false
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files })
  } catch (e) {
    // 注入失败（chrome:// 等受限页，或无 host 权限）→ 不就绪，让上层提示刷新。
    console.warn('[AIChatSnapper] 自动注入 content script 失败：', e)
    return false
  }
  // 轮询等待 loader 的 dynamic import 完成、监听器注册（约 ≤2.5s）。
  for (let i = 0; i < 25; i++) {
    await new Promise((r) => setTimeout(r, 100))
    if ((await sendToTab(tabId, { type: 'PING' })).type === 'PONG') return true
  }
  return false
}

async function probe(): Promise<void> {
  status.value = ''
  error.value = false
  canDiagnose.value = false
  const v = await sendToBackground({ type: 'GET_VERSION' })
  swVersion.value = v.type === 'VERSION' ? v.version : '—'

  const tab = await activeTab()
  if (!tab?.id) {
    platform.value = 'unknown'
    status.value = t('common.noActiveTab')
    return
  }
  // 平台判定纯靠 URL——不依赖 content script，扩展更新后无需刷新即可正确识别。
  // 是否已注入（能否抽取）留到导出时按需处理（ensureContentScript）。
  platform.value = detectPlatform(tab.url ?? '')
  pageTitle.value = tab.title ?? ''
  // 长尾平台：查页面 host 是否已授权（决定是否显示「启用」引导）；核心平台恒 true。
  platformGranted.value = await hasPlatformHostAccess(platform.value)
  if (platform.value === 'unknown') status.value = t('popup.notSupportedPage')
}

// 图床权限「预说明弹框」（permission priming）：在弹 Chrome 那句「读取并更改…」之前，先用自己的
// 弹框解释为什么要这个权限、拒绝只影响图片不影响文本。Chrome 无「只读」host 权限、提示文案也改不了，
// 故用预说明降低困惑。须保住用户手势——弹框的「继续」按钮点击是新手势，在其 handler 内才调 request()。
const showImagePrime = ref(false)
const primePlatform = ref<DetectedPlatform | ''>('')
const primeHostsLabel = ref('')
let primeResolve: (() => void) | null = null

// host 模式 → 人类可读域名（去 https:// 与 /*）。
function prettyHost(origin: string): string {
  return origin.replace(/^https?:\/\//, '').replace(/\/\*$/, '')
}

/**
 * 长抽取前确保图床权限就绪。已授权 / 该平台无跨域图床 / 未识别 → 直接返回（不弹）。
 * 未授权 → 先弹预说明框，等用户选择（继续=授权后继续；跳过=不授权直接继续，图退占位）。
 * best-effort：任何分支都不抛错、不阻断导出。
 */
async function primeImageAccess(p: DetectedPlatform): Promise<void> {
  const origins = IMAGE_HOSTS[p]
  try {
    if (!origins?.length || (await chrome.permissions.contains({ origins }))) return
  } catch {
    return
  }
  primePlatform.value = p
  primeHostsLabel.value = origins.map(prettyHost).join(', ')
  showImagePrime.value = true
  await new Promise<void>((resolve) => {
    primeResolve = resolve
  })
}

// 预说明框「允许并继续」：本次点击即新手势 → 在此调 request()（best-effort），再放行原导出流程。
async function confirmImagePrime(): Promise<void> {
  showImagePrime.value = false
  try {
    if (primePlatform.value) await ensureImageHostAccess(primePlatform.value)
  } catch {
    /* 拒绝/失败：图退占位，导出继续 */
  }
  primeResolve?.()
  primeResolve = null
}

// 预说明框「跳过图片」：不申请权限，直接继续（图退占位、文本正常）。
function skipImagePrime(): void {
  showImagePrime.value = false
  primeResolve?.()
  primeResolve = null
}

// 抽取当前页对话（确保 content script 就绪）；失败抛错并标记可上报诊断。
async function extractActive(): Promise<Conversation> {
  const tab = await activeTab()
  if (!tab?.id) throw new Error(t('common.noActiveTab'))
  // 长尾平台：先确保已授权该平台页面 host（核心平台直接通过）。未授权 → 在此用户手势内申请；拒绝则报引导。
  const granted = await ensurePlatformHostAccess(platform.value as DetectedPlatform)
  platformGranted.value = granted
  if (!granted) throw new Error(t('common.platformNotGranted', { platform: platformLabel(platform.value as DetectedPlatform) }))
  if (!(await ensureContentScript(tab.id))) {
    throw new Error(t('common.scriptNotReady'))
  }
  const extracted = await sendToTab(tab.id, { type: 'EXTRACT_CONVERSATION' })
  if (extracted.type !== 'CONVERSATION') {
    canDiagnose.value = true
    throw new Error(extracted.type === 'ERROR' ? extracted.message : t('popup.extractFailed'))
  }
  if (extracted.conversation.messages.length === 0) {
    canDiagnose.value = true
    throw new Error(t('popup.noMessages'))
  }
  return extracted.conversation
}

async function exportAll(): Promise<void> {
  if (busy.value) return
  busy.value = true
  status.value = ''
  error.value = false
  canDiagnose.value = false
  try {
    await primeImageAccess(platform.value as DetectedPlatform) // 长抽取前申请图床权限（先弹预说明）
    const conv = await extractActive()
    // 阿语 PDF 暂不支持（pdfmake 无法整形阿语）→ 友好拦截，建议 Word/Markdown。
    if (format.value === 'pdf' && conversationHasArabic(conv)) throw new Error(t('common.arabicPdfUnsupported'))
    const exported = await sendToBackground({ type: 'EXPORT', conversation: conv, format: format.value })
    if (exported.type !== 'EXPORTED') {
      throw new Error(exported.type === 'ERROR' ? exported.message : t('popup.exportFailed'))
    }
    status.value = t('popup.exportedMessages', { n: conv.messages.length, file: exported.filename })
  } catch (e) {
    error.value = true
    status.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

// 预览并编辑：抽取后存 storage → 打开预览页（可改文件名/标题/前言/时间戳/格式）。
async function previewAll(): Promise<void> {
  if (busy.value) return
  busy.value = true
  status.value = ''
  error.value = false
  canDiagnose.value = false
  try {
    await primeImageAccess(platform.value as DetectedPlatform) // 预览页后续导出会内联图 → 先申请图床权限
    const conv = await extractActive()
    await chrome.storage.local.set({ previewPayload: { conversation: conv, format: format.value } })
    await chrome.tabs.create({ url: chrome.runtime.getURL('src/preview/index.html') })
    window.close()
  } catch (e) {
    error.value = true
    status.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

// 导出到 Obsidian（本地优先，零 OAuth/联网）：obsidian://new URI 直接建笔记；超长对话降级下载 .md。
async function exportObsidian(): Promise<void> {
  if (busy.value) return
  busy.value = true
  status.value = ''
  error.value = false
  canDiagnose.value = false
  try {
    const conv = await extractActive()
    const md = serialize(conv, 'markdown').content
    const name = sanitizeFilename(conv.title)
    const uri = buildObsidianUri({ vault: obsidianVault.value, name, content: md })
    if (obsidianUriFits(uri)) {
      await chrome.tabs.create({ url: uri }) // 触发 obsidian:// 协议，在 Obsidian 里创建笔记
      status.value = t('obsidian.created')
      window.close()
      return
    }
    // 对话过长，content 超 URL 长度上限 → 用 Obsidian 剪贴板模式：正文放系统剪贴板，
    // obsidian://new?clipboard=true 让 Obsidian 从剪贴板取正文，绕过长度墙、仍直接进库。
    try {
      await navigator.clipboard.writeText(md)
      const clipUri = buildObsidianUri({ vault: obsidianVault.value, name, clipboard: true })
      await chrome.tabs.create({ url: clipUri })
      status.value = t('obsidian.createdFromClipboard')
      window.close()
    } catch {
      // 剪贴板写入失败（手势失效/权限）→ 最后降级下载 .md（放入 vault 同样可用）。
      const res = await sendToBackground({ type: 'EXPORT', conversation: conv, format: 'markdown' })
      if (res.type !== 'EXPORTED') throw new Error(res.type === 'ERROR' ? res.message : t('popup.exportFailed'))
      status.value = t('obsidian.savedAsFile', { file: res.filename })
    }
  } catch (e) {
    error.value = true
    status.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

// 导出到 Google Docs（M15，一键）：抽取 → SW 取 OAuth token → 离屏渲 docx → 上传 Drive 转 Google 文档。
async function exportGoogleDocs(): Promise<void> {
  if (busy.value) return
  busy.value = true
  status.value = t('gdocs.uploading')
  error.value = false
  canDiagnose.value = false
  try {
    await primeImageAccess(platform.value as DetectedPlatform) // docx 现内嵌图 → 先申请图床权限
    const conv = await extractActive()
    const res = await sendToBackground({ type: 'EXPORT_GDOCS', conversation: conv })
    if (res.type !== 'GDOCS_UPLOADED') throw new Error(res.type === 'ERROR' ? res.message : t('popup.exportFailed'))
    error.value = false
    status.value = `${t('gdocs.uploaded')} → ${res.url}`
  } catch (e) {
    error.value = true
    status.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

// 导出到 Notion（M14）：抽取 → SW 调 Notion API 建子页面写原生块。需先在设置里配 Token + 父页面。
async function exportNotion(): Promise<void> {
  if (busy.value) return
  if (!notionConfigured.value) {
    // 未配置 → 不报错，直接跳设置页引导填 Token + 父页面（按钮始终显示，可发现性更好）。
    error.value = false
    status.value = t('notion.notConfigured')
    openSettings()
    return
  }
  busy.value = true
  status.value = t('notion.exporting')
  error.value = false
  canDiagnose.value = false
  try {
    const conv = await extractActive()
    const res = await sendToBackground({ type: 'EXPORT_NOTION', conversation: conv })
    if (res.type !== 'NOTION_EXPORTED') throw new Error(res.type === 'ERROR' ? res.message : t('popup.exportFailed'))
    error.value = false
    status.value = `${t('notion.exported')} → ${res.url}`
  } catch (e) {
    error.value = true
    status.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

// 进入选择导出模式：确保 content script 就绪 → 通知其弹出页面右下角浮动面板 + checkbox → 关闭弹窗让用户勾选。
async function startSelection(): Promise<void> {
  if (busy.value) return
  status.value = ''
  error.value = false
  const tab = await activeTab()
  if (!tab?.id) {
    error.value = true
    status.value = t('common.noActiveTab')
    return
  }
  // 长尾平台：先确保已授权页面 host（核心平台直接通过）。拒绝 → 报引导、不进入选择模式。
  const granted = await ensurePlatformHostAccess(platform.value as DetectedPlatform)
  platformGranted.value = granted
  if (!granted) {
    error.value = true
    status.value = t('common.platformNotGranted', { platform: platformLabel(platform.value as DetectedPlatform) })
    return
  }
  if (!(await ensureContentScript(tab.id))) {
    error.value = true
    status.value = t('common.scriptNotReady')
    return
  }
  await primeImageAccess(detectPlatform(tab.url ?? '')) // 选中导出后续走 SW 内联图 → 先弹预说明再申请
  const res = await sendToTab(tab.id, { type: 'SET_SELECTION_MODE', on: true })
  if (res.type === 'SELECTION_MODE' && res.active) {
    window.close() // 关闭弹窗，用户在页面右下角浮动面板勾选并导出
  } else {
    error.value = true
    status.value = t('popup.selectionModeFailed')
  }
}

// 收集匿名诊断（无对话正文）→ 复制到剪贴板，失败则下载文件。返回 'copied'|'downloaded'|null（静默，不设 status）。
async function collectAndCopyDiagnostics(): Promise<'copied' | 'downloaded' | null> {
  const tab = await activeTab()
  if (!tab?.id) return null
  if (!(await ensureContentScript(tab.id))) return null
  const res = await sendToTab(tab.id, { type: 'COLLECT_DIAGNOSTICS' })
  if (res.type !== 'DIAGNOSTICS') return null
  try {
    await navigator.clipboard.writeText(res.snippet)
    return 'copied'
  } catch {
    const blob = new Blob([res.snippet], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'aichatsnapper-diagnostics.txt'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return 'downloaded'
  }
}

// 「复制诊断信息」按钮（抽取失败时显示）。
async function copyDiagnostics(): Promise<void> {
  const r = await collectAndCopyDiagnostics()
  error.value = r === null
  status.value = r === 'copied' ? t('popup.diagCopied') : r === 'downloaded' ? t('popup.diagDownloaded') : t('popup.collectDiagFailed')
}

// 反馈（导向官网表单；扩展零传输、不破隐私承诺）。
function suggestFeature(): void {
  void chrome.tabs.create({ url: buildFeedbackUrl('feature', { version: swVersion.value, platform: platform.value || undefined, locale: locale.value }) })
  window.close()
}
// 报告问题：在支持平台页 best-effort 复制匿名诊断到剪贴板（供用户在表单粘贴+自查），再开反馈页。
async function reportBug(): Promise<void> {
  if (canExport.value) {
    try {
      await collectAndCopyDiagnostics()
    } catch {
      /* 诊断 best-effort，失败不阻塞 */
    }
  }
  await chrome.tabs.create({ url: buildFeedbackUrl('bug', { version: swVersion.value, platform: platform.value || undefined, locale: locale.value }) })
  window.close()
}

onMounted(async () => {
  const s = await loadSettings()
  format.value = s.lastFormat
  notionConfigured.value = Boolean(s.notion.token && s.notion.parentPageId)
  obsidianVault.value = s.obsidianVault
  await probe()
})
</script>

<template>
  <div class="w-80 bg-neutral-900 text-neutral-100 p-4 font-sans">
    <h1 class="text-base font-semibold flex items-center gap-2">
      <span class="inline-block w-2.5 h-2.5 rounded-sm bg-orange-500"></span>
      AI Chat Snapper
    </h1>
    <p class="text-xs text-neutral-400 mt-0.5">v{{ swVersion }} · {{ t('common.tagline') }}</p>

    <div class="mt-3 rounded-lg bg-neutral-800 p-3 text-sm">
      <div class="flex justify-between items-center">
        <span class="text-neutral-400">{{ t('popup.currentPlatform') }}</span>
        <span class="font-medium">{{ platform ? platformLabel(platform) : t('popup.detecting') }}</span>
      </div>
      <div v-if="pageTitle" class="mt-1 text-xs text-neutral-500 truncate" :title="pageTitle">
        {{ pageTitle }}
      </div>
    </div>

    <!-- 长尾平台首次使用引导：未授权该平台页面 host → 解释 + 一键启用（核心 3 平台不显示）。 -->
    <div v-if="needsPlatformGrant" class="mt-2 rounded-lg border border-amber-600/50 bg-amber-600/10 p-3 text-xs">
      <p class="text-amber-300 leading-relaxed">{{ t('common.platformGrantNotice', { platform: currentPlatformLabel }) }}</p>
      <button
        class="mt-2 w-full rounded-md bg-amber-600 hover:bg-amber-500 transition py-1.5 text-xs font-medium text-white disabled:opacity-40"
        :disabled="busy"
        @click="grantPlatform"
      >
        {{ t('common.platformGrantBtn', { platform: currentPlatformLabel }) }}
      </button>
    </div>

    <p v-if="status" class="mt-2 text-xs" :class="error ? 'text-red-400' : 'text-amber-400'">
      {{ status }}
    </p>

    <button
      v-if="canDiagnose"
      class="mt-2 w-full rounded-md border border-neutral-700 py-1.5 text-xs text-neutral-300 hover:bg-neutral-800 transition"
      @click="copyDiagnostics"
    >
      {{ t('popup.copyDiagnostics') }}
    </button>

    <!-- ⬇ 下载文件组：格式选择器只作用于本组（导出/预览/选择导出落盘）。 -->
    <p class="mt-3 mb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-500">↓ {{ t('popup.groupDownload') }}</p>
    <div class="grid grid-cols-6 gap-1">
      <button
        v-for="f in FORMATS"
        :key="f.value"
        class="rounded-md py-1.5 text-xs font-medium transition"
        :class="format === f.value ? 'bg-orange-600 text-white' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'"
        :disabled="busy"
        @click="setFormat(f.value)"
      >
        {{ f.label }}
      </button>
    </div>

    <button
      class="mt-2 w-full rounded-lg bg-orange-600 hover:bg-orange-500 transition py-2 text-sm font-medium disabled:opacity-40 disabled:hover:bg-orange-600"
      :disabled="!canExport || busy"
      @click="exportAll"
    >
      {{ busy ? t('common.exporting') : t('popup.exportAll') }}
    </button>
    <button
      class="mt-2 w-full rounded-lg border border-orange-600/60 text-orange-400 hover:bg-orange-600/10 transition py-2 text-sm font-medium disabled:opacity-40"
      :disabled="!canExport || busy"
      @click="previewAll"
    >
      {{ t('popup.previewExport') }}
    </button>
    <button
      class="mt-2 w-full rounded-lg border border-orange-600/60 text-orange-400 hover:bg-orange-600/10 transition py-2 text-sm font-medium disabled:opacity-40"
      :disabled="!canExport || busy"
      @click="startSelection"
    >
      {{ t('popup.selectiveExport') }}
    </button>

    <!-- ↗ 直送应用组：各按钮用固定的原生格式（无视上面的格式选择器）→ 副标题明示，消除「跟随选择」错觉。 -->
    <p class="mt-3 mb-1 pt-2 border-t border-neutral-800 text-[10px] font-semibold uppercase tracking-wider text-neutral-500">↗ {{ t('popup.groupSend') }}</p>
    <button
      class="w-full rounded-lg border border-neutral-600 text-neutral-200 hover:bg-neutral-800 transition py-2 text-sm font-medium disabled:opacity-40"
      :disabled="!canExport || busy"
      @click="exportNotion"
    >
      {{ t('notion.exportTo') }}<span class="font-normal text-neutral-400"> · {{ t('popup.fmtBlocks') }}</span>
    </button>
    <button
      class="mt-2 w-full rounded-lg border border-neutral-600 text-neutral-200 hover:bg-neutral-800 transition py-2 text-sm font-medium disabled:opacity-40"
      :disabled="!canExport || busy"
      @click="exportObsidian"
    >
      {{ t('obsidian.exportTo') }}<span class="font-normal text-neutral-400"> · Markdown</span>
    </button>
    <button
      v-if="SHOW_GDOCS"
      class="mt-2 w-full rounded-lg border border-neutral-600 text-neutral-200 hover:bg-neutral-800 transition py-2 text-sm font-medium disabled:opacity-40"
      :disabled="!canExport || busy"
      @click="exportGoogleDocs"
    >
      {{ t('gdocs.exportTo') }}<span class="font-normal text-neutral-400"> · Word → Doc</span>
    </button>
    <div class="mt-2 flex items-center justify-between text-xs">
      <button class="text-neutral-400 hover:text-neutral-200 transition disabled:opacity-40" :disabled="busy" @click="probe">
        {{ t('common.redetect') }}
      </button>
      <button class="text-neutral-400 hover:text-neutral-200 transition" @click="openSettings">{{ t('common.settings') }}</button>
    </div>
    <div class="mt-2 pt-2 border-t border-neutral-800 flex items-center justify-center gap-3 text-xs text-neutral-500">
      <button class="hover:text-neutral-300 transition" @click="suggestFeature">{{ t('feedback.suggest') }}</button>
      <span>·</span>
      <button class="hover:text-neutral-300 transition" @click="reportBug">{{ t('feedback.reportBug') }}</button>
    </div>

    <!-- 图床权限预说明（在 Chrome「读取并更改…」提示前先解释；拒绝只影响图片不影响文本） -->
    <div v-if="showImagePrime" class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div class="w-full max-w-xs rounded-lg bg-neutral-800 p-4 shadow-xl">
        <h2 class="text-sm font-semibold text-neutral-100">{{ t('popup.imagePermTitle') }}</h2>
        <p class="mt-2 text-xs leading-relaxed text-neutral-300">
          {{ t('popup.imagePermBody', { hosts: primeHostsLabel }) }}
        </p>
        <div class="mt-4 flex flex-col gap-2">
          <button
            class="w-full rounded-md bg-orange-600 hover:bg-orange-500 transition py-1.5 text-xs font-medium text-white"
            @click="confirmImagePrime"
          >
            {{ t('popup.imagePermContinue') }}
          </button>
          <button
            class="w-full rounded-md border border-neutral-600 text-neutral-300 hover:bg-neutral-700 transition py-1.5 text-xs"
            @click="skipImagePrime"
          >
            {{ t('popup.imagePermSkip') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
