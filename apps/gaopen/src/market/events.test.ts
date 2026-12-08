import { describe, expect, it } from 'vitest'
import { isEventKind } from './events'

describe('세는 이름', () => {
  it('정해 둔 이름만 받는다', () => {
    expect(isEventKind('diagnose')).toBe(true)
    expect(isEventKind('buy_click')).toBe(true)
    expect(isEventKind('toString')).toBe(false)
    expect(isEventKind('https://someone.com')).toBe(false)
    expect(isEventKind('')).toBe(false)
  })
})
