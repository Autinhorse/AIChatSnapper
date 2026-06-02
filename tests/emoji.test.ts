import { describe, expect, it } from 'vitest'
import { degradeEmoji } from '@/shared/emoji'

describe('degradeEmoji (PDF 字体缺 emoji 字形降级)', () => {
  it('font 省略（TXT 等）→ 原样保留 emoji', () => {
    expect(degradeEmoji('✅ 分享裂变')).toBe('✅ 分享裂变')
    expect(degradeEmoji('🚀 launch')).toBe('🚀 launch')
  })

  it('NotoSansSC：✅ → ✓（该字体有普通对号）', () => {
    expect(degradeEmoji('✅ 分享裂变', 'NotoSansSC')).toBe('✓ 分享裂变')
    expect(degradeEmoji('✔️ 完成', 'NotoSansSC')).toBe('✓ 完成') // 含变体选择符
  })

  it('Roboto：✅ → √（该字体无 ✓，回退到两字体都有的 √）', () => {
    expect(degradeEmoji('✅ done', 'Roboto')).toBe('√ done')
  })

  it('叉号 ❌ → ×（两字体都无 ✗/✕）', () => {
    expect(degradeEmoji('❌ 失败', 'NotoSansSC')).toBe('× 失败')
    expect(degradeEmoji('❌ fail', 'Roboto')).toBe('× fail')
  })

  it('箭头 → 在 Roboto 缺字形 → 降级为 »，NotoSansSC 保留', () => {
    expect(degradeEmoji('a → b', 'Roboto')).toBe('a » b')
    expect(degradeEmoji('a → b', 'NotoSansSC')).toBe('a → b')
  })

  it('astral 平面 emoji（🚀💡🔥😀）→ 剔除，不留方框', () => {
    expect(degradeEmoji('🚀 起飞', 'NotoSansSC')).toBe('起飞')
    expect(degradeEmoji('💡 提示：注意', 'NotoSansSC')).toBe('提示：注意')
  })

  it('未登记字体 → 走 ASCII 兜底', () => {
    expect(degradeEmoji('✅ ok', 'SomeFont')).toBe('v ok')
  })

  it('Mono（DejaVu Sans Mono，代码块）：✅ → ✓（该字体有对号）', () => {
    expect(degradeEmoji('✅ done', 'Mono')).toBe('✓ done')
  })

  it('纯文本 / 常见 CJK 标点不被改动', () => {
    expect(degradeEmoji('这是一段普通中文——带“引号”和…省略号。', 'NotoSansSC')).toBe(
      '这是一段普通中文——带“引号”和…省略号。',
    )
    expect(degradeEmoji('plain ascii text 123', 'Roboto')).toBe('plain ascii text 123')
  })

  it('CJK 扩展 B（U+20000+ astral）不被 emoji 剔除规则误删', () => {
    const extB = '\u{20000}\u{2A6DF}'
    expect(degradeEmoji(`${extB} 字`, 'NotoSansSC')).toBe(`${extB} 字`)
  })
})
