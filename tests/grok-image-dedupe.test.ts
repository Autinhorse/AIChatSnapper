import { describe, expect, it } from 'vitest'
import { domToBlocks } from '@/content/dom-to-blocks'
import type { ImageBlock } from '@/shared/conversation'

// ❌ 真实结构（Grok 生成图，2026-06-04 真机 HTML 核对）：每张图用「模糊背景层 + 真图」两个同 src <img> 叠放：
//   <div class="relative rounded-2xl ...">
//     <div class="absolute inset-0"><img class="absolute object-cover ..." src="…/x.jpg"></div>  ← 背景
//     <img class="object-cover relative z-[200] ..." src="…/x.jpg">                                ← 真图
//   </div>
// walker 两个 <img> 都抽 → 同一张图在 PDF/Word 里重复两遍。修复：domToBlocks 折叠【相邻同 src】图片块。
function blocksOf(html: string): ReturnType<typeof domToBlocks> {
  const root = document.createElement('div')
  root.innerHTML = html
  return domToBlocks(root)
}
const imagesOf = (html: string): ImageBlock[] =>
  blocksOf(html).filter((b): b is ImageBlock => b.type === 'image')

const SRC = 'https://imagine-public.x.ai/imagine-public/share-images/uuid.jpg'

describe('Grok 生成图「背景层 + 真图」同 src 相邻去重', () => {
  it('背景层 + 真图同 src → 只保留一张', () => {
    const imgs = imagesOf(`
      <div class="response-content-markdown">
        <div class="relative group/image">
          <div class="relative rounded-2xl overflow-hidden">
            <div class="absolute inset-0"><img class="absolute object-cover" alt="" src="${SRC}"></div>
            <img class="object-cover relative z-[200]" alt="" src="${SRC}">
          </div>
        </div>
      </div>`)
    expect(imgs.length).toBe(1)
    expect(imgs[0].src).toBe(SRC)
  })

  it('图被包在 <p> 里（Grok 真机结构）仍能抽出', () => {
    // 真机祖先链：img < div.absolute.inset-0 < div.rounded-2xl < div.group/image < div.min-w-0
    //   < div.flex(row) < div.flex(col) < P < .response-content-markdown
    // ⚠️ <p> 内含 <div> 只能【程序构造】——innerHTML 的 HTML 解析器会按内容模型把 <p> 在 <div> 前自动闭合
    //   （p 不能含 div），故必须用 DOM API appendChild 复刻 React 构造的真机结构。
    // walker 的 case 'p' 只取内联文本、不处理 <img> → 旧逻辑漏图。pushContentImages 救出。
    const rcm = document.createElement('div')
    rcm.className = 'response-content-markdown'
    const p = document.createElement('p')
    const card = document.createElement('div')
    const backdrop = document.createElement('div')
    const img1 = document.createElement('img')
    img1.setAttribute('src', SRC)
    backdrop.appendChild(img1)
    const img2 = document.createElement('img')
    img2.setAttribute('src', SRC)
    card.appendChild(backdrop)
    card.appendChild(img2)
    p.appendChild(card)
    rcm.appendChild(p)
    const imgs = domToBlocks(rcm).filter((b): b is ImageBlock => b.type === 'image')
    expect(imgs.length).toBe(1)
    expect(imgs[0].src).toBe(SRC)
  })

  it('两张【不同 src】的相邻图都保留（不误并）', () => {
    const imgs = imagesOf(`
      <div class="markdown">
        <img src="https://cdn.example.com/a.png">
        <img src="https://cdn.example.com/b.png">
      </div>`)
    expect(imgs.map((b) => b.src)).toEqual([
      'https://cdn.example.com/a.png',
      'https://cdn.example.com/b.png',
    ])
  })

  it('同 src 但中间隔着文字 → 不去重（不同回合合法复用同图）', () => {
    const imgs = imagesOf(`
      <div class="markdown">
        <img src="${SRC}">
        <p>中间有正文</p>
        <img src="${SRC}">
      </div>`)
    expect(imgs.length).toBe(2)
  })
})
