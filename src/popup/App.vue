<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { sendToBackground, sendToTab } from '@/shared/messages'
import type { Platform } from '@/shared/messages'

const swVersion = ref('…')
const platform = ref<Platform | ''>('')
const pageTitle = ref('')
const status = ref('')

const PLATFORM_LABEL: Record<Platform, string> = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
  unknown: '未识别平台',
}

async function probe(): Promise<void> {
  status.value = ''
  const v = await sendToBackground({ type: 'GET_VERSION' })
  swVersion.value = v.type === 'VERSION' ? v.version : '—'

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (tab?.id === undefined) {
    status.value = '无活动标签页'
    return
  }
  const res = await sendToTab(tab.id, { type: 'PING' })
  if (res.type === 'PONG') {
    platform.value = res.platform
    pageTitle.value = res.title
    if (res.platform === 'unknown') status.value = '当前不是受支持的 AI 平台页面'
  } else {
    platform.value = 'unknown'
    status.value = '当前页面未注入（非 AI 平台，或扩展更新后需刷新页面）'
  }
}

onMounted(probe)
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

    <p v-if="status" class="mt-2 text-xs text-amber-400">{{ status }}</p>

    <button
      class="mt-3 w-full rounded-lg bg-orange-600 hover:bg-orange-500 transition py-2 text-sm font-medium disabled:opacity-40 disabled:hover:bg-orange-600"
      :disabled="!platform || platform === 'unknown'"
    >
      一键导出全部（M1 接入）
    </button>
    <button
      class="mt-2 w-full text-xs text-neutral-400 hover:text-neutral-200 transition"
      @click="probe"
    >
      重新检测
    </button>
  </div>
</template>
