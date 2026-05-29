import type { DetectedPlatform } from '@/shared/messages'
import { chatgptAdapter } from './chatgpt'
import { claudeAdapter } from './claude'
import { geminiAdapter } from './gemini'
import type { DOMAdapter } from './types'

// 平台 → 适配器。三大平台统一适配（导出层对其无感知）。
const ADAPTERS: Partial<Record<DetectedPlatform, DOMAdapter>> = {
  chatgpt: chatgptAdapter,
  claude: claudeAdapter,
  gemini: geminiAdapter,
}

export function getAdapter(platform: DetectedPlatform): DOMAdapter | null {
  return ADAPTERS[platform] ?? null
}
