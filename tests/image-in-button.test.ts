import { describe, expect, it } from 'vitest'
import { domToBlocks } from '@/content/dom-to-blocks'
import type { ImageBlock } from '@/shared/conversation'

// ❌ 真实结构（Gemini 生成图）：图的 <img> 包在 <button class="image-button"> 里供「点击放大」。
// 旧 walker 把所有 <button>/role=button 整块跳过 → 图被丢、连占位都没有（用户实测 Gemini 导出无图）。
// 修复：跳过交互按钮前先把其中的【内容图片】救出来（http/blob/data，排除 svg 图标）。
function imagesOf(html: string): ImageBlock[] {
  const root = document.createElement('div')
  root.innerHTML = html
  return domToBlocks(root).filter((b): b is ImageBlock => b.type === 'image')
}

describe('button 包裹的内容图片救出（Gemini 生成图）', () => {
  it('提取 <button> 内的生成图（blob: src），不随按钮一起丢', () => {
    const imgs = imagesOf(`
      <div class="markdown">
        <p>这是生成的图片：</p>
        <single-image class="generated-image">
          <div class="image-container"><div class="overlay-container">
            <button class="image-button">
              <img class="image loaded" alt=", AI generated" src="blob:https://gemini.google.com/uuid-1">
            </button>
          </div></div>
        </single-image>
      </div>`)
    expect(imgs.length).toBe(1)
    expect(imgs[0].src).toBe('blob:https://gemini.google.com/uuid-1')
  })

  it('复制/工具按钮里的 svg 图标不被误当成图片', () => {
    const imgs = imagesOf(`
      <div class="markdown">
        <p>正文</p>
        <button aria-label="复制"><img src="https://cdn.example.com/copy-icon.svg" alt="copy"></button>
        <button class="tool"><svg viewBox="0 0 24 24"></svg></button>
      </div>`)
    expect(imgs.length).toBe(0)
  })

  it('普通 <img>（非按钮包裹）仍正常抽取', () => {
    const imgs = imagesOf(`<div class="markdown"><img src="https://cdn.example.com/pic.png" alt="图"></div>`)
    expect(imgs.length).toBe(1)
    expect(imgs[0].src).toBe('https://cdn.example.com/pic.png')
  })
})

describe('favicon / 站点图标服务图不抽取（搜索引文来源小图标）', () => {
  it('跳过 google s2 favicons 与 /favicon.ico，但保留同段内容图', () => {
    const imgs = imagesOf(`
      <div class="markdown">
        <p>据多家媒体报道：</p>
        <img src="https://www.google.com/s2/favicons?domain=https://www.reuters.com&sz=128" alt="Reuters">
        <img src="https://example.com/favicon.ico" alt="">
        <img src="https://cdn.example.com/chart.png" alt="图表">
      </div>`)
    expect(imgs.map((i) => i.src)).toEqual(['https://cdn.example.com/chart.png'])
  })

  it('isFaviconSrc 判据', async () => {
    const { isFaviconSrc } = await import('@/shared/image-hosts')
    expect(isFaviconSrc('https://www.google.com/s2/favicons?domain=https://x.com&sz=128')).toBe(true)
    expect(isFaviconSrc('https://site.com/path/favicon.png')).toBe(true)
    expect(isFaviconSrc('https://cdn.example.com/photo.png')).toBe(false)
    expect(isFaviconSrc('https://oaiusercontent.com/a/generated.webp')).toBe(false)
  })
})
