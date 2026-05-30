<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import type { Conversation } from '@/shared/conversation'
import type { ExportFormat } from '@/shared/serializers'
import { buildNameBase, loadSettings, saveSettings, TEMPLATE_VARS, type Settings } from '@/shared/settings'

const FORMATS: { value: ExportFormat; label: string; ext: string }[] = [
  { value: 'pdf', label: 'PDF', ext: 'pdf' },
  { value: 'docx', label: 'Word', ext: 'docx' },
  { value: 'markdown', label: 'Markdown', ext: 'md' },
  { value: 'txt', label: 'TXT', ext: 'txt' },
  { value: 'json', label: 'JSON', ext: 'json' },
]

const filenameTemplate = ref('{title}')
const lastFormat = ref<ExportFormat>('pdf')
const subdir = ref('AIChatSnapper')
const includeThinking = ref(false)
const saved = ref(false)
const loaded = ref(false)
let saveTimer: ReturnType<typeof setTimeout> | undefined
let templateInput: HTMLInputElement | null = null

// 预览用示例对话（capturedAt 取当前，仅供展示 {date}/{time} 效果）。
const sample: Conversation = {
  schemaVersion: 1,
  platform: 'chatgpt',
  title: '示例对话标题',
  url: 'https://chatgpt.com/c/示例',
  capturedAt: new Date().toISOString(),
  messages: [],
}

const preview = computed(() => {
  const { subdir: sd, base } = buildNameBase(sample, {
    lastFormat: lastFormat.value,
    filenameTemplate: filenameTemplate.value,
    subdir: subdir.value,
    includeThinking: includeThinking.value,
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
  loaded.value = true
})

// 加载完成后任意改动自动保存（防抖），显示「已保存」。
watch([filenameTemplate, lastFormat, subdir, includeThinking], () => {
  if (!loaded.value) return
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(async () => {
    const patch: Partial<Settings> = {
      filenameTemplate: filenameTemplate.value.trim() || '{title}',
      lastFormat: lastFormat.value,
      subdir: subdir.value.trim() || 'AIChatSnapper',
      includeThinking: includeThinking.value,
    }
    await saveSettings(patch)
    saved.value = true
    setTimeout(() => (saved.value = false), 1500)
  }, 300)
})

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
}
</script>

<template>
  <div class="min-h-screen bg-neutral-50 text-neutral-800 py-10 px-4">
    <div class="max-w-xl mx-auto">
      <header class="flex items-center gap-2 mb-6">
        <span class="inline-block w-3 h-3 rounded-sm bg-orange-500"></span>
        <h1 class="text-xl font-semibold">AI Chat Snapper · 设置</h1>
        <span v-if="saved" class="ml-auto text-xs text-green-600">已保存 ✓</span>
      </header>

      <section class="bg-white rounded-xl border border-neutral-200 p-5 mb-4">
        <h2 class="text-sm font-semibold mb-1">文件名模板</h2>
        <p class="text-xs text-neutral-500 mb-3">支持变量：插入后导出时自动替换。</p>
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
          预览：<code class="text-orange-600 break-all">{{ preview }}</code>
        </p>
      </section>

      <section class="bg-white rounded-xl border border-neutral-200 p-5 mb-4">
        <h2 class="text-sm font-semibold mb-3">默认导出格式</h2>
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
        <h2 class="text-sm font-semibold mb-1">下载子目录</h2>
        <p class="text-xs text-neutral-500 mb-3">相对浏览器下载目录，留空则用默认。</p>
        <input
          v-model="subdir"
          type="text"
          class="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
          placeholder="AIChatSnapper"
        />
      </section>

      <section class="bg-white rounded-xl border border-neutral-200 p-5 mb-4">
        <label class="flex items-start gap-3 cursor-pointer">
          <input v-model="includeThinking" type="checkbox" class="mt-0.5 w-4 h-4 accent-orange-600" />
          <span>
            <span class="text-sm font-semibold">导出思考过程 / 推理步骤</span>
            <span class="block text-xs text-neutral-500 mt-0.5">
              包含推理模型（o1/o3、Claude 扩展思考、Gemini Thinking）的思考过程与 Deep Research。默认关闭，仅导出最终回答。
            </span>
          </span>
        </label>
      </section>

      <button class="text-xs text-neutral-500 hover:text-neutral-700 transition" @click="resetDefaults">
        恢复默认设置
      </button>
    </div>
  </div>
</template>
