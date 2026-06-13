<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Conversation } from '@/shared/conversation'
import type { ExportFormat } from '@/shared/serializers'
import { sendToBackground } from '@/shared/messages'
import { ensureImageHostAccess } from '@/shared/permissions'
import { buildBase, loadSettings } from '@/shared/settings'
import { esc, previewBodyHtml } from '@/shared/preview'
import { platformName } from '@/shared/serializers/common'
import type { LocaleCode } from '@/shared/i18n'
import { conversationHasArabic } from '@/shared/cjk'

const { t, locale } = useI18n()

const PAYLOAD_KEY = 'previewPayload'
const FORMATS: { value: ExportFormat; label: string; ext: string }[] = [
  { value: 'pdf', label: 'PDF', ext: 'pdf' },
  { value: 'docx', label: 'Word', ext: 'docx' },
  { value: 'image', label: 'PNG', ext: 'png' },
  { value: 'markdown', label: 'Markdown', ext: 'md' },
  { value: 'txt', label: 'TXT', ext: 'txt' },
  { value: 'json', label: 'JSON', ext: 'json' },
]

const conv = ref<Conversation | null>(null)
const title = ref('')
const preface = ref('')
const localTime = ref('') // datetime-local 值
const filenameBase = ref('')
const format = ref<ExportFormat>('pdf')
const status = ref('')
const error = ref(false)
const busy = ref(false)
const ready = ref(false)

