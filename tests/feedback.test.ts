import { describe, expect, it } from 'vitest'
import { buildFeedbackUrl, FEEDBACK_BASE_URL } from '@/shared/feedback'

describe('buildFeedbackUrl', () => {
  it('builds feature/bug URLs with app tag', () => {
    expect(buildFeedbackUrl('feature').startsWith(`${FEEDBACK_BASE_URL}?`)).toBe(true)
    expect(buildFeedbackUrl('feature')).toContain('type=feature')
    expect(buildFeedbackUrl('bug')).toContain('type=bug')
    expect(buildFeedbackUrl('feature')).toContain('app=aichatsnapper')
  })

  it('includes non-sensitive context when provided', () => {
    const u = buildFeedbackUrl('bug', { version: '0.17.1', platform: 'claude', locale: 'zh' })
    expect(u).toContain('v=0.17.1')
    expect(u).toContain('platform=claude')
    expect(u).toContain('lang=zh')
  })

  it('omits unknown platform and empty context', () => {
    const u = buildFeedbackUrl('feature', { platform: 'unknown' })
    expect(u).not.toContain('platform=')
    expect(buildFeedbackUrl('feature', {})).not.toContain('v=')
  })

  it('never carries conversation content (only the fixed param set)', () => {
    const u = buildFeedbackUrl('bug', { version: '1', platform: 'grok', locale: 'en' })
    const params = new URL(u).searchParams
    expect([...params.keys()].sort()).toEqual(['app', 'lang', 'platform', 'type', 'v'])
  })
})
