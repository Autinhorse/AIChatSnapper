<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Conversation } from '@/shared/conversation'
import type { ExportFormat } from '@/shared/serializers'
import type { LocaleCode } from '@/shared/i18n'
import { sendToBackground } from '@/shared/messages'
import { platformName } from '@/shared/serializers/common'
import { conversationHasArabic } from '@/shared/cjk'
import { buildMergedConversation } from '@/shared/merge'
import { clearHistory, deleteHistory, listHistory, type ConversationHistoryEntry, type ExportTarget } from '@/shared/history'
import type { Platform } from '@/shared/conversation'

const { t, locale } = useI18n()

// 条目上「上次导出成什么」的徽标。多为专有名词、不随语言变（与底部格式选择器标签一致）。
const TARGET_LABELS: Record<ExportTarget, string> = {
  pdf: 'PDF',
  docx: 'Word',
  image: 'PNG',
  markdown: 'Markdown',
  txt: 'TXT',
  json: 'JSON',
  notion: 'Notion',
  gdocs: 'Google Docs',
}
function targetLabel(target: ExportTarget): string {
  return TARGET_LABELS[target] ?? String(target).toUpperCase()
}

// 平台色块头像（替代缩略图的轻量视觉锚点）：固定每平台一色 + 首字母。
const PLATFORM_COLORS: Record<Platform, string> = {
  chatgpt: '#10a37f',
  claude: '#d97757',
  gemini: '#4285f4',
  deepseek: '#4d6bfe',
  grok: '#111827',
  perplexity: '#20808d',
  doubao: '#3b82f6',
  kimi: '#6d28d9',
  mistral: '#fa5210',
  qwen: '#615ced',
}
function platformColor(p: Platform): string {
  return PLATFORM_COLORS[p] ?? '#737373'
}
function platformInitial(p: Platform, loc: LocaleCode): string {
  return platformName(p, loc).slice(0, 1).toUpperCase()
}

const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: 'pdf', label: 'PDF' },
  { value: 'docx', label: 'Word' },
  { value: 'image', label: 'PNG' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'txt', label: 'TXT' },
  { value: 'json', label: 'JSON' },
]

const entries = ref<ConversationHistoryEntry[]>([])
const loading = ref(true)
const query = ref('')
const selectedIds = ref<string[]>([])
const format = ref<ExportFormat>('pdf')
const mergeTitle = ref('')
const status = ref('')
const error = ref(false)
const busy = ref(false)

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return entries.value
  return entries.value.filter(
    (e) => e.title.toLowerCase().includes(q) || platformName(e.platform, locale.value as LocaleCode).toLowerCase().includes(q),
  )
})
const selectedCount = computed(() => selectedIds.value.length)
const allFilteredSelected = computed(
  () => filtered.value.length > 0 && filtered.value.every((e) => selectedIds.value.includes(e.id)),
)

function fmtTime(ms: number): string {
  try {
    return new Date(ms).toLocaleString(locale.value)
  } catch {
    return new Date(ms).toLocaleString()
  }
}

async function reload(): Promise<void> {
  loading.value = true
  entries.value = await listHistory()
  // 清掉已不存在的选中项
  const ids = new Set(entries.value.map((e) => e.id))
  selectedIds.value = selectedIds.value.filter((id) => ids.has(id))
  loading.value = false
}

function toggle(id: string): void {
  selectedIds.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter((x) => x !== id)
    : [...selectedIds.value, id]
}
function toggleAll(): void {
  if (allFilteredSelected.value) {
    const f = new Set(filtered.value.map((e) => e.id))
    selectedIds.value = selectedIds.value.filter((id) => !f.has(id))
  } else {
    const merged = new Set([...selectedIds.value, ...filtered.value.map((e) => e.id)])
    selectedIds.value = [...merged]
  }
}

async function removeOne(id: string): Promise<void> {
  await deleteHistory(id)
  await reload()
}
async function clearAll(): Promise<void> {
  if (!confirm(t('history.clearConfirm'))) return
  await clearHistory()
  await reload()
}

