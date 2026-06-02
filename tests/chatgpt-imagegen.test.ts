import { beforeEach, describe, expect, it } from 'vitest'
import { chatgptAdapter } from '@/content/adapters/chatgpt'
import type { ImageBlock } from '@/shared/conversation'

// ChatGPT 生成图（DALL·E）在 .markdown 之外的 imagegen 组件里 → contentOf 须额外补抓，
// 否则整张图丢失（用户实测 PDF 无图）。jsdom 下 extract 退化为一遍采集。
describe('ChatGPT 生成图抽取（.markdown 之外）', () => {
  beforeEach(() => {
    document.title = '生成办公室风格 - ChatGPT'
    document.body.innerHTML = `
      <div data-message-author-role="user" data-message-id="u1">
        <div class="whitespace-pre-wrap">画一张办公室</div>
      </div>
      <div data-message-author-role="assistant" data-message-id="a1">
        <div class="markdown"><p>给你生成了一张：</p></div>
        <div class="group/imagegen-image" id="image-df98772e">
          <div role="button"><div><div>
            <img alt="Generated image: Kawaii pastel office" src="https://files.oaiusercontent.com/gen-office.png">
          </div></div></div>
        </div>
      </div>`
  })

  it('生成图作为 image 块被抽到（含正确 src/alt），追加在说明文字之后', async () => {
    const conv = await chatgptAdapter.extract()
    const assistant = conv.messages.find((m) => m.role === 'assistant')!
    const img = assistant.content.find((b): b is ImageBlock => b.type === 'image')
    expect(img).toBeTruthy()
    expect(img!.src).toBe('https://files.oaiusercontent.com/gen-office.png')
    expect(img!.alt).toContain('Generated image')
    // 说明文字仍在
    expect(assistant.content.some((b) => b.type === 'paragraph' && b.text.includes('生成了一张'))).toBe(true)
  })

  it('不重复抽取同一张图', async () => {
    const conv = await chatgptAdapter.extract()
    const assistant = conv.messages.find((m) => m.role === 'assistant')!
    const imgs = assistant.content.filter((b) => b.type === 'image')
    expect(imgs.length).toBe(1)
  })
})
