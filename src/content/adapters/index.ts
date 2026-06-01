import type { DetectedPlatform } from '@/shared/messages'
import { chatgptAdapter } from './chatgpt'
import { claudeAdapter } from './claude'
import { geminiAdapter } from './gemini'
import { deepseekAdapter } from './deepseek'
import { grokAdapter } from './grok'
import { perplexityAdapter } from './perplexity'
import { doubaoAdapter } from './doubao'
import { kimiAdapter } from './kimi'
import { mistralAdapter } from './mistral'
import { qwenAdapter } from './qwen'
import type { DOMAdapter } from './types'

// 平台 → 适配器。各平台统一适配（导出层对其无感知）。
const ADAPTERS: Partial<Record<DetectedPlatform, DOMAdapter>> = {
  chatgpt: chatgptAdapter,
  claude: claudeAdapter,
  gemini: geminiAdapter,
  deepseek: deepseekAdapter,
  grok: grokAdapter,
  perplexity: perplexityAdapter,
  doubao: doubaoAdapter,
  kimi: kimiAdapter,
  mistral: mistralAdapter,
  qwen: qwenAdapter,
}

export function getAdapter(platform: DetectedPlatform): DOMAdapter | null {
  return ADAPTERS[platform] ?? null
}