// 选中的历史条目，按导出时间升序 → 合并文档按时间顺序分章（档案式阅读）。
function selectedEntries(): ConversationHistoryEntry[] {
  return entries.value.filter((e) => selectedIds.value.includes(e.id)).sort((a, b) => a.ts - b.ts)
}

async function exportSelected(): Promise<void> {
  if (busy.value || selectedCount.value === 0) return
  const sel = selectedEntries()
  const single = sel.length === 1

  // 合并文档自身已带章标题/TOC → 不能再被当普通对话二次合并（会双重包壳、章号错乱）。
  if (!single && sel.some((e) => e.isMerged)) {
    error.value = true
    status.value = t('history.cannotRemerge')
    return
  }

  const conv: Conversation = single
    ? sel[0].conversation
    : buildMergedConversation(
        sel.map((e) => e.conversation),
        {
          title: mergeTitle.value.trim() || t('history.mergedTitleDefault'),
          capturedAt: new Date().toISOString(),
          locale: locale.value as LocaleCode,
        },
      )

  // 阿语 PDF 暂不支持（pdfmake 无法整形）→ 友好拦截。
  if (format.value === 'pdf' && conversationHasArabic(conv)) {
    error.value = true
    status.value = t('common.arabicPdfUnsupported')
    return
  }

  busy.value = true
  error.value = false
  status.value = t('history.exporting')
  // 合并产物落历史并标记 isMerged；单条重导出沿用该条原有 isMerged（保住徽标 + 再合并拦截）。
  const recordAsMerged = single ? !!sel[0].isMerged : true
  const res = await sendToBackground({ type: 'EXPORT', conversation: conv, format: format.value, recordAsMerged })
  busy.value = false
  if (res.type === 'EXPORTED') {
    error.value = false
    status.value = single
      ? t('history.exportedOne', { file: res.filename })
      : t('history.exportedMerged', { n: sel.length, file: res.filename })
    await reload() // 单条重导刷新 ts、合并产生新条目 → 都需重拉列表
  } else {
    error.value = true
    status.value = res.type === 'ERROR' ? res.message : t('popup.exportFailed')
  }
}

// 历史页常被「先打开、后导出」：IndexedDB 无跨上下文变更事件，故标签页重新获得焦点时重读，
// 让在别的标签页里新导出的记录立即出现（否则停留在打开时的空列表，会被误以为「坏了」）。
function onVisible(): void {
  if (document.visibilityState === 'visible') void reload()
}

onMounted(() => {
  void reload()
  document.addEventListener('visibilitychange', onVisible)
})
onUnmounted(() => document.removeEventListener('visibilitychange', onVisible))
</script>

