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
