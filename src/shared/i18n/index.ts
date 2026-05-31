// i18n 核心（M12）。vue-i18n（legacy:false）+ 自动识别（chrome.i18n.getUILanguage）+ 设置手选 + RTL。
// 四处 UI（Popup/Options/预览/浮动面板）共用一份 messages。Vue 组件用 useI18n()，content script 用导出的 t。

import { createI18n } from 'vue-i18n'
import { messages } from './messages'

export type LocaleCode = 'zh' | 'en' | 'ar' | 'ja' | 'ko' | 'es' | 'fr' | 'de' | 'pt' | 'ru'

/** 支持的语言（顺序即设置页下拉顺序）。nativeName 用各语言自称。 */
export const SUPPORTED_LOCALES: { code: LocaleCode; nativeName: string }[] = [
  { code: 'zh', nativeName: '简体中文' },
  { code: 'en', nativeName: 'English' },
  { code: 'ar', nativeName: 'العربية' },
  { code: 'ja', nativeName: '日本語' },
  { code: 'ko', nativeName: '한국어' },
  { code: 'es', nativeName: 'Español' },
  { code: 'fr', nativeName: 'Français' },
  { code: 'de', nativeName: 'Deutsch' },
  { code: 'pt', nativeName: 'Português' },
  { code: 'ru', nativeName: 'Русский' },
]

/** RTL 语言。 */
const RTL_LOCALES = new Set<LocaleCode>(['ar'])
export function isRtl(locale: LocaleCode): boolean {
  return RTL_LOCALES.has(locale)
}

const SUPPORTED = new Set(SUPPORTED_LOCALES.map((l) => l.code))
export const FALLBACK_LOCALE: LocaleCode = 'en'

/** 把浏览器/系统语言（如 'zh-CN'、'ar-EG'）归一化到支持的语言码；匹配不到回退英文。 */
export function resolveLocale(raw: string | undefined): LocaleCode {
  if (!raw) return FALLBACK_LOCALE
  const lower = raw.toLowerCase()
  const base = lower.split(/[-_]/)[0]
  if (SUPPORTED.has(base as LocaleCode)) return base as LocaleCode
  // 个别归并：中文各变体 → zh；葡语 → pt
  if (base === 'zh') return 'zh'
  return FALLBACK_LOCALE
}

/** 取浏览器 UI 语言（扩展环境优先 chrome.i18n，回退 navigator）。 */
export function detectUILanguage(): string {
  try {
    if (typeof chrome !== 'undefined' && chrome.i18n?.getUILanguage) return chrome.i18n.getUILanguage()
  } catch {
    /* 非扩展上下文 */
  }
  return typeof navigator !== 'undefined' ? navigator.language : 'en'
}

export const i18n = createI18n({
  legacy: false,
  locale: FALLBACK_LOCALE,
  fallbackLocale: FALLBACK_LOCALE,
  messages,
  // 缺失键回退静默（避免控制台噪音；开发期可临时打开）。
  missingWarn: false,
  fallbackWarn: false,
})

/** content script / 非 Vue 上下文用：直接取全局 t。 */
export function t(key: string, named?: Record<string, unknown>): string {
  // vue-i18n 全局 t 在 legacy:false 下签名兼容 (key, named)
  return (i18n.global.t as (k: string, n?: Record<string, unknown>) => string)(key, named ?? {})
}

/** 设置 html 的 dir/lang（RTL 镜像 + 无障碍）。无 document 时静默。 */
export function applyDir(locale: LocaleCode): void {
  try {
    const el = document.documentElement
    el.setAttribute('lang', locale)
    el.setAttribute('dir', isRtl(locale) ? 'rtl' : 'ltr')
  } catch {
    /* 无 DOM */
  }
}

/** 切换当前语言（不持久化；持久化由调用方写 settings.locale）。 */
export function setLocale(locale: LocaleCode): void {
  i18n.global.locale.value = locale
  applyDir(locale)
}

/** 从设置解析并应用语言：'auto' → 系统语言；否则用指定。返回生效的 LocaleCode。 */
export function applyLocaleSetting(setting: 'auto' | LocaleCode): LocaleCode {
  const locale = setting === 'auto' ? resolveLocale(detectUILanguage()) : setting
  setLocale(locale)
  return locale
}
