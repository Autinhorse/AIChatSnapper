import { beforeEach, describe, expect, it } from 'vitest'
import { kimiAdapter } from '@/content/adapters/kimi'

// 回归：Kimi 的内容图（代码解释器工具结果图 + 用户上传附件）是 `img.image-main`、在 `.markdown` 之外
// （.toolcall-container/.ipython-images-list 与 .attachment-list 里）→ bodyBlocks(.markdown) 够不到、
// 导出无图（用户实测 PDF 无图、只剩「tool result image 1」占位）。修复：segmentImages 按段补抓 image-main。
describe('kimi 工具结果图/附件图补抓', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="segment-container">
        <div class="user-content">帮我画一个 GDP 对比图</div>
      </div>
      <div class="segment-container">
        <div class="segment-content-box">
          <div class="markdown"><p>好的，已为你生成 GDP 对比图：</p></div>
          <div class="toolcall-container">
            <div class="ipython-images-container"><div class="ipython-images-list">
              <span class="image-wrapper"><img class="image-main set-img-position is-cover" alt="tool result image 1" src="https://cdn.kimi.test/gdp_chart.png" /></span>
            </div></div>
          </div>
        </div>
      </div>
      <div class="segment-container">
        <div class="user-content">看看这张图
          <div class="attachment-list"><div class="attachment-list-image"><div class="image-thumbnail">
            <span class="image-wrapper"><img class="image-main is-cover" alt="" src="https://cdn.kimi.test/upload.png" /></span>
          </div></div></div>
        </div>
      </div>`
    document.title = 'GDP 对比 - Kimi'
  })

  it('补抓 .markdown 外的工具结果图（assistant）与附件图（user）', async () => {
    const conv = await kimiAdapter.extract()
    const imgs = conv.messages.flatMap((m) => m.content).filter((b) => b.type === 'image')
    const srcs = imgs.map((b) => (b.type === 'image' ? b.src : ''))
    expect(srcs).toContain('https://cdn.kimi.test/gdp_chart.png')
    expect(srcs).toContain('https://cdn.kimi.test/upload.png')
    // 工具结果图归到 assistant 消息
    const assistant = conv.messages.find((m) => m.role === 'assistant')
    expect(assistant?.content.some((b) => b.type === 'image' && b.src === 'https://cdn.kimi.test/gdp_chart.png')).toBe(true)
  })
})

// 回归：Kimi 表格渲染带工具栏 header.table-actions（.table-title「segment.table」未译 i18n key + 下载/复制
// 图标 SVG + 「common.copy」文案）在 .markdown 内 → 旧 bodyBlocks 把这些 UI 噪音当正文抽出（文字泄漏 +
// 图标 SVG 被 PDF 放大成整页）。修复：bodyBlocks 传 excludeSelector 剥 .table-actions。
describe('kimi 表格工具栏噪音剥离', () => {
  it('剥掉 .table-actions（segment.table/common.copy 文字 + 图标 SVG），保留真表格', async () => {
    document.body.innerHTML = `
      <div class="segment-container">
        <div class="markdown">
          <p>对比如下：</p>
          <div class="table markdown-table">
            <header class="table-actions"><div class="table-actions-content">
              <span class="table-title">segment.table</span>
              <div class="icon-button"><svg class="iconify" width="16" height="16" viewBox="0 0 1024 1024"><path d="M512 64l100 100 200 200 12 50 4 80 0 200 0 77 36 75z"/></svg></div>
              <div class="simple-button size-small"><svg width="16" height="16" viewBox="0 0 1024 1024"><path d="M512 64l100 100z"/></svg><span>common.copy</span></div>
            </div></header>
            <table><thead><tr><th>年份</th><th>中国</th></tr></thead><tbody><tr><td>2024</td><td>18</td></tr></tbody></table>
          </div>
        </div>
      </div>`
    document.title = 'GDP - Kimi'
    const conv = await kimiAdapter.extract()
    const blocks = conv.messages.flatMap((m) => m.content)
    const texts = blocks.filter((b) => b.type === 'paragraph').map((b) => (b.type === 'paragraph' ? b.text : '')).join('\n')
    expect(texts).not.toContain('segment.table')
    expect(texts).not.toContain('common.copy')
    expect(blocks.some((b) => b.type === 'svg')).toBe(false) // 工具栏图标不当内容 SVG
    expect(blocks.some((b) => b.type === 'table')).toBe(true) // 真表格保留
  })
})
