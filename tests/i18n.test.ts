import { describe, expect, it } from 'vitest'
import { resolveLocale, isRtl, SUPPORTED_LOCALES } from '@/shared/i18n'
import { messages } from '@/shared/i18n/messages'

function flatKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? flatKeys(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`],
  )
}

describe('resolveLocale', () => {
  it('normalizes region variants to base language', () => {
    expect(resolveLocale('zh-CN')).toBe('zh')
    expect(resolveLocale('zh-TW')).toBe('zh')
    expect(resolveLocale('ar-EG')).toBe('ar')
    expect(resolveLocale('en-US')).toBe('en')
    expect(resolveLocale('JA')).toBe('ja')
    expect(resolveLocale('pt-BR')).toBe('pt')
  })
  it('falls back to en for unknown/empty', () => {
    expect(resolveLocale('xx')).toBe('en')
    expect(resolveLocale(undefined)).toBe('en')
    expect(resolveLocale('')).toBe('en')
  })
})

describe('isRtl', () => {
  it('only Arabic is RTL among supported', () => {
    expect(isRtl('ar')).toBe(true)
    expect(isRtl('en')).toBe(false)
    expect(isRtl('zh')).toBe(false)
  })
})

describe('message catalog integrity', () => {
  const enKeys = flatKeys(messages.en).sort()
  it('every supported locale has a catalog', () => {
    for (const { code } of SUPPORTED_LOCALES) {
      expect(messages[code]).toBeTruthy()
    }
  })
  it('all locales share the exact same keys as en (no missing/extra)', () => {
    for (const [code, cat] of Object.entries(messages)) {
      expect({ code, keys: flatKeys(cat).sort() }).toEqual({ code, keys: enKeys })
    }
  })
})
