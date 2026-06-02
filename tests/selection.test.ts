import { beforeEach, describe, expect, it } from 'vitest'
import { chatgptAdapter } from '@/content/adapters/chatgpt'
import { messageKey } from '@/content/adapters/shared'

// M7 选择性导出：抽取层按 messageKey 过滤（adapter.extract({keep})）。
// 用带 data-message-id 的 ChatGPT 式 DOM，使 key === id 可预测对齐。
const HTML = `
  <div data-message-author-role="user" data-message-id="m1"><div class="whitespace-pre-wrap">问题一</div></div>
  <div data-message-author-role="assistant" data-message-id="m2"><div class="markdown"><p>回答一</p></div></div>
  <div data-message-author-role="user" data-message-id="m3"><div class="whitespace-pre-wrap">问题二</div></div>
  <div data-message-author-role="assistant" data-message-id="m4"><div class="markdown"><p>回答二</p></div></div>
`

describe('selective export filtering (adapter.extract keep)', () => {
  beforeEach(() => {
    document.body.innerHTML = HTML
    document.title = '选择测试 - ChatGPT'
  })

  it('extracts all four messages when no keep is given', async () => {
    const conv = await chatgptAdapter.extract()
    expect(conv.messages.map((m) => m.id)).toEqual(['m1', 'm2', 'm3', 'm4'])
  })

  it('keep:false drops everything; keep:true keeps everything', async () => {
    expect((await chatgptAdapter.extract({ keep: () => false })).messages).toEqual([])
    expect((await chatgptAdapter.extract({ keep: () => true })).messages.length).toBe(4)
  })

  it('keeps only the selected keys (allExcept-style filter)', async () => {
    const deselected = new Set(['m2', 'm3'])
    const conv = await chatgptAdapter.extract({ keep: (k) => !deselected.has(k) })
    expect(conv.messages.map((m) => m.id)).toEqual(['m1', 'm4'])
  })

  it('keeps only the selected keys (only-style filter)', async () => {
    const selected = new Set(['m3'])
    const conv = await chatgptAdapter.extract({ keep: (k) => selected.has(k) })
    expect(conv.messages.map((m) => m.id)).toEqual(['m3'])
  })

  it('messageKey aligns with the extracted id when data-message-id is present', () => {
    const el = document.querySelector<HTMLElement>('[data-message-id="m3"]')!
    expect(messageKey(el, chatgptAdapter.roleOf(el))).toBe('m3')
  })

  it('adapter exposes the message selector used by the selection UI', () => {
    // 选择器含 role 节点 + imagegen 容器（[id^="image-"]），后者纳入纯图回合。
    expect(chatgptAdapter.messageSelector).toBe('[data-message-author-role], [id^="image-"]')
    const els = document.querySelectorAll(chatgptAdapter.messageSelector)
    expect(els.length).toBe(4) // 该 fixture 无 imagegen 容器 → 仍 4 条
  })
})