<template>
  <div class="min-h-screen bg-neutral-100 text-neutral-800">
    <div class="max-w-4xl mx-auto p-6">
      <header class="flex items-center gap-2">
        <span class="inline-block w-3 h-3 rounded-sm bg-orange-500"></span>
        <h1 class="text-lg font-semibold">{{ t('history.title') }}</h1>
      </header>
      <p class="mt-1 text-xs text-neutral-500">{{ t('history.privacyNote') }}</p>

      <!-- 工具条：搜索 + 全选 + 清空 -->
      <div class="mt-4 flex flex-wrap items-center gap-2">
        <input
          v-model="query"
          type="search"
          :placeholder="t('history.searchPlaceholder')"
          class="flex-1 min-w-[180px] rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
        />
        <button
          class="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-neutral-600 hover:bg-neutral-50 transition"
          :title="t('common.redetect')"
          @click="reload"
        >
          ⟳
        </button>
        <button
          v-if="filtered.length"
          class="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-neutral-600 hover:bg-neutral-50 transition"
          @click="toggleAll"
        >
          {{ allFilteredSelected ? t('history.clearSelection') : t('history.selectAll') }}
        </button>
        <button
          v-if="entries.length"
          class="rounded-lg border border-red-300 bg-white px-3 py-2 text-xs text-red-600 hover:bg-red-50 transition"
          @click="clearAll"
        >
          {{ t('history.clearAll') }}
        </button>
      </div>

      <!-- 列表 -->
      <p v-if="loading" class="mt-8 text-sm text-neutral-500">{{ t('history.loading') }}</p>
      <p v-else-if="!entries.length" class="mt-8 rounded-xl border border-dashed border-neutral-300 bg-white p-8 text-center text-sm text-neutral-500">
        {{ t('history.empty') }}
      </p>
      <p v-else-if="!filtered.length" class="mt-8 text-sm text-neutral-500">{{ t('history.noMatch') }}</p>

      <ul v-else class="mt-4 space-y-2">
        <li
          v-for="e in filtered"
          :key="e.id"
          class="flex items-center gap-3 rounded-xl border bg-white p-3 transition"
          :class="selectedIds.includes(e.id) ? 'border-orange-400 ring-1 ring-orange-200' : 'border-neutral-200'"
        >
          <input
            type="checkbox"
            class="h-4 w-4 accent-orange-600"
            :checked="selectedIds.includes(e.id)"
            @change="toggle(e.id)"
          />
          <span
            class="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-sm font-semibold text-white"
            :style="{ backgroundColor: platformColor(e.platform) }"
            :title="platformName(e.platform, locale as LocaleCode)"
          >
            {{ platformInitial(e.platform, locale as LocaleCode) }}
          </span>
          <button class="flex-1 min-w-0 text-left" @click="toggle(e.id)">
            <p class="truncate text-sm font-medium" :title="e.title">{{ e.title || t('history.untitled') }}</p>
            <p class="mt-0.5 truncate text-xs text-neutral-500">
              {{ platformName(e.platform, locale as LocaleCode) }}
              · {{ t('history.messageCount', { n: e.messageCount }) }}
              · {{ fmtTime(e.ts) }}
            </p>
          </button>
          <span
            v-if="e.isMerged"
            class="shrink-0 rounded-md border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-medium text-orange-600"
            :title="t('history.mergedHint')"
          >
            {{ t('history.mergedBadge') }}
          </span>
          <span
            class="shrink-0 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] font-medium text-neutral-500"
            :title="t('history.lastTarget')"
          >
            {{ targetLabel(e.lastTarget) }}
          </span>
          <button
            class="shrink-0 rounded-md px-2 py-1 text-xs text-neutral-400 hover:bg-red-50 hover:text-red-600 transition"
            :title="t('history.delete')"
            @click="removeOne(e.id)"
          >
            ✕
          </button>
        </li>
      </ul>
    </div>

    <!-- 底部固定操作栏：选中数 + 格式 + 合并导出 -->
    <div
      v-if="selectedCount > 0"
      class="sticky bottom-0 border-t border-neutral-200 bg-white/95 backdrop-blur"
    >
      <div class="max-w-4xl mx-auto p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-sm font-medium text-neutral-700">{{ t('history.selectedCount', { n: selectedCount }) }}</span>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="f in FORMATS"
              :key="f.value"
              class="rounded-md px-3 py-1.5 text-xs font-medium border transition"
              :class="format === f.value ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-neutral-600 border-neutral-300 hover:bg-neutral-50'"
              @click="format = f.value"
            >
              {{ f.label }}
            </button>
          </div>
        </div>

        <!-- 合并标题（仅 ≥2 条时；合并语义提示） -->
        <div v-if="selectedCount >= 2">
          <input
            v-model="mergeTitle"
            type="text"
            :placeholder="t('history.mergedTitleDefault')"
            class="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
          <p class="mt-1 text-xs text-neutral-400">{{ t('history.mergeHint') }}</p>
        </div>

        <div class="flex items-center gap-3">
          <button
            class="rounded-lg bg-orange-600 hover:bg-orange-500 transition px-5 py-2 text-sm font-medium text-white disabled:opacity-40"
            :disabled="busy"
            @click="exportSelected"
          >
            {{ busy ? t('common.exporting') : selectedCount >= 2 ? t('history.mergeExport') : t('history.exportOne') }}
          </button>
          <p v-if="status" class="text-xs" :class="error ? 'text-red-500' : 'text-green-600'">{{ status }}</p>
        </div>
      </div>
    </div>
  </div>
</template>
