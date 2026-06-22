// 跨平台合并导出（1.5）—— 把历史里多选的若干对话组装成【单个 ConversationModel】，
// 再交给【现有 Serializer 零改动】导出（架构红线见 memory/v1.5-cross-platform-merge-design.md）。
//
// 排列：按对话分章。每章前插一条 system「分隔消息」承载章标题(heading)+ 来源/模型/时间元信息；
// 章内沿用原对话的 messages。顶部 TOC 进 preface（各 Serializer 在正文前渲染 preface）。
// 10 平台抽出来都是同质 ConversationModel → 混合平台零代价（数据层天然同构）。
//
// 纯函数（不碰 chrome / DOM / Date）：capturedAt 由调用方注入，便于测试与跨上下文复用。

import type { Conversation, Message } from './conversation'
import { SCHEMA_VERSION } from './conversation'
import { exportLabels, platformName } from './export-i18n'
import type { LocaleCode } from './i18n'

export interface MergeOptions {
  /** 合并文档标题。 */
  title: string
  /** 合并文档时间戳（ISO 8601）——调用方注入（纯函数不取 Date）。 */
  capturedAt: string
  /** 内容语言（章标题/元信息标签/TOC 标题本地化）。 */
  locale: LocaleCode
  /** 顶部生成章节目录（默认开）。 */
  toc?: boolean
}

/** 单章标题：「平台 · 原标题」（标题缺失时退平台名，避免「平台 · 平台」可读性差）。 */
function chapterTitle(conv: Conversation, locale: LocaleCode): string {
  const name = platformName(conv.platform, locale)
  const t = conv.title?.trim()
  return t ? `${name} · ${t}` : name
}

/**
 * 把多个对话合并为一个 Conversation。每个源对话成为一章（system 分隔消息 + 原 messages）。
 * 子消息 ID 加章号前缀以保证全局唯一（不同对话可能撞原生 ID）。
 * convs 为空时返回一个空壳（调用方应先校验非空）。
 */
export function buildMergedConversation(convs: Conversation[], opts: MergeOptions): Conversation {
  const L = exportLabels(opts.locale)
  const messages: Message[] = []
  const tocLines: string[] = []

  convs.forEach((c, ci) => {
    const no = ci + 1
    const title = chapterTitle(c, opts.locale)
    tocLines.push(`${no}. ${title}`)

    // 章元信息（来源/模型/时间）。两空格 + 换行 = Markdown 软换行，在 PDF/Word 退化为普通换行。
    const meta: string[] = [`**${L.source}**: ${platformName(c.platform, opts.locale)}${c.url ? ` · ${c.url}` : ''}`]
    if (c.model) meta.push(`**${L.model}**: ${c.model}`)
    meta.push(`**${L.exportTime}**: ${c.capturedAt}`)

    messages.push({
      id: `chapter-${ci}`,
      role: 'system',
      content: [
        { type: 'heading', level: 1, text: `${no}. ${title}` },
        { type: 'paragraph', text: meta.join('  \n') },
      ],
    })

    for (const m of c.messages) messages.push({ ...m, id: `${ci}-${m.id}` })
  })

  const preface = opts.toc === false ? undefined : `**${L.toc}**\n\n${tocLines.join('\n')}`

  return {
    schemaVersion: SCHEMA_VERSION,
    // 合并文档无单一来源平台/URL：platform 取首章（仅影响文档头平台名，各章自带来源行）。
    platform: convs[0]?.platform ?? 'chatgpt',
    title: opts.title,
    url: '',
    capturedAt: opts.capturedAt,
    preface,
    messages,
  }
}
