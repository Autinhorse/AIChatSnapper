import { beforeEach, describe, expect, it } from 'vitest'
import { chatgptAdapter } from '@/content/adapters/chatgpt'
import { claudeAdapter } from '@/content/adapters/claude'
import { geminiAdapter } from '@/content/adapters/gemini'
import { deepseekAdapter } from '@/content/adapters/deepseek'
import { grokAdapter } from '@/content/adapters/grok'
import { perplexityAdapter } from '@/content/adapters/perplexity'
import { doubaoAdapter } from '@/content/adapters/doubao'
import { kimiAdapter } from '@/content/adapters/kimi'
import { mistralAdapter } from '@/content/adapters/mistral'
import { qwenAdapter } from '@/content/adapters/qwen'
import { serialize } from '@/shared/serializers'
import { CHATGPT_HTML, CLAUDE_HTML, GEMINI_HTML, DEEPSEEK_HTML, GROK_HTML, PERPLEXITY_HTML, DOUBAO_HTML, KIMI_HTML, MISTRAL_HTML, QWEN_HTML } from './fixtures'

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

  it('excludes Claude thinking/reasoning blocks (outside .standard-markdown)', async () => {
    const conv = await claudeAdapter.extract()
    expect(JSON.stringify(conv)).not.toContain('THINKING_SHOULD_BE_EXCLUDED')
  })

  // 回归：.standard-markdown 把多个 katex-display 与段落并列作直接子节点时，
  // 不能把整段正文塌缩成第一个公式（曾导致最后一条助手消息只剩 E=mc²、丢掉其余公式与正文）。
  it('keeps all display formulas AND trailing paragraphs (no collapse to first formula)', async () => {
    const conv = await claudeAdapter.extract()
    const blocks = conv.messages[1].content
    const maths = blocks.filter((b) => b.type === 'math').map((b) => (b as { latex: string }).latex)
    expect(maths).toEqual(['E = mc^2', 'F = G\\frac{m_1 m_2}{r^2}'])
    // 公式之后的正文与表格不能被吞掉
    expect(JSON.stringify(blocks)).toContain('公式后面还有正文，不能被吞掉')
    expect(blocks.some((b) => b.type === 'table')).toBe(true)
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

  it('extracts LaTeX from Gemini data-math (block + inline), not flattened text', async () => {
    const conv = await geminiAdapter.extract()
    const blocks = conv.messages[1].content
    // 块公式 → math 块，原始 LaTeX 来自 data-math
    expect(blocks.some((b) => b.type === 'math' && b.latex === 'E = mc^2')).toBe(true)
    // 行内公式 → 段落里的 $E$（不是被拍扁的 katex-html 文本）
    const paras = blocks.filter((b) => b.type === 'paragraph').map((b) => (b as { text: string }).text)
    expect(paras.some((t) => t.includes('$E$'))).toBe(true)
    // 不应混入拍扁的视觉文本 E=mc2
    expect(JSON.stringify(blocks)).not.toContain('E=mc2')
  })
})

