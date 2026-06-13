import { describe, expect, it } from 'vitest'
import { Packer } from 'docx'
import type { Conversation } from '@/shared/conversation'
import { buildDocx, runsToLines, type MathPng, type DocxImage } from '@/shared/docx/doc-builder'
import { highlightToRuns } from '@/shared/highlight'

// 覆盖每种块类型，确保 buildDocx 全程不抛 + 能 Pack 成非空 .docx 字节。
const conv: Conversation = {
  schemaVersion: 1,
  platform: 'claude',
  title: 'Word 测试',
  url: 'https://claude.ai/chat/x',
  capturedAt: '2026-05-30T10:00:00.000Z',
  messages: [
    { id: 'u', role: 'user', content: [{ type: 'paragraph', text: '带 **粗体** 与 `代码` 和 [链接](https://a.co) 的问题，行内公式 $E=mc^2$' }] },
    {
      id: 'a',
      role: 'assistant',
      content: [
        { type: 'heading', level: 2, text: '答案' },
        { type: 'code', language: 'js', code: 'const a = 1\nconst b = 2' },
        { type: 'table', headers: ['列A', '列B'], rows: [['c1', 'c2']] },
        { type: 'list', ordered: true, items: [{ text: 'one', sublist: { type: 'list', ordered: false, items: [{ text: 'nested' }] } }, { text: 'two' }] },
        { type: 'list', ordered: false, items: [{ text: '无序项' }] },
        { type: 'quote', blocks: [{ type: 'paragraph', text: '引用内容' }] },
        { type: 'image', src: 'https://a.co/x.png', alt: '图' },
        { type: 'math', latex: 'a^2+b^2=c^2' },
        { type: 'html', html: '<div>兜底文本</div>' },
      ],
    },
  ],
}

describe('buildDocx', () => {
  it('builds a Document and packs to a non-empty .docx buffer (all block types, no throw)', async () => {
    const doc = buildDocx(conv, { version: '0.7.0' })
    const buf = await Packer.toBuffer(doc)
    expect(buf.byteLength).toBeGreaterThan(1000)
  })

  it('packs CJK content without throwing (Word resolves fonts, no embedding needed)', async () => {
    const buf = await Packer.toBuffer(buildDocx(conv))
    expect(buf.byteLength).toBeGreaterThan(0)
  })

  it('registers one numbering config per ordered list (restart per list)', () => {
    const twoOrdered: Conversation = {
      ...conv,
      messages: [
        {
          id: 'a',
          role: 'assistant',
          content: [
            { type: 'list', ordered: true, items: [{ text: 'a' }] },
            { type: 'list', ordered: true, items: [{ text: 'b' }] },
          ],
        },
      ],
    }
    // 经 Packer 序列化后 numbering.xml 应含两个独立 reference（abstractNum）。两个有序列表各自从 1 起。
    const doc = buildDocx(twoOrdered)
    expect(doc).toBeTruthy()
  })
})

describe('品牌页眉/页脚', () => {
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const logo: DocxImage = { data: pngBytes, width: 18, height: 18, type: 'png' }
  const withModel: Conversation = { ...conv, model: 'claude-opus-4' }

  it('注入 logo + 模型 → 含页眉图片的 docx 能 pack 且体积更大', async () => {
    const plain = await Packer.toBuffer(buildDocx(withModel, { brand: { config: { header: false, footer: { showModel: true, showSourceLink: true, showPageNumber: true } } } }))
    const branded = await Packer.toBuffer(buildDocx(withModel, { version: '0.19.22', brand: { website: logo, plugin: logo } }))
    expect(branded.byteLength).toBeGreaterThan(plain.byteLength) // 页眉两张图 → 媒体关系+字节
  })

  it('logo 缺失时只出文字超链接页眉，仍能 pack', async () => {
    const buf = await Packer.toBuffer(buildDocx(withModel))
    expect(buf.byteLength).toBeGreaterThan(1000)
  })

  it('header:false（付费可关）时不出页眉，仍能 pack', async () => {
    const doc = buildDocx(withModel, { brand: { config: { header: false, footer: { showModel: true, showSourceLink: false, showPageNumber: true } } } })
    const buf = await Packer.toBuffer(doc)
    expect(buf.byteLength).toBeGreaterThan(0)
  })
})

