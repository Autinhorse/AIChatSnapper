import { describe, expect, it } from 'vitest'
import { geminiAdapter } from '@/content/adapters/gemini'
import type { ImageBlock } from '@/shared/conversation'

// ❌ 真实结构：Gemini 生成图（Imagen）在 <generated-image><single-image><button class=image-button>
//   <img src="blob:…">。live 抽取时该图不在 el.querySelector('.markdown') 返回的容器内（Angular 动态结构）
//   且 <img> 包在 button 里 → domToBlocks 漏掉。geminiAdapter 直接扫整个 model-response 补抓。
describe('Gemini 生成图抽取（扫 model-response 的 single/generated-image）', () => {
  it('blob: 生成图被抽成 assistant 的 image 块（即便不在 .markdown 内）', async () => {
    document.title = '经典科学与数学公式分享 - Google Gemini'
    document.body.innerHTML = `
      <user-query><div class="query-text">画几个公式配图</div></user-query>
      <model-response>
        <div class="markdown"><p>这是为你生成的图：</p></div>
        <response-element><generated-image><single-image class="generated-image">
          <div class="image-container"><button class="image-button">
            <img class="image loaded" alt=", AI generated" src="blob:https://gemini.google.com/uuid-1">
          </button></div>
        </single-image></generated-image></response-element>
      </model-response>`
    const conv = await geminiAdapter.extract()
    const a = conv.messages.find((m) => m.role === 'assistant')!
    const img = a.content.find((b): b is ImageBlock => b.type === 'image')
    expect(img).toBeTruthy()
    expect(img!.src).toBe('blob:https://gemini.google.com/uuid-1')
  })

  it('同 src 不重复（domToBlocks 已抽到的不再补）', async () => {
    document.body.innerHTML = `
      <model-response>
        <div class="markdown">
          <single-image><img src="blob:https://gemini.google.com/dup" alt="x"></single-image>
        </div>
      </model-response>`
    const conv = await geminiAdapter.extract()
    const a = conv.messages.find((m) => m.role === 'assistant')!
    expect(a.content.filter((b) => b.type === 'image').length).toBe(1)
  })
})
