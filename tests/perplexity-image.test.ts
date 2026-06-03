import { describe, expect, it } from 'vitest'
import { perplexityAdapter } from '@/content/adapters/perplexity'
import type { ImageBlock } from '@/shared/conversation'

// ❌ Perplexity 生成图渲染在 .prose 之外、DOM 树里隔很远的独立媒体面板（无稳定锚点）→ domToBlocks(.prose)
//    抓不到（用户实测办公室插画导出无图）。从 .prose 向上找回合容器补抓，守卫单 .prose 防跨回合。
describe('Perplexity 生成图补抓（.prose 之外的媒体面板）', () => {
  it('抽出 .prose 之外、同回合的生成图，过滤模糊副本', async () => {
    document.title = '生成办公室 - Perplexity'
    document.body.innerHTML = `
      <div class="flex flex-col">
        <div class="group/query"><div class="prose">画一个办公室</div></div>
        <div class="wrap">
          <div><div class="prose"><p>好的，这是生成的插画：</p></div></div>
          <div role="region"><div class="media">
            <img alt="梦幻粉彩风办公室插画" class="block object-contain" src="https://pplx-res.cloudinary.com/office.png">
            <img alt="梦幻粉彩风办公室插画" class="absolute inset-0 blur" src="https://pplx-res.cloudinary.com/office-blur.png">
          </div></div>
        </div>
      </div>`
    const conv = await perplexityAdapter.extract()
    const a = conv.messages.find((m) => m.role === 'assistant' && m.content.some((b) => b.type === 'image'))
    expect(a).toBeTruthy()
    const imgs = a!.content.filter((b): b is ImageBlock => b.type === 'image')
    expect(imgs.length).toBe(1) // 模糊背景副本被过滤
    expect(imgs[0].src).toContain('office.png')
    expect(imgs[0].alt).toContain('办公室')
  })

  it('附件缩略（alt=Attachment）/头像不被误抓', async () => {
    document.body.innerHTML = `
      <div class="flex flex-col">
        <div class="wrap"><div class="prose"><p>纯文字回答。</p></div>
          <img alt="Attachment" class="size-6" src="https://x/thumb.jpg">
          <img alt="" class="avatar" src="https://x/avatar.jpg">
        </div>
      </div>`
    const conv = await perplexityAdapter.extract()
    const a = conv.messages.find((m) => m.role === 'assistant')!
    expect(a.content.some((b) => b.type === 'image')).toBe(false)
  })
})