// ISO → datetime-local（本地时区，YYYY-MM-DDTHH:mm）
function isoToLocal(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
function localToIso(local: string): string {
  const d = new Date(local)
  return Number.isNaN(d.getTime()) ? (conv.value?.capturedAt ?? '') : d.toISOString()
}

const ext = computed(() => FORMATS.find((f) => f.value === format.value)?.ext ?? 'pdf')

// 预览正文（消息不随元数据变；标题/前言/时间在预览头部单独反映）。
const bodyHtml = computed(() => (conv.value ? previewBodyHtml(conv.value, locale.value as LocaleCode) : ''))
const prefaceHtml = computed(() =>
  preface.value.trim()
    ? preface.value
        .trim()
        .split(/\n{2,}/)
        .map((p) => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`)
        .join('')
    : '',
)

onMounted(async () => {
  try {
    const got = await chrome.storage.local.get(PAYLOAD_KEY)
    const payload = got?.[PAYLOAD_KEY] as { conversation: Conversation; format: ExportFormat } | undefined
    if (!payload?.conversation) {
      error.value = true
      status.value = t('preview.notFound')
      return
    }
    conv.value = payload.conversation
    format.value = payload.format ?? 'pdf'
    title.value = payload.conversation.title
    preface.value = payload.conversation.preface ?? ''
    localTime.value = isoToLocal(payload.conversation.capturedAt)
    const s = await loadSettings()
    filenameBase.value = buildBase({ ...payload.conversation, title: title.value }, s.filenameTemplate)
    ready.value = true
  } catch (e) {
    error.value = true
    status.value = t('preview.loadFailed') + '：' + (e instanceof Error ? e.message : String(e))
  }
})

async function doExport(): Promise<void> {
  if (!conv.value || busy.value) return
  // 阿语 PDF 暂不支持 → 友好拦截。
  if (format.value === 'pdf' && conversationHasArabic(conv.value)) {
    error.value = true
    status.value = t('common.arabicPdfUnsupported')
    return
  }
  busy.value = true
  status.value = ''
  error.value = false
  await ensureImageHostAccess(conv.value.platform) // 按需申请图床权限（按对话来源平台；用户手势内）
  const edited: Conversation = {
    ...conv.value,
    title: title.value.trim() || conv.value.title,
    capturedAt: localToIso(localTime.value),
    preface: preface.value.trim() || undefined,
  }
  const res = await sendToBackground({ type: 'EXPORT', conversation: edited, format: format.value, filenameBase: filenameBase.value })
  busy.value = false
  if (res.type === 'EXPORTED') {
    status.value = t('preview.exportedTo', { file: res.filename })
  } else {
    error.value = true
    status.value = res.type === 'ERROR' ? res.message : t('popup.exportFailed')
  }
}
</script>

<template>
  <div class="min-h-screen bg-neutral-100 text-neutral-800">
    <div class="max-w-5xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
      <!-- 左：元数据编辑 -->
      <aside class="lg:sticky lg:top-6 self-start space-y-4">
        <header class="flex items-center gap-2">
          <span class="inline-block w-3 h-3 rounded-sm bg-orange-500"></span>
          <h1 class="text-lg font-semibold">{{ t('preview.title') }}</h1>
        </header>

        <div v-if="ready" class="bg-white rounded-xl border border-neutral-200 p-4 space-y-3">
          <label class="block">
            <span class="text-xs text-neutral-500">{{ t('preview.editTitle') }}</span>
            <input v-model="title" type="text" class="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
          </label>
          <label class="block">
            <span class="text-xs text-neutral-500">{{ t('preview.preface') }}</span>
            <textarea v-model="preface" rows="3" class="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"></textarea>
          </label>
          <label class="block">
            <span class="text-xs text-neutral-500">{{ t('preview.timestamp') }}</span>
            <input v-model="localTime" type="datetime-local" class="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
          </label>
          <label class="block">
            <span class="text-xs text-neutral-500">{{ t('preview.filename') }}</span>
            <div class="mt-1 flex items-center gap-1">
              <input v-model="filenameBase" type="text" class="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
              <span class="text-xs text-neutral-400">.{{ ext }}</span>
            </div>
          </label>
          <div>
            <span class="text-xs text-neutral-500">{{ t('preview.format') }}</span>
            <div class="mt-1 flex flex-wrap gap-1.5">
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

          <button
            class="w-full rounded-lg bg-orange-600 hover:bg-orange-500 transition py-2 text-sm font-medium text-white disabled:opacity-40"
            :disabled="busy"
            @click="doExport"
          >
            {{ busy ? t('common.exporting') : t('preview.exportBtn') }}
          </button>
          <p v-if="status" class="text-xs" :class="error ? 'text-red-500' : 'text-green-600'">{{ status }}</p>
        </div>
        <p v-else-if="error" class="text-sm text-red-500">{{ status }}</p>
        <p v-else class="text-sm text-neutral-500">{{ t('preview.loading') }}</p>
      </aside>

      <!-- 右：只读预览 -->
      <main v-if="ready && conv" class="bg-white rounded-xl border border-neutral-200 p-8 shadow-sm">
        <h2 class="text-2xl font-bold">{{ title }}</h2>
        <p class="text-xs text-neutral-500 mt-1">{{ platformName(conv.platform, locale as LocaleCode) }} · {{ conv.url }}</p>
        <p class="text-xs text-neutral-500">{{ localTime.replace('T', ' ') }}</p>
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div v-if="prefaceHtml" class="preview-preface mt-4 text-neutral-600 italic" v-html="prefaceHtml"></div>
        <hr class="my-4 border-neutral-200" />
        <!-- 内容由本扩展从 ConversationModel 生成、文本已转义 -->
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div class="preview-body" v-html="bodyHtml"></div>
      </main>
    </div>
  </div>
</template>

<style>
.preview-body .role {
  font-weight: 600;
  margin: 1.25rem 0 0.5rem;
}
.preview-body .role-user {
  color: #047857;
}
.preview-body .role-assistant {
  color: #1d4ed8;
}
.preview-body .msg + .msg {
  border-top: 1px solid #e5e7eb;
}
.preview-body p {
  margin: 0.5rem 0;
  line-height: 1.6;
}
.preview-body h1,
.preview-body h2,
.preview-body h3,
.preview-body h4 {
  font-weight: 700;
  margin: 0.75rem 0 0.4rem;
}
.preview-body pre {
  background: #f3f4f6;
  border-radius: 8px;
  padding: 0.75rem 1rem;
  overflow-x: auto;
  font-size: 0.85em;
}
.preview-body code {
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
}
.preview-body :not(pre) > code {
  background: #f3f4f6;
  color: #b91c1c;
  padding: 0.1em 0.3em;
  border-radius: 4px;
}
.preview-body ul,
.preview-body ol {
  margin: 0.5rem 0 0.5rem 1.5rem;
}
.preview-body ul {
  list-style: disc;
}
.preview-body ol {
  list-style: decimal;
}
.preview-body blockquote {
  border-left: 3px solid #d1d5db;
  padding-left: 0.75rem;
  color: #6b7280;
  margin: 0.5rem 0;
}
.preview-body table {
  border-collapse: collapse;
  margin: 0.5rem 0;
  font-size: 0.9em;
}
.preview-body th,
.preview-body td {
  border: 1px solid #e5e7eb;
  padding: 0.3rem 0.6rem;
}
.preview-body th {
  background: #f9fafb;
}
.preview-body img {
  max-width: 100%;
  border-radius: 6px;
}
.preview-body details.thinking {
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 0.5rem 0.75rem;
  margin: 0.5rem 0;
  color: #6b7280;
}
</style>
