<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Conversation } from '@/shared/conversation'
import type { ExportFormat } from '@/shared/serializers'
import type { MarginPreset, PageSize, PdfTheme } from '@/shared/pdf/doc-definition'
import { buildNameBase, loadSettings, saveSettings, TEMPLATE_VARS, type Settings } from '@/shared/settings'
import { SUPPORTED_LOCALES, applyLocaleSetting, type LocaleCode } from '@/shared/i18n'
import { sendToBackground } from '@/shared/messages'
import { parsePageId } from '@/shared/notion/client'
import { buildFeedbackUrl } from '@/shared/feedback'

const { t, locale: uiLocale } = useI18n()

function openFeedback(type: 'feature' | 'bug'): void {
  void chrome.tabs.create({ url: buildFeedbackUrl(type, { locale: String(uiLocale.value) }) })
}

const FORMATS: { value: ExportFormat; label: string; ext: string }[] = [
  { value: 'pdf', label: 'PDF', ext: 'pdf' },
  { value: 'docx', label: 'Word', ext: 'docx' },
  { value: 'image', label: 'PNG', ext: 'png' },
  { value: 'markdown', label: 'Markdown', ext: 'md' },
  { value: 'txt', label: 'TXT', ext: 'txt' },
  { value: 'json', label: 'JSON', ext: 'json' },
]

const filenameTemplate = ref('{title}')
const lastFormat = ref<ExportFormat>('pdf')
const subdir = ref('AIChatSnapper')
const includeThinking = ref(false)
const locale = ref<'auto' | LocaleCode>('auto')
// PDF 高度自定义（M10）
const pdfPageSize = ref<PageSize>('A4')
const pdfMargin = ref<MarginPreset>('normal')
const pdfFontSize = ref(10)
const pdfTheme = ref<PdfTheme>('light')
const pdfToc = ref(false)
const pdfHeaderMeta = ref(true)
// Notion（M14）
const notionSection = ref<HTMLElement | null>(null) // 跳转高亮用：滚动锚点
const highlightNotion = ref(false) // 从 popup 未配置跳来时高亮红框 + 顶部提示
const notionToken = ref('')
const notionParentId = ref('')
const notionParentTitle = ref('')
const notionPages = ref<{ id: string; title: string }[]>([])
const notionManual = ref('')
const notionStatus = ref('')
const notionError = ref(false)
const notionBusy = ref(false)
const obsidianVault = ref('')
const saved = ref(false)
const loaded = ref(false)

const PAGE_SIZES: { value: PageSize; label: string }[] = [
  { value: 'A4', label: 'A4' },
  { value: 'LETTER', label: 'Letter' },
]
const margins = computed<{ value: MarginPreset; label: string }[]>(() => [
  { value: 'narrow', label: t('options.marginNarrow') },
  { value: 'normal', label: t('options.marginNormal') },
  { value: 'wide', label: t('options.marginWide') },
])
const themes = computed<{ value: PdfTheme; label: string }[]>(() => [
  { value: 'light', label: t('options.themeLight') },
  { value: 'dark', label: t('options.themeDark') },
])
const LOCALES = SUPPORTED_LOCALES
let saveTimer: ReturnType<typeof setTimeout> | undefined
let templateInput: HTMLInputElement | null = null

// 预览用示例对话（capturedAt 取当前，仅供展示 {date}/{time} 效果）。
// 标题随界面语言本地化（computed 依赖 t → 切语言即更新），url 用拉丁示例避免文件名混入中文。
const sample = computed<Conversation>(() => ({
  schemaVersion: 1,
  platform: 'chatgpt',
  title: t('options.sampleTitle'),
  url: 'https://chatgpt.com/c/example',
  capturedAt: new Date().toISOString(),
  messages: [],
}))

const preview = computed(() => {
  const { subdir: sd, base } = buildNameBase(sample.value, {
    filenameTemplate: filenameTemplate.value,
    subdir: subdir.value,
  })
  const ext = FORMATS.find((f) => f.value === lastFormat.value)?.ext ?? 'pdf'
  return `${sd}/${base}.${ext}`
})

onMounted(async () => {
  const s = await loadSettings()
  filenameTemplate.value = s.filenameTemplate
  lastFormat.value = s.lastFormat
  subdir.value = s.subdir
  includeThinking.value = s.includeThinking
  pdfPageSize.value = s.pdf.pageSize
  pdfMargin.value = s.pdf.margin
  pdfFontSize.value = s.pdf.fontSize
  pdfTheme.value = s.pdf.theme
  pdfToc.value = s.pdf.toc
  pdfHeaderMeta.value = s.pdf.headerMeta
  locale.value = s.locale
  notionToken.value = s.notion.token
  notionParentId.value = s.notion.parentPageId
  notionParentTitle.value = s.notion.parentTitle
  obsidianVault.value = s.obsidianVault
  loaded.value = true

  // 从 popup「导出到 Notion」但未配置时跳来：?focus=notion → 滚动到 Notion 区块 + 高亮红框 + 顶部提示，
  // 否则用户停在页顶不知所措。等 DOM 渲染后再滚（loaded 切 true 后 section 才出现）。
  if (new URLSearchParams(location.search).get('focus') === 'notion') {
    highlightNotion.value = true
    await nextTick()
    notionSection.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    // 几秒后淡出红框（提示已达成，不长期干扰）。
    setTimeout(() => (highlightNotion.value = false), 6000)
  }
})

