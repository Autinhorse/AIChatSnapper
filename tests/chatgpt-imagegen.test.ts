import { beforeEach, describe, expect, it } from 'vitest'
import { chatgptAdapter } from '@/content/adapters/chatgpt'
import type { ImageBlock } from '@/shared/conversation'

// ❌ 真实结构：ChatGPT 生成图回合【没有 data-message-author-role 节点】，图在独立
// <div id="image-…">（imagegen 组件）里，与 role 节点同属一个 conversation-turn。
// 旧选择器 [data-message-author-role] 漏掉整个图回合 → PDF 无图无占位。
// 新选择器额外纳入 [id^="image-"]，把纯图回合也抽成 assistant 的 image 消息。
describe('ChatGPT 生成图抽取（无 role 节点的纯图回合）', () => {
  beforeEach(() => {
    document.title = '生成办公室风格 - ChatGPT'
    document.body.innerHTML = `
      <section data-testid="conversation-turn-1" data-turn="user">
        <div data-message-author-role="user" data-message-id="u1">
          <div class="whitespace-pre-wrap">画一张办公室</div>
        </div>
      </section>
      <section data-testid="conversation-turn-2" data-turn="assistant">
        <div class="group/imagegen-image" id="image-df98772e">
          <div role="button"><div><div>
            <img alt="Generated image: Kawaii pastel office" src="https://chatgpt.com/backend-api/estuary/content?id=file_abc&sig=xyz">
          </div></div></div>
        </div>
      </section>`
  })

  it('纯图回合（无 role 节点）被抽成 assistant 的 image 消息', async () => {
    const conv = await chatgptAdapter.extract()
    const imgMsg = conv.messages.find((m) => m.role === 'assistant' && m.content.some((b) => b.type === 'image'))
    expect(imgMsg).toBeTruthy()
    const img = imgMsg!.content.find((b): b is ImageBlock => b.type === 'image')!
    expect(img.src).toBe('https://chatgpt.com/backend-api/estuary/content?id=file_abc&sig=xyz')
    expect(img.alt).toContain('Generated image')
  })

  it('用户提问与图各成一条消息（共 2 条）', async () => {
    const conv = await chatgptAdapter.extract()
    expect(conv.messages.length).toBe(2)
    expect(conv.messages.some((m) => m.role === 'user' && m.content.some((b) => b.type === 'paragraph'))).toBe(true)
  })

  it('id^="image-" 误命中的无图元素被过滤（空内容不留消息）', async () => {
    document.body.innerHTML = `
      <div id="image-toolbar-xyz"><button>编辑</button></div>
      <section data-testid="conversation-turn-1" data-turn="user">
        <div data-message-author-role="user"><div class="whitespace-pre-wrap">你好</div></div>
      </section>`
    const conv = await chatgptAdapter.extract()
    expect(conv.messages.length).toBe(1) // 只有用户消息，空的 image-toolbar 被滤掉
  })
})

describe('ChatGPT 用户上传图抽取（user 回合的附件 img）', () => {
  it('用户上传图（节点内 img，文本外的附件）被抽成 image 块，置于文本前', async () => {
    document.title = '看图 - ChatGPT'
    document.body.innerHTML = `
      <section data-testid="conversation-turn-1" data-turn="user">
        <div data-message-author-role="user" data-message-id="u1">
          <div class="flex">
            <a href="#"><img alt="photo.png" src="https://chatgpt.com/backend-api/files/file_up1/thumb?sig=aaa"></a>
          </div>
          <div class="whitespace-pre-wrap">这张图是什么？</div>
        </div>
      </section>`
    const conv = await chatgptAdapter.extract()
    const u = conv.messages.find((m) => m.role === 'user')!
    expect(u.content[0]).toMatchObject({ type: 'image', src: 'https://chatgpt.com/backend-api/files/file_up1/thumb?sig=aaa' })
    expect(u.content.some((b) => b.type === 'paragraph' && b.text === '这张图是什么？')).toBe(true)
  })

  it('同 src 去重 + 非 http/blob 的 img（如 data:svg 图标）被跳过', async () => {
    document.body.innerHTML = `
      <section data-testid="conversation-turn-1" data-turn="user">
        <div data-message-author-role="user" data-message-id="u2">
          <img alt="" src="data:image/svg+xml;base64,PHN2Zz4=">
          <img alt="a" src="https://chatgpt.com/backend-api/files/file_x/thumb">
          <img alt="a2" src="https://chatgpt.com/backend-api/files/file_x/thumb">
          <div class="whitespace-pre-wrap">两张引用同一文件</div>
        </div>
      </section>`
    const conv = await chatgptAdapter.extract()
    const u = conv.messages.find((m) => m.role === 'user')!
    const imgs = u.content.filter((b) => b.type === 'image')
    expect(imgs.length).toBe(1) // data:svg 跳过 + 同 src 去重 → 仅 1
  })
})
