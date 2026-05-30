import { describe, expect, it } from 'vitest'
import type { Conversation } from '@/shared/conversation'
import { buildBase, buildNameBase, sanitizeFilename, DEFAULT_SETTINGS } from '@/shared/settings'

const conv: Conversation = {
  schemaVersion: 1,
  platform: 'claude',
  title: '量子力学 答疑',
  url: 'https://claude.ai/chat/x',
  capturedAt: '2026-05-31T14:09:05.000Z',
  messages: [],
}

describe('buildBase (filename template)', () => {
  it('defaults to the conversation title', () => {
    expect(buildBase(conv, '{title}')).toBe('量子力学 答疑')
  })

  it('substitutes {date}/{time}/{platform} from capturedAt (no Date.now drift)', () => {
    const d = new Date(conv.capturedAt)
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    expect(buildBase(conv, '{platform}-{date}')).toBe(`Claude-${date}`)
    expect(buildBase(conv, '{title}_{platform}')).toBe('量子力学 答疑_Claude')
  })

  it('sanitizes illegal filename characters', () => {
    const bad: Conversation = { ...conv, title: 'a/b:c*d?"e<f>g|h' }
    expect(buildBase(bad, '{title}')).not.toMatch(/[\\/:*?"<>|]/)
  })

  it('falls back when title empty', () => {
    const empty: Conversation = { ...conv, title: '   ' }
    expect(buildBase(empty, '{title}')).toBe('Claude 对话')
  })

  it('empty template falls back to {title}', () => {
    expect(buildBase(conv, '')).toBe('量子力学 答疑')
  })

  it('limits length to 120 chars', () => {
    const long: Conversation = { ...conv, title: 'x'.repeat(300) }
    expect(buildBase(long, '{title}').length).toBe(120)
  })
})

describe('buildNameBase', () => {
  it('returns sanitized subdir + base using settings', () => {
    const { subdir, base } = buildNameBase(conv, { ...DEFAULT_SETTINGS, filenameTemplate: '{platform}-{title}', subdir: 'My Exports' })
    expect(subdir).toBe('My Exports')
    expect(base).toBe('Claude-量子力学 答疑')
  })

  it('subdir falls back when blank', () => {
    expect(buildNameBase(conv, { ...DEFAULT_SETTINGS, subdir: '   ' }).subdir).toBe('AIChatSnapper')
  })
})

describe('sanitizeFilename', () => {
  it('collapses whitespace and strips illegal chars', () => {
    expect(sanitizeFilename('  a\t b / c  ')).toBe('a b c')
  })
  it('uses fallback for empty input', () => {
    expect(sanitizeFilename('', 'fallback')).toBe('fallback')
  })
})