async function testNotion(): Promise<void> {
  notionBusy.value = true
  notionStatus.value = ''
  notionError.value = false
  const res = await sendToBackground({ type: 'NOTION_TEST', token: notionToken.value.trim() })
  notionBusy.value = false
  if (res.type === 'NOTION_OK') notionStatus.value = t('notion.connected', { name: res.name })
  else {
    notionError.value = true
    notionStatus.value = res.type === 'ERROR' ? res.message : 'failed'
  }
}
async function loadNotionPages(): Promise<void> {
  notionBusy.value = true
  notionStatus.value = ''
  notionError.value = false
  const res = await sendToBackground({ type: 'NOTION_SEARCH', token: notionToken.value.trim() })
  notionBusy.value = false
  if (res.type === 'NOTION_PAGES') notionPages.value = res.pages
  else {
    notionError.value = true
    notionStatus.value = res.type === 'ERROR' ? res.message : 'failed'
  }
}
function pickPage(e: Event): void {
  const id = (e.target as HTMLSelectElement).value
  const p = notionPages.value.find((x) => x.id === id)
  if (p) {
    notionParentId.value = p.id
    notionParentTitle.value = p.title
  }
}
function applyManualParent(): void {
  const id = parsePageId(notionManual.value.trim())
  if (id) {
    notionParentId.value = id
    notionParentTitle.value = notionManual.value.trim().slice(0, 40)
    notionStatus.value = ''
    notionError.value = false
  } else {
    notionError.value = true
    notionStatus.value = '无法从输入中解析页面 ID'
  }
}

// 语言改变即时生效（不等防抖），让设置页本身立即切换语言/方向。
watch(locale, (l) => {
  if (loaded.value) applyLocaleSetting(l)
})

// 加载完成后任意改动自动保存（防抖），显示「已保存」。
watch(
  [filenameTemplate, lastFormat, subdir, includeThinking, locale, pdfPageSize, pdfMargin, pdfFontSize, pdfTheme, pdfToc, pdfHeaderMeta, notionToken, notionParentId, notionParentTitle, obsidianVault],
  () => {
    if (!loaded.value) return
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(async () => {
      const patch: Partial<Settings> = {
        filenameTemplate: filenameTemplate.value.trim() || '{title}',
        lastFormat: lastFormat.value,
        subdir: subdir.value.trim() || 'AIChatSnapper',
        includeThinking: includeThinking.value,
        locale: locale.value,
        pdf: {
          pageSize: pdfPageSize.value,
          margin: pdfMargin.value,
          fontSize: Math.min(16, Math.max(8, Math.round(pdfFontSize.value) || 10)),
          theme: pdfTheme.value,
          toc: pdfToc.value,
          headerMeta: pdfHeaderMeta.value,
        },
        notion: {
          token: notionToken.value.trim(),
          parentPageId: notionParentId.value.trim(),
          parentTitle: notionParentTitle.value,
        },
        obsidianVault: obsidianVault.value.trim(),
      }
      await saveSettings(patch)
      saved.value = true
      setTimeout(() => (saved.value = false), 1500)
    }, 300)
  },
)

function insertVar(v: string): void {
  const el = templateInput
  if (!el) {
    filenameTemplate.value += v
    return
  }
  const start = el.selectionStart ?? filenameTemplate.value.length
  const end = el.selectionEnd ?? start
  filenameTemplate.value = filenameTemplate.value.slice(0, start) + v + filenameTemplate.value.slice(end)
  // 光标移到插入变量之后
  requestAnimationFrame(() => {
    el.focus()
    el.selectionStart = el.selectionEnd = start + v.length
  })
}

function resetDefaults(): void {
  filenameTemplate.value = '{title}'
  lastFormat.value = 'pdf'
  subdir.value = 'AIChatSnapper'
  includeThinking.value = false
  locale.value = 'auto'
  pdfPageSize.value = 'A4'
  pdfMargin.value = 'normal'
  pdfFontSize.value = 10
  pdfTheme.value = 'light'
  pdfToc.value = false
  pdfHeaderMeta.value = true
  obsidianVault.value = ''
}
</script>