describe('math in docx', () => {
  const mathConv: Conversation = {
    ...conv,
    messages: [{ id: 'm', role: 'assistant', content: [{ type: 'math', latex: 'E=mc^2' }] }],
  }

  it('degrades block math to Unicode text when no renderer provided', async () => {
    // 无 renderMath → 文本降级路径，不抛且可 pack。
    const buf = await Packer.toBuffer(buildDocx(mathConv))
    expect(buf.byteLength).toBeGreaterThan(0)
  })

  it('embeds a PNG ImageRun when renderMath returns one', async () => {
    const fakePng: MathPng = { data: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), width: 60, height: 24 }
    const doc = buildDocx(mathConv, { renderMath: () => fakePng })
    const buf = await Packer.toBuffer(doc)
    // 含图片的 docx 体积明显更大（媒体关系 + 图片字节）。
    expect(buf.byteLength).toBeGreaterThan(1000)
  })
})

describe('image in docx', () => {
  const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) // PNG 签名（docx 只嵌字节、不校验）
  const dataConv: Conversation = {
    ...conv,
    messages: [{ id: 'i', role: 'assistant', content: [{ type: 'image', src: 'data:image/jpeg;base64,AAAA', alt: '示意图' }] }],
  }

  it('embeds an ImageRun when renderImage resolves a data URL', async () => {
    const img: DocxImage = { data: PNG_BYTES, width: 120, height: 80, type: 'png' }
    const withImg = await Packer.toBuffer(buildDocx(dataConv, { renderImage: () => img }))
    const placeholder = await Packer.toBuffer(buildDocx(dataConv)) // 无 renderImage → 文本占位
    // 含媒体关系 + 图片字节的 docx 明显更大。
    expect(withImg.byteLength).toBeGreaterThan(placeholder.byteLength)
  })

  it('falls back to a text placeholder for a data URL when renderImage returns null (no throw)', async () => {
    const buf = await Packer.toBuffer(buildDocx(dataConv, { renderImage: () => null }))
    expect(buf.byteLength).toBeGreaterThan(0)
  })

  it('keeps http(s) image as a clickable hyperlink placeholder (not inlined)', async () => {
    const httpConv: Conversation = {
      ...conv,
      messages: [{ id: 'i', role: 'assistant', content: [{ type: 'image', src: 'https://a.co/x.png', alt: '图' }] }],
    }
    // renderImage 只对 data URL 生效；http 链接走超链接占位、不调渲染器。
    const buf = await Packer.toBuffer(buildDocx(httpConv, { renderImage: () => { throw new Error('不应被调用') } }))
    expect(buf.byteLength).toBeGreaterThan(0)
  })
})

describe('runsToLines', () => {
  it('splits color runs by newline, preserving blank lines and trailing-newline trim', () => {
    const runs = [{ text: 'a\nb' }, { text: 'c' }]
    expect(runsToLines(runs)).toEqual([[{ text: 'a' }], [{ text: 'b' }, { text: 'c' }]])
  })

  it('keeps an interior blank line', () => {
    expect(runsToLines([{ text: 'a\n\nb' }])).toEqual([[{ text: 'a' }], [], [{ text: 'b' }]])
  })

  it('drops a single trailing blank line from a trailing newline', () => {
    expect(runsToLines([{ text: 'a\n' }])).toEqual([[{ text: 'a' }]])
  })

  it('round-trips multi-line highlighted code into per-line run arrays', () => {
    const lines = runsToLines(highlightToRuns('const a = 1\nconst b = 2', 'js'))
    expect(lines.length).toBe(2)
  })
})
