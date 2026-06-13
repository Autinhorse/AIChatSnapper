import { beforeEach, describe, expect, it } from 'vitest'
import { chatgptAdapter } from '@/content/adapters/chatgpt'
import { serialize } from '@/shared/serializers'
import type { Conversation } from '@/shared/conversation'

// M9：思考过程抽取（includeThinking 开关）。合成 DOM：reasoning 容器 + .markdown 答案。
const HTML = `
  <div data-message-author-role="user" data-message-id="u1"><div class="whitespace-pre-wrap">问题</div></div>
  <div data-message-author-role="assistant" data-message-id="a1">
    <div class="reasoning-panel"><p>先拆解问题，再逐步推导。</p></div>
    <div class="markdown"><p>最终答案是 42。</p></div>
  </div>
`

describe('thinking extraction toggle', () => {
  beforeEach(() => {
    document.body.innerHTML = HTML
    document.title = '推理测试 - ChatGPT'
  })

  it('excludes thinking by default (includeThinking off)', async () => {
    const conv = await chatgptAdapter.extract()
    const assistant = conv.messages[1]
    expect(assistant.content.some((b) => b.type === 'thinking')).toBe(false)
    expect(assistant.content.map((b) => ('text' in b ? b.text : ''))).toContain('最终答案是 42。')
  })

  it('includes thinking before the answer when enabled', async () => {
    const conv = await chatgptAdapter.extract({ includeThinking: true })
    const blocks = conv.messages[1].content
    expect(blocks[0].type).toBe('thinking')
    const thinking = blocks[0]
    expect(thinking.type === 'thinking' && thinking.blocks.some((b) => b.type === 'paragraph' && b.text.includes('逐步推导'))).toBe(true)
    // 答案仍在思考之后
    expect(blocks.some((b) => b.type === 'paragraph' && b.text.includes('42'))).toBe(true)
  })

  it('does not duplicate the answer into thinking (excludeSelector .markdown)', async () => {
    const conv = await chatgptAdapter.extract({ includeThinking: true })
    const thinking = conv.messages[1].content.find((b) => b.type === 'thinking')
    const thinkingText = thinking?.type === 'thinking' ? JSON.stringify(thinking.blocks) : ''
    expect(thinkingText).not.toContain('最终答案')
  })
})

describe('thinking serialization', () => {
  const conv: Conversation = {
    schemaVersion: 1,
    platform: 'chatgpt',
    title: '思考导出',
    url: 'https://chatgpt.com/c/x',
    capturedAt: '2026-05-31T00:00:00.000Z',
    messages: [
      {
        id: 'a',
        role: 'assistant',
        content: [
          { type: 'thinking', blocks: [{ type: 'paragraph', text: '内部推理' }] },
          { type: 'paragraph', text: '对外回答' },
        ],
      },
    ],
  }

  it('markdown wraps thinking in <details>', () => {
    const md = serialize(conv, 'markdown', 'zh').content // 显式 zh 验证「思考过程」标签本地化
    expect(md).toContain('<details>')
    expect(md).toContain('思考过程')
    expect(md).toContain('内部推理')
  })

  it('txt labels thinking', () => {
    const txt = serialize(conv, 'txt', 'zh').content
    expect(txt).toContain('[思考过程]')
    expect(txt).toContain('内部推理')
    // 英文（默认）→ 标签随语言切换。
    expect(serialize(conv, 'txt', 'en').content).toContain('[Thinking]')
  })

  it('json keeps the thinking block', () => {
    const json = serialize(conv, 'json').content
    expect(json).toContain('"thinking"')
    expect(json).toContain('内部推理')
  })
})
