import type { Platform, Role } from '@/shared/conversation'

// 序列化器共享小工具。角色/平台标签于 M12 接入 i18n，此处先用中文。

const ROLE_LABEL: Record<Role, string> = {
  user: '用户',
  assistant: '助手',
  system: '系统',
  tool: '工具',
}
export function roleLabel(role: Role): string {
  return ROLE_LABEL[role]
}

const PLATFORM_NAME: Record<Platform, string> = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
  deepseek: 'DeepSeek',
  grok: 'Grok',
  perplexity: 'Perplexity',
  doubao: '豆包',
  kimi: 'Kimi',
  mistral: 'Mistral',
  qwen: '通义千问',
}
export function platformName(platform: Platform): string {
  return PLATFORM_NAME[platform]
}
