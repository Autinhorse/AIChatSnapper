import { beforeEach, describe, expect, it } from 'vitest'
import { qwenAdapter } from '@/content/adapters/qwen'
import { serialize } from '@/shared/serializers'

// 回归：千问（qianwen.com / tongyi.com）生成图回答里，每张图带悬浮操作菜单
// `<div class="popMenuItem-…" data-sc-action="onClick"><span>…</span><span class="popMenuItemTip-…">添加到对话/下载</span></div>`
// 非 <button>/role=button、walker 拦不住 → 「添加到对话」「下载」被当正文抽进来（用户实测 qianwen.com 内容多了）。
// 修复：qwen 适配器经 bodyBlocks 的 excludeSelector 在抽取前剥掉 `[class*="popMenuItem"]`，图片/正文保留。
describe('qwen 图片操作菜单噪音', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="message-select-wrapper-question-1a">
        <div class="question-text-card-2b">根据日式卡通风格生成一个办公室</div>
      </div>
      <div class="message-select-wrapper-answer-3c">
        <div class="markdown-pc-special-class-4d">
          <p>没问题，这就为您绘制一个办公室！</p>
          <div class="imageItem-5e">
            <img class="image-6f" data-sc-action="onClick" src="https://img.example.com/office.png" alt="生成的图片" />
            <div class="popMenu-7g">
              <div class="popMenuItem-8h" data-sc-action="onClick"><span class="popMenuItemIcon-9i"><svg></svg></span><span class="popMenuItemTip-0j">添加到对话</span></div>
              <div class="popMenuItem-8h" data-sc-action="onClick"><span class="popMenuItemIcon-9i"><svg></svg></span><span class="popMenuItemTip-0j">下载</span></div>
            </div>
          </div>
        </div>
      </div>`
    document.title = '生成办公室 - 通义千问'
  })

  it('剥掉「添加到对话/下载」菜单文字，但保留正文与图片', async () => {
    const conv = await qwenAdapter.extract()
    expect(conv.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
    const md = serialize(conv, 'markdown').content
    expect(md).toContain('没问题，这就为您绘制一个办公室')
    expect(md).not.toContain('添加到对话')
    expect(md).not.toContain('下载')
    // 图片块仍在
    const imgs = conv.messages[1].content.filter((b) => b.type === 'image')
    expect(imgs.length).toBe(1)
    expect(imgs[0].type === 'image' && imgs[0].src).toBe('https://img.example.com/office.png')
  })
})
