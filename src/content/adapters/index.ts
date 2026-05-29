import type { DetectedPlatform } from '@/shared/messages'
import { chatgptAdapter } from './chatgpt'
import type { DOMAdapter } from './types'

// 平台 → 适配器。Claude / Gemini 于 M3 接入。
const ADAPTERS: Partial<Record<DetectedPlatform, DOMAdapter>> = {
  chatgpt: chatgptAdapter,
}

export function getAdapter(platform: DetectedPlatform): DOMAdapter | null {
  return ADAPTERS[platform] ?? null
}
