import { describe, expect, it } from 'vitest'
import { buildObsidianUri, obsidianUriFits, OBSIDIAN_URI_MAX } from '@/shared/obsidian'

describe('buildObsidianUri', () => {
  it('builds an obsidian://new URI with name + content', () => {
    const uri = buildObsidianUri({ name: 'My Note', content: '# Hello' })
    expect(uri.startsWith('obsidian://new?')).toBe(true)
    expect(uri).toContain('name=My+Note')
    expect(uri).toContain('content=')
  })

  it('includes vault only when provided', () => {
    expect(buildObsidianUri({ vault: 'V', name: 'n', content: 'c' })).toContain('vault=V')
    expect(buildObsidianUri({ vault: '   ', name: 'n', content: 'c' })).not.toContain('vault=')
    expect(buildObsidianUri({ name: 'n', content: 'c' })).not.toContain('vault=')
  })

  it('encodes special chars / newlines in content', () => {
    const uri = buildObsidianUri({ name: 'n', content: 'a & b\nc' })
    expect(uri).not.toContain('a & b') // 已编码
    expect(uri).toContain('%0A') // 换行编码
  })
})

describe('obsidianUriFits', () => {
  it('true for short content, false past the protocol limit', () => {
    expect(obsidianUriFits(buildObsidianUri({ name: 'n', content: 'short' }))).toBe(true)
    const long = buildObsidianUri({ name: 'n', content: 'x'.repeat(OBSIDIAN_URI_MAX) })
    expect(obsidianUriFits(long)).toBe(false)
  })

  it('CJK content inflates encoded length (triggers fallback sooner)', () => {
    // 每个中文 encode 成 %XX%XX%XX（9 字符）→ ~900 个中文即超 8000。
    const uri = buildObsidianUri({ name: 'n', content: '汉'.repeat(1000) })
    expect(obsidianUriFits(uri)).toBe(false)
  })
})
