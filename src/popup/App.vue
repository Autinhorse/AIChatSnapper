<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { sendToBackground, sendToTab, detectPlatform } from '@/shared/messages'
import type { DetectedPlatform } from '@/shared/messages'
import type { ExportFormat } from '@/shared/serializers'
import type { Conversation } from '@/shared/conversation'
import { loadSettings, saveSettings } from '@/shared/settings'

const swVersion = ref('…')
const platform = ref<DetectedPlatform | ''>('')
const pageTitle = ref('')
const status = ref('')
const error = ref(false)
const busy = ref(false)
// 抽取失败时允许用户上报匿名诊断信息（帮助定位平台改版导致的选择器失效）。
const canDiagnose = ref(false)

const PLATFORM_LABEL: Record<DetectedPlatform, string> = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
  unknown: '未识别平台',
}

// PDF(M5) / Word(M6) / Markdown / TXT / JSON。M8 接入「记住上次格式」与设置页。
const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: 'pdf', label: 'PDF' },
  { value: 'docx', label: 'Word' },
  { value: 'markdown', label: 'MD' },
  { value: 'txt', label: 'TXT' },
  { value: 'json', label: 'JSON' },
]
const format = ref<ExportFormat>('pdf')

// 记忆上次格式（M8）：选择即存，下次打开恢复。
async function setFormat(f: ExportFormat): Promise<void> {
  format.value = f
  await saveSettings({ lastFormat: f })
}
function openSettings(): void {
  chrome.runtime.openOptionsPage()
}

// 三大平台统一适配。
const SUPPORTED: DetectedPlatform[] = ['chatgpt', 'claude', 'gemini']
const canExport = computed(() => SUPPORTED.includes(platform.value as DetectedPlatform))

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
    status.value = '无活动标签页'
    return
  }
  // 平台判定纯靠 URL——不依赖 content script，扩展更新后无需刷新即可正确识别。
  // 是否已注入（能否抽取）留到导出时按需处理（ensureContentScript）。
  platform.value = detectPlatform(tab.url ?? '')
  pageTitle.value = tab.title ?? ''
  if (platform.value === 'unknown') status.value = '当前不是受支持的 AI 平台页面'
}

