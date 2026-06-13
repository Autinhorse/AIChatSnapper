import { describe, expect, it } from 'vitest'
import { Packer } from 'docx'
import { domToBlocks } from '@/content/dom-to-blocks'
import { serialize } from '@/shared/serializers'
import { buildDocDefinition } from '@/shared/pdf/doc-definition'
import { buildDocx } from '@/shared/docx/doc-builder'
import { previewBodyHtml } from '@/shared/preview'
import type { Conversation, SvgBlock } from '@/shared/conversation'

// Claude 等只能输出矢量图形（内联 <svg>）；正文里的内容 SVG 应抽成 svg 块并各格式导出（PDF 矢量、Word 光栅、MD/预览留源）。
function blocksOf(html: string) {
  const root = document.createElement('div')
  root.innerHTML = html
  return domToBlocks(root)
}

const CONTENT_SVG = `<svg viewBox="0 0 200 120"><title>流程图</title><rect x="10" y="10" width="80" height="40"/><path d="M90 30 H150"/><circle cx="170" cy="30" r="15"/><text x="20" y="35">A</text></svg>`

describe('内联 SVG 抽取（dom-to-blocks）', () => {
  it('内容 SVG 抽成 svg 块，保留源与 alt（title）', () => {
    const blocks = blocksOf(`<div class="markdown"><p>见下图：</p>${CONTENT_SVG}</div>`)
    const svg = blocks.find((b): b is SvgBlock => b.type === 'svg')
    expect(svg).toBeTruthy()
    expect(svg!.svg).toContain('<svg')
    expect(svg!.svg).toContain('xmlns') // 补了命名空间
    expect(svg!.alt).toBe('流程图')
  })

  it('小图标 SVG（<48px 且形状少）被跳过，不污染正文', () => {
    const blocks = blocksOf(`<div class="markdown"><p>文字</p><svg width="16" height="16" viewBox="0 0 16 16"><path d="M0 0h16"/></svg></div>`)
    expect(blocks.some((b) => b.type === 'svg')).toBe(false)
  })

  it('显式小渲染尺寸的图标（viewBox 坐标系很大）被跳过——iconify/Kimi 工具栏图标 width=16 viewBox=1024', () => {
    // 回归：Kimi 表格工具栏下载/复制图标 `width=16 height=16 viewBox="0 0 1024 1024"`（path 复杂、形状≥1），
    //   旧判据据 viewBox max≥48 判「大」→ 当内容图保留 → PDF fit 放大到整页（用户看到「放大的图标」）。
    const icon = `<svg class="iconify" width="16" height="16" viewBox="0 0 1024 1024"><path d="M516 85c89 0 171 13 232 37 30 12 57 26 77 45 20 18 36 43 36 74v354l0 77c0 30-16 55-36 75-20 18-47 33-77 45-23 12-142 37-232 37s-171-13-232-37c-30-12-57-26-77-45z"/></svg>`
    const blocks = blocksOf(`<div class="markdown"><p>表格如下</p>${icon}<table><tr><td>a</td></tr></table></div>`)
    expect(blocks.some((b) => b.type === 'svg')).toBe(false)
    expect(blocks.some((b) => b.type === 'table')).toBe(true)
  })

  it('清洗掉 script / 事件处理器', () => {
    const blocks = blocksOf(`<div class="markdown"><svg viewBox="0 0 100 100" onload="x()"><script>alert(1)</script><rect width="100" height="100"/><path d="M0 0"/><circle cx="1" cy="1" r="1"/><line x1="0" y1="0" x2="1" y2="1"/></svg></div>`)
    const svg = blocks.find((b): b is SvgBlock => b.type === 'svg')
    expect(svg).toBeTruthy()
    expect(svg!.svg).not.toContain('<script')
    expect(svg!.svg.toLowerCase()).not.toContain('onload')
  })
})

describe('SVG 块各格式导出', () => {
  const conv: Conversation = {
    schemaVersion: 1,
    platform: 'claude',
    title: 'SVG 测试',
    url: 'https://claude.ai/chat/x',
    capturedAt: '2026-06-03T10:00:00.000Z',
    messages: [{ id: 'a', role: 'assistant', content: [{ type: 'svg', svg: CONTENT_SVG, alt: '流程图' }] }],
  }

  it('Markdown 保留 SVG 源', () => {
    expect(serialize(conv, 'markdown').content).toContain('<svg')
  })

  it('TXT 用文本占位', () => {
    expect(serialize(conv, 'txt', 'zh').content).toContain('矢量图形')
    expect(serialize(conv, 'txt', 'en').content).toContain('Vector graphic')
  })

  it('预览 HTML 渲染 SVG', () => {
    expect(previewBodyHtml(conv)).toContain('<svg')
  })

  it('PDF docDefinition 含 svg 节点（真矢量），不抛', () => {
    const dd = buildDocDefinition(conv, {}) as { content: unknown[] }
    expect(JSON.stringify(dd.content)).toContain('"svg"')
  })

  it('Word 无 renderSvg → 文本占位，可 pack', async () => {
    const buf = await Packer.toBuffer(buildDocx(conv))
    expect(buf.byteLength).toBeGreaterThan(0)
  })

  it('Word 有 renderSvg → 内嵌 PNG（体积更大）', async () => {
    const png = { data: new Uint8Array([0x89, 0x50, 0x4e, 0x47]), width: 200, height: 120 }
    const withImg = await Packer.toBuffer(buildDocx(conv, { renderSvg: () => png }))
    const placeholder = await Packer.toBuffer(buildDocx(conv))
    expect(withImg.byteLength).toBeGreaterThan(placeholder.byteLength)
  })
})
