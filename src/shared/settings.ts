// 用户设置（M8）：落 chrome.storage.local。导出文件名模板 + 记忆上次格式 + 下载子目录。
// buildBase/buildNameBase 为纯函数（不碰 chrome），可 vitest 测；load/save 收敛 lastError 防崩溃。

import type { Conversation } from '@/shared/conversation'
import { platformName } from '@/shared/serializers/common'
import type { ExportFormat } from '@/shared/serializers'
import type { MarginPreset, PageSize, PdfTheme } from '@/shared/pdf/doc-definition'
import type { LocaleCode } from '@/shared/i18n' // type-only：不把 vue-i18n 拉进 SW 包

/** PDF 高度自定义（M10）。 */
export interface PdfSettings {
  pageSize: PageSize
  margin: MarginPreset
  /** 正文基础字号(pt)，8–16。 */
  fontSize: number
  theme: PdfTheme
  /** 生成目录（列出各用户提问，可跳转）。 */
  toc: boolean
  /** 文档头显示来源 / 导出时间 / 模型元信息。 */
  headerMeta: boolean
}

/** Notion 集成（M14，BYOK）。token 本地存、绝不上传我方服务器。 */
export interface NotionSettings {
  /** Internal Integration Secret（ntn_… / secret_…）。 */
  token: string
  /** 目标父页面 ID（导出的对话作为其子页面）。 */
  parentPageId: string
  /** 父页面标题（仅 UI 显示用）。 */
  parentTitle: string
}

export interface Settings {
  /** 上次使用的导出格式（Popup / 浮动面板记忆）。 */
  lastFormat: ExportFormat
  /** 文件名模板。变量：{title} {date} {time} {platform}。 */
  filenameTemplate: string
  /** 下载子目录（相对浏览器下载目录；单层，去斜杠防穿越）。 */
  subdir: string
  /** 导出是否包含模型的思考过程 / 推理步骤 / Deep Research（M9）。默认关——思考是中间过程。 */
  includeThinking: boolean
  /** PDF 高度自定义（M10）。 */
  pdf: PdfSettings
  /** 界面语言（M12）。'auto' = 跟随系统（chrome.i18n.getUILanguage 归一化）。 */
  locale: 'auto' | LocaleCode
  /** Notion 集成（M14）。 */
  notion: NotionSettings
  /** Obsidian 目标仓库名（可选）。空则用 Obsidian 最后打开的仓库。 */
  obsidianVault: string
}

export const DEFAULT_NOTION_SETTINGS: NotionSettings = {
  token: '',
  parentPageId: '',
  parentTitle: '',
}

export const DEFAULT_PDF_SETTINGS: PdfSettings = {
  pageSize: 'A4',
  margin: 'normal',
  fontSize: 10,
  theme: 'light',
  toc: false,
  headerMeta: true,
}

export const DEFAULT_SETTINGS: Settings = {
  lastFormat: 'pdf',
  filenameTemplate: '{title}',
  subdir: 'AIChatSnapper',
  includeThinking: false,
  pdf: DEFAULT_PDF_SETTINGS,
  locale: 'auto',
  notion: DEFAULT_NOTION_SETTINGS,
  obsidianVault: '',
}

/** 可用模板变量（Options 页插入按钮 + 帮助）。 */
export const TEMPLATE_VARS = ['{title}', '{date}', '{time}', '{platform}'] as const

const KEY = 'settings'

export async function loadSettings(): Promise<Settings> {
  try {
    const got = await chrome.storage.local.get(KEY)
    const saved = (got?.[KEY] as Partial<Settings> | undefined) ?? {}
    // 嵌套对象需深合并：浅合并会因旧存档缺新字段而丢默认值。
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      pdf: { ...DEFAULT_PDF_SETTINGS, ...(saved.pdf ?? {}) },
      notion: { ...DEFAULT_NOTION_SETTINGS, ...(saved.notion ?? {}) },
    }
  } catch {
    return { ...DEFAULT_SETTINGS, pdf: { ...DEFAULT_PDF_SETTINGS }, notion: { ...DEFAULT_NOTION_SETTINGS } }
  }
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  try {
    const cur = await loadSettings()
    await chrome.storage.local.set({ [KEY]: { ...cur, ...patch } })
  } catch (e) {
    // Promise 版 storage API 的 lastError 以 reject 抛出，吞掉防插件崩溃（CLAUDE.md §五）。
    console.error('[AIChatSnapper] 保存设置失败：', e)
  }
}

const pad = (n: number): string => String(n).padStart(2, '0')

/** 文件名非法字符清洗（去 \ / : * ? " < > | 与控制空白）+ 限长；空则回退。 */
export function sanitizeFilename(s: string, fallback = 'conversation'): string {
  const cleaned = s.replace(/[\\/:*?"<>|\n\r\t]+/g, ' ').replace(/\s+/g, ' ').trim()
  return (cleaned || fallback).slice(0, 120)
}

/**
 * 按模板生成文件名主干（不含扩展名）。变量 {title}{date}{time}{platform}。
 * 时间取自 conv.capturedAt（抽取时固定）→ 解析确定、无 new Date() 漂移。
 */
export function buildBase(conv: Conversation, template: string): string {
  const d = new Date(conv.capturedAt)
  const valid = !Number.isNaN(d.getTime())
  const date = valid ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : ''
  const time = valid ? `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}` : ''
  const title = conv.title?.trim() || `${platformName(conv.platform)} 对话`
  const out = (template || '{title}')
    .replace(/\{title\}/g, title)
    .replace(/\{date\}/g, date)
    .replace(/\{time\}/g, time)
    .replace(/\{platform\}/g, platformName(conv.platform))
  return sanitizeFilename(out)
}

/**
 * 一次性生成 {subdir, base}。同一次导出多文件共用同一 base，避免逐次 new Date() 时间戳漂移致不同名
 * （CLAUDE.md §四「同一次导出多文件须共用文件名主干」）。当前单文件，先建立此约定供后续复用。
 */
export function buildNameBase(
  conv: Conversation,
  settings: Pick<Settings, 'filenameTemplate' | 'subdir'>,
): { subdir: string; base: string } {
  return { subdir: sanitizeFilename(settings.subdir, 'AIChatSnapper'), base: buildBase(conv, settings.filenameTemplate) }
}