// 抽取当前页对话（确保 content script 就绪）；失败抛错并标记可上报诊断。
async function extractActive(): Promise<Conversation> {
  const tab = await activeTab()
  if (!tab?.id) throw new Error('无活动标签页')
  if (!(await ensureContentScript(tab.id))) {
    throw new Error('页面脚本未就绪（可能是受限页面或刚更新扩展），请刷新页面后重试')
  }
  const extracted = await sendToTab(tab.id, { type: 'EXTRACT_CONVERSATION' })
  if (extracted.type !== 'CONVERSATION') {
    canDiagnose.value = true
    throw new Error(extracted.type === 'ERROR' ? extracted.message : '抽取失败')
  }
  if (extracted.conversation.messages.length === 0) {
    canDiagnose.value = true
    throw new Error('未找到对话消息（可能是平台改版导致解析失效）')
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
    const exported = await sendToBackground({ type: 'EXPORT', conversation: conv, format: format.value })
    if (exported.type !== 'EXPORTED') {
      throw new Error(exported.type === 'ERROR' ? exported.message : '导出失败')
    }
    status.value = `已导出 ${conv.messages.length} 条消息 → ${exported.filename}`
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

// 进入选择导出模式：确保 content script 就绪 → 通知其弹出页面右下角浮动面板 + checkbox → 关闭弹窗让用户勾选。
async function startSelection(): Promise<void> {
  if (busy.value) return
  status.value = ''
  error.value = false
  const tab = await activeTab()
  if (!tab?.id) {
    error.value = true
    status.value = '无活动标签页'
    return
  }
  if (!(await ensureContentScript(tab.id))) {
    error.value = true
    status.value = '页面脚本未就绪，请刷新页面后重试'
    return
  }
  const res = await sendToTab(tab.id, { type: 'SET_SELECTION_MODE', on: true })
  if (res.type === 'SELECTION_MODE' && res.active) {
    window.close() // 关闭弹窗，用户在页面右下角浮动面板勾选并导出
  } else {
    error.value = true
    status.value = '无法进入选择模式'
  }
}

// 收集匿名诊断信息（无对话正文）→ 复制到剪贴板，失败则下载文件。供用户手动反馈。
async function copyDiagnostics(): Promise<void> {
  const tab = await activeTab()
  if (!tab?.id) return
  const tabId = tab.id
  if (!(await ensureContentScript(tabId))) {
    error.value = true
    status.value = '页面脚本未就绪，请刷新页面后重试'
    return
  }
  const res = await sendToTab(tabId, { type: 'COLLECT_DIAGNOSTICS' })
  if (res.type !== 'DIAGNOSTICS') {
    error.value = true
    status.value = '收集诊断信息失败'
    return
  }
  try {
    await navigator.clipboard.writeText(res.snippet)
    error.value = false
    status.value = '诊断信息（已匿名、无对话正文）已复制，请粘贴反馈给我们'
  } catch {
    const blob = new Blob([res.snippet], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'aichatsnapper-diagnostics.txt'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    error.value = false
    status.value = '已下载诊断文件（已匿名、无对话正文）'
  }
}

onMounted(async () => {
  const s = await loadSettings()
  format.value = s.lastFormat
  await probe()
})
</script>

<template>
  <div class="w-80 bg-neutral-900 text-neutral-100 p-4 font-sans">
    <h1 class="text-base font-semibold flex items-center gap-2">
      <span class="inline-block w-2.5 h-2.5 rounded-sm bg-orange-500"></span>
      AI Chat Snapper
    </h1>
    <p class="text-xs text-neutral-400 mt-0.5">v{{ swVersion }} · 离线优先的 AI 对话导出</p>

    <div class="mt-3 rounded-lg bg-neutral-800 p-3 text-sm">
      <div class="flex justify-between items-center">
        <span class="text-neutral-400">当前平台</span>
        <span class="font-medium">{{ platform ? PLATFORM_LABEL[platform] : '检测中…' }}</span>
      </div>
      <div v-if="pageTitle" class="mt-1 text-xs text-neutral-500 truncate" :title="pageTitle">
        {{ pageTitle }}
      </div>
    </div>

    <p v-if="status" class="mt-2 text-xs" :class="error ? 'text-red-400' : 'text-amber-400'">
      {{ status }}
    </p>

    <button
      v-if="canDiagnose"
      class="mt-2 w-full rounded-md border border-neutral-700 py-1.5 text-xs text-neutral-300 hover:bg-neutral-800 transition"
      title="生成匿名结构片段（不含任何对话正文），供你手动反馈帮助我们修复"
      @click="copyDiagnostics"
    >
      复制诊断信息帮助改进（已匿名）
    </button>

    <div class="mt-3 grid grid-cols-5 gap-1">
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
      {{ busy ? '导出中…' : '一键导出全部对话' }}
    </button>
    <button
      class="mt-2 w-full rounded-lg border border-orange-600/60 text-orange-400 hover:bg-orange-600/10 transition py-2 text-sm font-medium disabled:opacity-40"
      :disabled="!canExport || busy"
      title="打开预览页：可改文件名/标题/前言/时间戳，确认后导出"
      @click="previewAll"
    >
      预览并编辑后导出
    </button>
    <button
      class="mt-2 w-full rounded-lg border border-orange-600/60 text-orange-400 hover:bg-orange-600/10 transition py-2 text-sm font-medium disabled:opacity-40"
      :disabled="!canExport || busy"
      title="在页面上勾选要导出的消息（支持 Shift 范围选），右下角浮动面板里选格式并导出"
      @click="startSelection"
    >
      选择导出（勾选部分消息）
    </button>
    <div class="mt-2 flex items-center justify-between text-xs">
      <button class="text-neutral-400 hover:text-neutral-200 transition disabled:opacity-40" :disabled="busy" @click="probe">
        重新检测
      </button>
      <button class="text-neutral-400 hover:text-neutral-200 transition" @click="openSettings">设置</button>
    </div>
  </div>
</template>