<template>
  <div class="min-h-screen bg-neutral-50 text-neutral-800 py-10 px-4">
    <div class="max-w-xl mx-auto">
      <header class="flex items-center gap-2 mb-6">
        <span class="inline-block w-3 h-3 rounded-sm bg-orange-500"></span>
        <h1 class="text-xl font-semibold">AI Chat Snapper · {{ t('options.title') }}</h1>
        <span v-if="saved" class="ms-auto text-xs text-green-600">{{ t('options.saved') }} ✓</span>
      </header>

      <section class="bg-white rounded-xl border border-neutral-200 p-5 mb-4">
        <h2 class="text-sm font-semibold mb-2">{{ t('options.language') }}</h2>
        <select
          v-model="locale"
          class="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400"
        >
          <option value="auto">{{ t('options.languageAuto') }}</option>
          <option v-for="l in LOCALES" :key="l.code" :value="l.code">{{ l.nativeName }}</option>
        </select>
      </section>

      <section class="bg-white rounded-xl border border-neutral-200 p-5 mb-4">
        <h2 class="text-sm font-semibold mb-1">{{ t('options.filenameTemplate') }}</h2>
        <p class="text-xs text-neutral-500 mb-3">{{ t('options.filenameTemplateHint') }}</p>
        <input
          ref="templateInput"
          v-model="filenameTemplate"
          type="text"
          class="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
          placeholder="{title}"
        />
        <div class="flex flex-wrap gap-1.5 mt-2">
          <button
            v-for="v in TEMPLATE_VARS"
            :key="v"
            class="rounded-md bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-mono px-2 py-1 transition"
            @click="insertVar(v)"
          >
            {{ v }}
          </button>
        </div>
        <p class="text-xs text-neutral-500 mt-3">
          {{ t('options.previewLabel') }}：<code class="text-orange-600 break-all">{{ preview }}</code>
        </p>
      </section>

      <section class="bg-white rounded-xl border border-neutral-200 p-5 mb-4">
        <h2 class="text-sm font-semibold mb-3">{{ t('options.defaultFormat') }}</h2>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="f in FORMATS"
            :key="f.value"
            class="rounded-lg px-3 py-1.5 text-sm font-medium transition border"
            :class="lastFormat === f.value ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-neutral-600 border-neutral-300 hover:bg-neutral-50'"
            @click="lastFormat = f.value"
          >
            {{ f.label }}
          </button>
        </div>
      </section>

      <section class="bg-white rounded-xl border border-neutral-200 p-5 mb-4">
        <h2 class="text-sm font-semibold mb-1">{{ t('options.subdir') }}</h2>
        <p class="text-xs text-neutral-500 mb-3">{{ t('options.subdirHint') }}</p>
        <input
          v-model="subdir"
          type="text"
          class="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
          placeholder="AIChatSnapper"
        />
      </section>

      <section class="bg-white rounded-xl border border-neutral-200 p-5 mb-4">
        <h2 class="text-sm font-semibold mb-3">{{ t('options.pdfCustom') }}</h2>
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-xs text-neutral-600">{{ t('options.pageSize') }}</span>
            <div class="flex gap-1.5">
              <button
                v-for="p in PAGE_SIZES"
                :key="p.value"
                class="rounded-md px-3 py-1 text-xs font-medium border transition"
                :class="pdfPageSize === p.value ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-neutral-600 border-neutral-300 hover:bg-neutral-50'"
                @click="pdfPageSize = p.value"
              >
                {{ p.label }}
              </button>
            </div>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-xs text-neutral-600">{{ t('options.margin') }}</span>
            <div class="flex gap-1.5">
              <button
                v-for="m in margins"
                :key="m.value"
                class="rounded-md px-3 py-1 text-xs font-medium border transition"
                :class="pdfMargin === m.value ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-neutral-600 border-neutral-300 hover:bg-neutral-50'"
                @click="pdfMargin = m.value"
              >
                {{ m.label }}
              </button>
            </div>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-xs text-neutral-600">{{ t('options.theme') }}</span>
            <div class="flex gap-1.5">
              <button
                v-for="th in themes"
                :key="th.value"
                class="rounded-md px-3 py-1 text-xs font-medium border transition"
                :class="pdfTheme === th.value ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-neutral-600 border-neutral-300 hover:bg-neutral-50'"
                @click="pdfTheme = th.value"
              >
                {{ th.label }}
              </button>
            </div>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-xs text-neutral-600">{{ t('options.fontSize') }} {{ pdfFontSize }}pt</span>
            <input v-model.number="pdfFontSize" type="range" min="8" max="16" step="1" class="w-40 accent-orange-600" />
          </div>
          <label class="flex items-center gap-2 cursor-pointer">
            <input v-model="pdfToc" type="checkbox" class="w-4 h-4 accent-orange-600" />
            <span class="text-xs text-neutral-700">{{ t('options.toc') }}</span>
          </label>
          <label class="flex items-center gap-2 cursor-pointer">
            <input v-model="pdfHeaderMeta" type="checkbox" class="w-4 h-4 accent-orange-600" />
            <span class="text-xs text-neutral-700">{{ t('options.headerMeta') }}</span>
          </label>
        </div>
      </section>

      <section class="bg-white rounded-xl border border-neutral-200 p-5 mb-4">
        <label class="flex items-start gap-3 cursor-pointer">
          <input v-model="includeThinking" type="checkbox" class="mt-0.5 w-4 h-4 accent-orange-600" />
          <span>
            <span class="text-sm font-semibold">{{ t('options.includeThinking') }}</span>
            <span class="block text-xs text-neutral-500 mt-0.5">{{ t('options.includeThinkingHint') }}</span>
          </span>
        </label>
      </section>

      <section
        ref="notionSection"
        class="bg-white rounded-xl border p-5 mb-4 transition-all duration-300"
        :class="highlightNotion ? 'border-red-500 ring-2 ring-red-400 ring-offset-2' : 'border-neutral-200'"
      >
        <h2 class="text-sm font-semibold mb-1">{{ t('notion.title') }}</h2>
        <p v-if="highlightNotion" class="mb-3 rounded-md bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
          {{ t('notion.setupPrompt') }}
        </p>
        <p class="text-xs text-neutral-500 mb-3">{{ t('notion.tokenHint') }}</p>
        <label class="block">
          <span class="text-xs text-neutral-600">{{ t('notion.tokenLabel') }}</span>
          <input
            v-model="notionToken"
            type="password"
            autocomplete="off"
            placeholder="ntn_…"
            class="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
        </label>
        <div class="mt-2 flex items-center gap-2">
          <button
            class="rounded-md border border-neutral-300 px-3 py-1.5 text-xs font-medium hover:bg-neutral-50 transition disabled:opacity-40"
            :disabled="notionBusy || !notionToken.trim()"
            @click="testNotion"
          >
            {{ t('notion.test') }}
          </button>
          <button
            class="rounded-md border border-neutral-300 px-3 py-1.5 text-xs font-medium hover:bg-neutral-50 transition disabled:opacity-40"
            :disabled="notionBusy || !notionToken.trim()"
            @click="loadNotionPages"
          >
            {{ t('notion.loadPages') }}
          </button>
        </div>

        <div class="mt-3">
          <span class="text-xs text-neutral-600">{{ t('notion.parentLabel') }}</span>
          <select
            v-if="notionPages.length"
            class="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400"
            :value="notionParentId"
            @change="pickPage"
          >
            <option value="" disabled>—</option>
            <option v-for="p in notionPages" :key="p.id" :value="p.id">{{ p.title }}</option>
          </select>
          <div class="mt-1 flex items-center gap-1">
            <input
              v-model="notionManual"
              type="text"
              :placeholder="t('notion.parentManual')"
              class="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              @blur="applyManualParent"
            />
          </div>
          <p v-if="notionParentTitle" class="mt-1 text-xs text-green-600">{{ t('notion.parentSet', { title: notionParentTitle }) }}</p>
        </div>

        <p v-if="notionStatus" class="mt-2 text-xs" :class="notionError ? 'text-red-500' : 'text-green-600'">{{ notionStatus }}</p>
      </section>

      <section class="bg-white rounded-xl border border-neutral-200 p-5 mb-4">
        <h2 class="text-sm font-semibold mb-1">{{ t('obsidian.vaultLabel') }}</h2>
        <p class="text-xs text-neutral-500 mb-3">{{ t('obsidian.vaultHint') }}</p>
        <input
          v-model="obsidianVault"
          type="text"
          placeholder="My Vault"
          class="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
        />
      </section>

      <section class="bg-white rounded-xl border border-neutral-200 p-5 mb-4">
        <h2 class="text-sm font-semibold mb-1">{{ t('feedback.title') }}</h2>
        <p class="text-xs text-neutral-500 mb-3">{{ t('feedback.hint') }}</p>
        <div class="flex flex-wrap gap-2">
          <button
            class="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium hover:bg-neutral-50 transition"
            @click="openFeedback('feature')"
          >
            {{ t('feedback.suggest') }}
          </button>
          <button
            class="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium hover:bg-neutral-50 transition"
            @click="openFeedback('bug')"
          >
            {{ t('feedback.reportBug') }}
          </button>
        </div>
      </section>

      <button class="text-xs text-neutral-500 hover:text-neutral-700 transition" @click="resetDefaults">
        {{ t('options.resetDefaults') }}
      </button>
    </div>
  </div>
</template>
