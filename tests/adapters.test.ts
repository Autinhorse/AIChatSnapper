import { beforeEach, describe, expect, it } from 'vitest'
import { chatgptAdapter } from '@/content/adapters/chatgpt'
import { claudeAdapter } from '@/content/adapters/claude'
import { geminiAdapter } from '@/content/adapters/gemini'
import { serialize } from '@/shared/serializers'
import { CHATGPT_HTML, CLAUDE_HTML, GEMINI_HTML } from './fixtures'

// jsdom 环境下滚动退化为一遍采集；fixture 全部挂载 → 等价完整抽取。

describe('ChatGPT adapter', () => {
  beforeEach(() => {
    document.body.innerHTML = CHATGPT_HTML
    document.title = '测试对话 - ChatGPT'
  })

  it('extracts both turns in order with correct roles', async () => {
    const conv = await chatgptAdapter.extract()
    expect(conv.platform).toBe('chatgpt')
    expect(conv.title).toBe('测试对话')
    expect(conv.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
  })

  it('captures code block language and drops the language-label noise', async () => {
    const conv = await chatgptAdapter.extract()
    const md = serialize(conv, 'markdown').content
    expect(md).toContain('```python')
    expect(md).toContain('print("hi")')
    // 语言标签 div 不应变成游离段落
    expect(md).not.toMatch(/^\s*python\s*$/m)
  })

  it('preserves nested ordered/unordered list', async () => {
    const conv = await chatgptAdapter.extract()
    const list = conv.messages[1].content.find((b) => b.type === 'list')
    expect(list).toBeTruthy()
    expect(list?.type === 'list' && list.items[1].sublist?.ordered).toBe(false)
  })
})

describe('Claude adapter', () => {
  beforeEach(() => {
    document.body.innerHTML = CLAUDE_HTML
    document.title = '测试 - Claude'
  })

  it('extracts user + assistant (font-claude-response), no empty html block', async () => {
    const conv = await claudeAdapter.extract()
    expect(conv.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
    // 空 div.overflow-hidden 不应产出块
    const hasHtmlBlock = conv.messages[1].content.some((b) => b.type === 'html')
    expect(hasHtmlBlock).toBe(false)
  })

  it('extracts code + table', async () => {
    const conv = await claudeAdapter.extract()
    const md = serialize(conv, 'markdown').content
    expect(md).toContain('```powershell')
    expect(md).toContain('| 列A | 列B |')
    expect(md).not.toMatch(/^\s*powershell\s*$/m)
  })
})

describe('Gemini adapter', () => {
  beforeEach(() => {
    document.body.innerHTML = GEMINI_HTML
    document.title = 'AI 设计 - Google Gemini'
  })

  it('extracts turns and strips the sr-only "You said" label', async () => {
    const conv = await geminiAdapter.extract()
    expect(conv.title).toBe('AI 设计')
    expect(conv.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
    const userText = JSON.stringify(conv.messages[0].content)
    expect(userText).toContain('Gemini 的问题')
    expect(userText).not.toContain('You said')
  })
})
