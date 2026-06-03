import { describe, expect, it } from 'vitest'
import { mistralAdapter } from '@/content/adapters/mistral'

// ❌ 一条 Mistral 助手回复被拆成多个 markdown-container-style 段（引言一段、表格/数据另一段）。
// querySelector 单数只取首段 → 表格及之后内容全丢（用户实测 GDP 对比表后信息消失）。
// 修复：全取所有顶层 markdown 段拼接。
describe('Mistral 多 markdown 段助手回复（表格被拆成独立段）', () => {
  it('全取所有 markdown 段，不丢表格后内容', async () => {
    document.title = '测试 - Le Chat'
    document.body.innerHTML = `
      <div data-message-author-role="user"><div class="whitespace-pre-wrap">给我 GDP 对比</div></div>
      <div data-message-author-role="assistant">
        <div class="select-none"><div class="markdown-container-style"><p>以下是过去5年的 GDP 对比数据：</p></div></div>
        <div class="select-none"><div class="markdown-container-style">
          <table><thead><tr><th>年份</th><th>中国</th></tr></thead><tbody><tr><td>2021</td><td>17.8</td></tr></tbody></table>
          <p>数据来源：公开统计。</p>
        </div></div>
      </div>`
    const conv = await mistralAdapter.extract()
    const a = conv.messages.find((m) => m.role === 'assistant')!
    const text = JSON.stringify(a.content)
    expect(text).toContain('以下是过去5年') // 引言（段1）
    expect(text).toContain('数据来源') // 表格后内容（段2）—— 旧逻辑会丢
    expect(a.content.some((b) => b.type === 'table')).toBe(true) // 表格本身（段2）
  })
})
