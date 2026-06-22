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
import { ensureMediaAccess, hasMediaAccess, mediaHostLabels } from '@/shared/permissions'

const { t, locale } = useI18n()

const swVersion = ref('…')
const platform = ref<DetectedPlatform | ''>('')
const pageTitle = ref('')
const status = ref('')
const error = ref(false)
const busy = ref(false)
// 抽取失败时允许用户上报匿名诊断信息（帮助定位平台改版导致的选择器失效）。
const canDiagnose = ref(false)
// 当前平台「媒体访问」（图床 + 长尾页面 host）是否已全部授权。未授权 → 显示「启用图片」引导横幅。
// ⚠ 这只影响图片嵌入（best-effort）；文本/导出本身只靠 activeTab，从不因此被拦。
const mediaGranted = ref(true)
const mediaDismissed = ref(false) // 用户本次忽略横幅（不再唠叨）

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
function openSettings(focus?: string): void {
  // 无 focus → 标准打开设置页。带 focus（如 'notion'）→ chrome.runtime.openOptionsPage 不支持传 query，
  // 故用 tabs.create 打开带 ?focus= 的设置页 URL，让设置页滚动到对应区块并高亮（引导未配置的用户）。
  if (focus) {
    chrome.tabs.create({ url: chrome.runtime.getURL(`src/options/index.html?focus=${focus}`) })
  } else {
    chrome.runtime.openOptionsPage()
  }
}

// 导出历史 / 跨平台合并（1.5）：独立全屏页，列出历史、多选合并导出。任意页都可开（不依赖当前平台）。
function openHistory(): void {
  void chrome.tabs.create({ url: chrome.runtime.getURL('src/history/index.html') })
}

// 多平台统一适配。
const SUPPORTED: DetectedPlatform[] = ['chatgpt', 'claude', 'gemini', 'deepseek', 'grok', 'perplexity', 'doubao', 'kimi', 'mistral', 'qwen']
const canExport = computed(() => SUPPORTED.includes(platform.value as DetectedPlatform))
// 在已支持平台、媒体访问未授权、且本次未忽略 → 显示「启用图片嵌入」引导横幅（可选、不阻断导出）。
const needsMediaGrant = computed(() => canExport.value && !mediaGranted.value && !mediaDismissed.value)
const currentPlatformLabel = computed(() => platformLabel((platform.value || 'unknown') as DetectedPlatform))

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
  // 查媒体访问（图床 + 长尾页面 host）是否已授权，决定是否显示「启用图片」引导；无图床项的平台恒 true。
  mediaGranted.value = await hasMediaAccess(platform.value)
  if (platform.value === 'unknown') status.value = t('popup.notSupportedPage')
}

// 「启用图片嵌入」预说明框（permission priming）：图片资源(图床+长尾页面host)是 optional 权限，
// 申请会弹 Chrome「读取并更改…」框并【关闭 popup】。故【绝不在导出流程中途申请】——否则正在进行的导出
// 会随 popup 关闭丢失（用户实测「授权完没反应」）。改由横幅触发本框、作为【独立动作】申请；授权后 popup
// 可能被关，重开即生效，之后导出自动带图。拒绝/忽略只影响图片(退占位)，文本与导出（靠 activeTab）始终正常。
const showImagePrime = ref(false)
const primeHostsLabel = ref('')

// 横幅「启用图片」点击 → 弹预说明框（解释为何需要这些域）。
function openMediaPrime(): void {
  if (!platform.value) return
  primeHostsLabel.value = mediaHostLabels(platform.value as DetectedPlatform).join(', ')
  showImagePrime.value = true
}

// 预说明框「允许」：本次点击即手势 → 申请媒体访问（会弹 Chrome 框，可能关 popup；重开即生效）。
async function confirmImagePrime(): Promise<void> {
  showImagePrime.value = false
  const ok = await ensureMediaAccess(platform.value as DetectedPlatform)
  mediaGranted.value = ok // popup 若未被关：更新状态 → 横幅隐藏
}

// 预说明框「跳过」：本次忽略横幅（图退占位、文本与导出正常）。
function skipImagePrime(): void {
  showImagePrime.value = false
  mediaDismissed.value = true
}

// 抽取当前页对话（确保 content script 就绪）；失败抛错并标记可上报诊断。
async function extractActive(): Promise<Conversation> {
  const tab = await activeTab()
  if (!tab?.id) throw new Error(t('common.noActiveTab'))
  // 抽取只需 activeTab（点开扩展即授予当前标签）：ensureContentScript 用 executeScript 注入即可——
  // 核心 3 平台 + 长尾 7 平台都走这条，无需任何 optional 权限。图片嵌入的权限是另一回事（横幅独立申请）。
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
    // 未配置 → 不报错，跳设置页并聚焦 Notion 区块（滚动+高亮+提示），引导填 Token + 父页面。
    error.value = false
    status.value = t('notion.notConfigured')
    openSettings('notion')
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
  // 抽取/注入只需 activeTab（核心 + 长尾都走这条），无需 optional 权限。图片嵌入权限由横幅独立申请。
  if (!(await ensureContentScript(tab.id))) {
    error.value = true
    status.value = t('common.scriptNotReady')
    return
  }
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

    <!-- 「启用图片嵌入」可选引导：当前平台图片资源未授权时显示（不阻断导出；授权弹框会关 popup，重开即生效）。 -->
    <div v-if="needsMediaGrant" class="mt-2 rounded-lg border border-amber-600/50 bg-amber-600/10 p-3 text-xs">
      <p class="text-amber-300 leading-relaxed">{{ t('common.platformGrantNotice', { platform: currentPlatformLabel }) }}</p>
      <div class="mt-2 flex gap-2">
        <button
          class="flex-1 rounded-md bg-amber-600 hover:bg-amber-500 transition py-1.5 text-xs font-medium text-white disabled:opacity-40"
          :disabled="busy"
          @click="openMediaPrime"
        >
          {{ t('common.platformGrantBtn', { platform: currentPlatformLabel }) }}
        </button>
        <button
          class="rounded-md border border-neutral-600 text-neutral-300 hover:bg-neutral-700 transition py-1.5 px-3 text-xs"
          @click="mediaDismissed = true"
        >
          {{ t('common.platformGrantSkip') }}
        </button>
      </div>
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
    <button
      class="mt-2 w-full rounded-lg border border-neutral-600 text-neutral-200 hover:bg-neutral-800 transition py-2 text-sm font-medium"
      @click="openHistory"
    >
      {{ t('history.openButton') }}
    </button>
    <div class="mt-2 flex items-center justify-between text-xs">
      <button class="text-neutral-400 hover:text-neutral-200 transition disabled:opacity-40" :disabled="busy" @click="probe">
        {{ t('common.redetect') }}
      </button>
      <button class="text-neutral-400 hover:text-neutral-200 transition" @click="openSettings()">{{ t('common.settings') }}</button>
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
