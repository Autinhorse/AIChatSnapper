import { describe, expect, it } from 'vitest'
import { domToBlocks } from '@/content/dom-to-blocks'
import type { CodeBlock } from '@/shared/conversation'

// ChatGPT 用 CodeMirror 渲染代码块：每行 <span>…</span><br>，换行是 <br>、不是 \n 文本节点。
// textContent 不含 \n → 旧实现把多行 ASCII 框线表拼成一行（用户实测乱码）。codeTextOf 应还原 \n。
function firstCode(html: string): CodeBlock {
  const root = document.createElement('div')
  root.innerHTML = html
  const blocks = domToBlocks(root)
  const code = blocks.find((b): b is CodeBlock => b.type === 'code')
  if (!code) throw new Error('no code block extracted')
  return code
}

describe('代码块换行还原（codeTextOf）', () => {
  it('CodeMirror <span>…</span><br> 结构：按 <br> 还原换行', () => {
    const code = firstCode(
      '<pre><code><span>┌────┐</span><br><span>│ A  │</span><br><span>└────┘</span></code></pre>',
    )
    expect(code.code).toBe('┌────┐\n│ A  │\n└────┘')
  })

  it('.cm-line 按行成块结构：行结尾补换行', () => {
    const code = firstCode(
      '<pre><code><div class="cm-line">line1</div><div class="cm-line">line2</div><div class="cm-line">line3</div></code></pre>',
    )
    expect(code.code).toBe('line1\nline2\nline3')
  })

  it('保留对齐用的多个连续空格', () => {
    const code = firstCode('<pre><code><span>│ Today    │</span><br><span>│ X        │</span></code></pre>')
    expect(code.code).toBe('│ Today    │\n│ X        │')
  })

  it('传统 <pre> 内含真实 \\n 文本节点：原样保留，不重复加换行', () => {
    const code = firstCode('<pre><code>a\nb\nc</code></pre>')
    expect(code.code).toBe('a\nb\nc')
  })
})
