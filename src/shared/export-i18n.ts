// 导出内容的多语言标签（纯模块，无 vue-i18n / 无 DOM / 无 chrome，可 vitest 测、可进 SW / offscreen）。
//
// 为什么不复用 i18n/messages.ts：那套绑 vue-i18n（i18n/index.ts 顶部 import 'vue-i18n'），引进 SW/offscreen 会
// 把 vue-i18n 打进包（settings.ts 用 `import type` 正是为避开它）。导出层只需十来个短标签 → 自带一份小字典。
// UI 文案仍走 vue-i18n；本表只管【导出到文件里的内容】（角色名、来源/导出时间/模型、目录、思考过程、原始链接、图片占位）。

import type { LocaleCode } from './i18n' // 仅类型：不引入 vue-i18n 运行时
import type { Platform, Role } from './conversation'

export interface ExportLabels {
  user: string
  assistant: string
  system: string
  tool: string
  /** 文档头「来源」。 */
  source: string
  /** 文档头「导出时间」。 */
  exportTime: string
  /** 「模型」。 */
  model: string
  /** PDF 目录标题。 */
  toc: string
  /** 思考过程块标题。 */
  thinking: string
  /** 页脚「原始链接」短标签。 */
  originalLink: string
  /** 图片占位词。 */
  image: string
  /** 内联矢量图形占位词。 */
  vectorImage: string
}

const EXPORT_LABELS: Record<LocaleCode, ExportLabels> = {
  zh: { user: '用户', assistant: '助手', system: '系统', tool: '工具', source: '来源', exportTime: '导出时间', model: '模型', toc: '目录', thinking: '思考过程', originalLink: '原始链接', image: '图片', vectorImage: '矢量图形' },
  en: { user: 'User', assistant: 'Assistant', system: 'System', tool: 'Tool', source: 'Source', exportTime: 'Exported', model: 'Model', toc: 'Table of Contents', thinking: 'Thinking', originalLink: 'Original link', image: 'Image', vectorImage: 'Vector graphic' },
  ar: { user: 'المستخدم', assistant: 'المساعد', system: 'النظام', tool: 'أداة', source: 'المصدر', exportTime: 'وقت التصدير', model: 'النموذج', toc: 'جدول المحتويات', thinking: 'التفكير', originalLink: 'الرابط الأصلي', image: 'صورة', vectorImage: 'رسم متجه' },
  ja: { user: 'ユーザー', assistant: 'アシスタント', system: 'システム', tool: 'ツール', source: 'ソース', exportTime: 'エクスポート日時', model: 'モデル', toc: '目次', thinking: '思考プロセス', originalLink: '元のリンク', image: '画像', vectorImage: 'ベクター画像' },
  ko: { user: '사용자', assistant: '어시스턴트', system: '시스템', tool: '도구', source: '출처', exportTime: '내보낸 시간', model: '모델', toc: '목차', thinking: '생각 과정', originalLink: '원본 링크', image: '이미지', vectorImage: '벡터 그래픽' },
  es: { user: 'Usuario', assistant: 'Asistente', system: 'Sistema', tool: 'Herramienta', source: 'Fuente', exportTime: 'Exportado', model: 'Modelo', toc: 'Índice', thinking: 'Razonamiento', originalLink: 'Enlace original', image: 'Imagen', vectorImage: 'Gráfico vectorial' },
  fr: { user: 'Utilisateur', assistant: 'Assistant', system: 'Système', tool: 'Outil', source: 'Source', exportTime: 'Exporté', model: 'Modèle', toc: 'Sommaire', thinking: 'Raisonnement', originalLink: "Lien d'origine", image: 'Image', vectorImage: 'Image vectorielle' },
  de: { user: 'Benutzer', assistant: 'Assistent', system: 'System', tool: 'Werkzeug', source: 'Quelle', exportTime: 'Exportiert', model: 'Modell', toc: 'Inhaltsverzeichnis', thinking: 'Denkprozess', originalLink: 'Originallink', image: 'Bild', vectorImage: 'Vektorgrafik' },
  pt: { user: 'Usuário', assistant: 'Assistente', system: 'Sistema', tool: 'Ferramenta', source: 'Fonte', exportTime: 'Exportado', model: 'Modelo', toc: 'Sumário', thinking: 'Raciocínio', originalLink: 'Link original', image: 'Imagem', vectorImage: 'Gráfico vetorial' },
  ru: { user: 'Пользователь', assistant: 'Ассистент', system: 'Система', tool: 'Инструмент', source: 'Источник', exportTime: 'Экспортировано', model: 'Модель', toc: 'Содержание', thinking: 'Размышления', originalLink: 'Исходная ссылка', image: 'Изображение', vectorImage: 'Векторное изображение' },
}

const FALLBACK: LocaleCode = 'en'

/** 取某语言的导出标签集；未知码回退英文。 */
export function exportLabels(locale: LocaleCode): ExportLabels {
  return EXPORT_LABELS[locale] ?? EXPORT_LABELS[FALLBACK]
}

/** 角色显示名（按语言）。 */
export function roleLabel(role: Role, locale: LocaleCode = FALLBACK): string {
  const l = exportLabels(locale)
  return role === 'user' ? l.user : role === 'assistant' ? l.assistant : role === 'system' ? l.system : l.tool
}

// 平台名多为专有名词、各语言相同；仅中文品牌名（豆包 / 通义千问）随语言切换为罗马名（Doubao / Qwen）。
const PLATFORM_DEFAULT: Record<Platform, string> = {
  chatgpt: 'ChatGPT', claude: 'Claude', gemini: 'Gemini', deepseek: 'DeepSeek', grok: 'Grok',
  perplexity: 'Perplexity', doubao: 'Doubao', kimi: 'Kimi', mistral: 'Mistral', qwen: 'Qwen',
}
const PLATFORM_ZH: Partial<Record<Platform, string>> = { doubao: '豆包', qwen: '通义千问' }

/** 平台显示名（按语言）。默认英文/罗马名；中文用本地品牌名。 */
export function platformName(platform: Platform, locale: LocaleCode = FALLBACK): string {
  if (locale === 'zh') return PLATFORM_ZH[platform] ?? PLATFORM_DEFAULT[platform]
  return PLATFORM_DEFAULT[platform]
}

const SUPPORTED = new Set<LocaleCode>(['zh', 'en', 'ar', 'ja', 'ko', 'es', 'fr', 'de', 'pt', 'ru'])

/** 把浏览器/系统语言（'zh-CN'…）归一化到支持码；匹配不到回退英文。与 i18n.resolveLocale 同逻辑，但纯净可进 SW。 */
export function normalizeLocale(raw: string | undefined): LocaleCode {
  if (!raw) return FALLBACK
  const base = raw.toLowerCase().split(/[-_]/)[0]
  return SUPPORTED.has(base as LocaleCode) ? (base as LocaleCode) : FALLBACK
}

/** 从设置解析导出用语言：'auto' → 归一化系统语言；否则用所选。纯函数（uiLang 由调用方从 chrome.i18n 取）。 */
export function resolveExportLocale(setting: 'auto' | LocaleCode, uiLang?: string): LocaleCode {
  return setting === 'auto' ? normalizeLocale(uiLang) : setting
}
