import { describe, expect, it } from 'vitest'
import type { Conversation } from '@/shared/conversation'
import { serialize } from '@/shared/serializers'
import { buildDocDefinition } from '@/shared/pdf/doc-definition'
import { roleLabel, platformName, normalizeLocale, resolveExportLocale, exportLabels } from '@/shared/export-i18n'

// 导出内容多语言（角色名/来源/模型/原始链接/思考过程等随界面语言切换）。M12 UI 已多语，本测锁定导出层本地化。
const conv: Conversation = {
  schemaVersion: 1,
  platform: 'doubao',
  title: '测试',
  url: 'https://www.doubao.com/chat/x',
  capturedAt: '2026-06-10T10:00:00.000Z',
  model: 'doubao-pro',
  messages: [{ id: 'u', role: 'user', content: [{ type: 'paragraph', text: 'hi' }] }],
}

describe('export-i18n 标签与解析', () => {
  it('roleLabel 随语言', () => {
    expect(roleLabel('user', 'zh')).toBe('用户')
    expect(roleLabel('user', 'en')).toBe('User')
    expect(roleLabel('assistant', 'ja')).toBe('アシスタント')
    expect(roleLabel('user', 'ar')).toBe('المستخدم')
  })

  it('platformName：中文品牌名仅 zh，其它语言用罗马名', () => {
    expect(platformName('doubao', 'zh')).toBe('豆包')
    expect(platformName('doubao', 'en')).toBe('Doubao')
    expect(platformName('qwen', 'zh')).toBe('通义千问')
    expect(platformName('qwen', 'fr')).toBe('Qwen')
    expect(platformName('chatgpt', 'zh')).toBe('ChatGPT') // 专有名词各语言一致
  })

  it('normalizeLocale / resolveExportLocale', () => {
    expect(normalizeLocale('zh-CN')).toBe('zh')
    expect(normalizeLocale('en-US')).toBe('en')
    expect(normalizeLocale('xx')).toBe('en') // 不支持回退英文
    expect(resolveExportLocale('ja')).toBe('ja') // 非 auto 直接用
    expect(resolveExportLocale('auto', 'ko-KR')).toBe('ko')
  })

  it('未知 locale 回退英文标签集', () => {
    expect(exportLabels('xx' as never).originalLink).toBe('Original link')
  })
})

describe('序列化器随 locale 本地化', () => {
  it('Markdown 头部标签 + 平台名随语言', () => {
    const en = serialize(conv, 'markdown', 'en').content
    expect(en).toContain('**Source**')
    expect(en).toContain('Doubao')
    expect(en).toContain('**User**')
    const zh = serialize(conv, 'markdown', 'zh').content
    expect(zh).toContain('**来源**')
    expect(zh).toContain('豆包')
    expect(zh).toContain('**用户**')
  })

  it('默认 locale 为英文（不再硬编码中文）', () => {
    const def = serialize(conv, 'txt').content
    expect(def).toContain('Source:')
    expect(def).not.toContain('来源:')
  })

  it('PDF 角色/页脚/页眉元信息随 locale', () => {
    const ja = JSON.stringify(buildDocDefinition(conv, { locale: 'ja', headerMeta: true }))
    expect(ja).toContain('ユーザー') // 角色名
    expect(ja).toContain('エクスポート日時') // 导出时间
    const footerJson = JSON.stringify(
      (buildDocDefinition(conv, { locale: 'ja' }).footer as (c: number, p: number) => unknown)(1, 1),
    )
    expect(footerJson).toContain('元のリンク') // 原始链接
  })
})