describe('DeepSeek adapter', () => {
  beforeEach(() => {
    document.body.innerHTML = DEEPSEEK_HTML
    document.title = '慕尼黑协定简介及背景 - DeepSeek'
  })

  it('extracts user + assistant by content container (not fragile hash class)', async () => {
    const conv = await deepseekAdapter.extract()
    expect(conv.platform).toBe('deepseek')
    expect(conv.title).toBe('慕尼黑协定简介及背景') // 去掉 “- DeepSeek” 后缀
    expect(conv.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
    expect(JSON.stringify(conv.messages[0].content)).toContain('DeepSeek 的问题')
  })

  it('extracts assistant code block + display formula (KaTeX annotation) + trailing text', async () => {
    const conv = await deepseekAdapter.extract()
    const md = serialize(conv, 'markdown').content
    expect(md).toContain('```') // 代码围栏
    expect(md).toContain('print("hi")')
    expect(md).toContain('$$\nE = mc^2\n$$') // 块公式取原文 LaTeX
    expect(md).toContain('公式后面还有正文，不能被吞掉')
    expect(md).not.toMatch(/^\s*python\s*$/m) // 代码 banner 不应变游离段落
  })
})

describe('Grok adapter', () => {
  beforeEach(() => {
    document.body.innerHTML = GROK_HTML
    document.title = '慕尼黑协定：绥靖政策与二战爆发 - Grok'
  })

  it('extracts user/assistant by bg-surface-l1 bubble class', async () => {
    const conv = await grokAdapter.extract()
    expect(conv.platform).toBe('grok')
    expect(conv.title).toBe('慕尼黑协定：绥靖政策与二战爆发')
    expect(conv.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
    expect(JSON.stringify(conv.messages[0].content)).toContain('Grok 的问题')
  })

  it('excludes "Thought for" reasoning from the default export; includes it when opted in', async () => {
    const md = serialize(await grokAdapter.extract(), 'markdown').content
    expect(md).not.toContain('Thought for') // 思考默认排除
    expect(md).toContain('```')
    expect(md).toContain('print("hi")')
    expect(md).toContain('### 小标题')
    expect(md).toContain('$a^2+b^2=c^2$') // 行内公式取原文 LaTeX
    expect(md).not.toContain('a2+b2=c2') // 不混入拍扁视觉文本

    const withThinking = await grokAdapter.extract({ includeThinking: true })
    const thinking = withThinking.messages[1].content.find((b) => b.type === 'thinking')
    expect(thinking).toBeTruthy()
    expect(JSON.stringify(thinking)).toContain('Thought for')
  })
})

describe('Perplexity adapter', () => {
  beforeEach(() => {
    document.body.innerHTML = PERPLEXITY_HTML
    document.title = 'My question - Perplexity'
  })

  it('extracts query(user) + answer(assistant) in order', async () => {
    const conv = await perplexityAdapter.extract()
    expect(conv.platform).toBe('perplexity')
    expect(conv.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
    expect(JSON.stringify(conv.messages[0].content)).toContain('Perplexity 的问题')
  })

  it('extracts answer code block + display formula (KaTeX annotation)', async () => {
    const md = serialize(await perplexityAdapter.extract(), 'markdown').content
    expect(md).toContain('```')
    expect(md).toContain('print("hi")')
    expect(md).toContain('## 小标题')
    expect(md).toContain('$$\nE=mc^2\n$$') // .katex-display → 块公式
    expect(md).not.toContain('E=mc2') // 不混入拍扁视觉文本
  })
})

describe('Doubao adapter', () => {
  beforeEach(() => {
    document.body.innerHTML = DOUBAO_HTML
    document.title = '慕尼黑协定介绍 - 豆包'
  })

  it('extracts user(.whitespace-pre-wrap) + assistant([data-render-engine]) in order', async () => {
    const conv = await doubaoAdapter.extract()
    expect(conv.platform).toBe('doubao')
    expect(conv.title).toBe('慕尼黑协定介绍')
    expect(conv.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
    expect(JSON.stringify(conv.messages[0].content)).toContain('豆包 的问题')
  })

  it('extracts assistant code / heading / list (non-formula content)', async () => {
    const md = serialize(await doubaoAdapter.extract(), 'markdown').content
    expect(md).toContain('```')
    expect(md).toContain('print("hi")')
    expect(md).toContain('### 小标题')
    expect(md).toContain('- 项一')
  })
})

describe('Mistral adapter', () => {
  beforeEach(() => {
    document.body.innerHTML = MISTRAL_HTML
    document.title = 'New chat'
  })

  it('extracts roles via data-message-author-role; user text excludes timestamp', async () => {
    const conv = await mistralAdapter.extract()
    expect(conv.platform).toBe('mistral')
    expect(conv.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
    const userText = JSON.stringify(conv.messages[0].content)
    expect(userText).toContain('Mistral 的问题')
    expect(userText).not.toContain('4:47pm') // 时间戳兄弟不混入
  })

  it('extracts code(with language) + display formula (KaTeX annotation)', async () => {
    const md = serialize(await mistralAdapter.extract(), 'markdown').content
    expect(md).toContain('```js')
    expect(md).toContain('const a = 1')
    expect(md).toContain('### 小标题')
    expect(md).toContain('$$\nE=mc^2\n$$')
    expect(md).not.toContain('E=mc2')
  })
})

describe('Kimi adapter', () => {
  beforeEach(() => {
    document.body.innerHTML = KIMI_HTML
    document.title = '慕尼黑协定与模块错误 - Kimi'
  })

  it('extracts user(.user-content, no action-button noise) + assistant(.markdown)', async () => {
    const conv = await kimiAdapter.extract()
    expect(conv.platform).toBe('kimi')
    expect(conv.title).toBe('慕尼黑协定与模块错误')
    expect(conv.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
    const userText = JSON.stringify(conv.messages[0].content)
    expect(userText).toContain('Kimi 的问题')
    expect(userText).not.toContain('Edit Copy Share') // 按钮噪声不混入
  })

  it('extracts assistant code(with language) / heading / list', async () => {
    const md = serialize(await kimiAdapter.extract(), 'markdown').content
    expect(md).toContain('```python')
    expect(md).toContain('print("hi")')
    expect(md).toContain('### 小标题')
    expect(md).toContain('- 项一')
  })
})

describe('Qwen (通义千问) adapter', () => {
  beforeEach(() => {
    document.body.innerHTML = QWEN_HTML
    document.title = '千问-阿里 AI 助手'
  })

  it('extracts question(user) + answer(assistant); generic site title falls back to first question', async () => {
    const conv = await qwenAdapter.extract()
    expect(conv.platform).toBe('qwen')
    expect(conv.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
    expect(JSON.stringify(conv.messages[0].content)).toContain('通义 的问题')
    expect(conv.title).toBe('通义 的问题') // 「千问-阿里 AI 助手」是站点名 → 回退首条提问
  })

  it('extracts answer code(with language) / heading / list', async () => {
    const md = serialize(await qwenAdapter.extract(), 'markdown').content
    expect(md).toContain('```python')
    expect(md).toContain('print("hi")')
    expect(md).toContain('### 小标题')
    expect(md).toContain('- 项一')
  })
})
