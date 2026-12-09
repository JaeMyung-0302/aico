import { describe, expect, it } from 'vitest'
import { readStateCookie, safeNext, stateCookieValue } from './next-path'

describe('safeNext', () => {
  it('우리 사이트 안의 길과 검색어는 받는다', () => {
    expect(safeNext('/sell')).toBe('/sell')
    expect(safeNext('/sell?u=memo-new-project.vercel.app')).toBe('/sell?u=memo-new-project.vercel.app')
    expect(safeNext('/sell?u=https%3A%2F%2Fmyapp.com%2F&free=1')).toBe(
      '/sell?u=https%3A%2F%2Fmyapp.com%2F&free=1',
    )
  })

  it.each([null, '', 'https://evil.com', '//evil.com', '/\\evil.com', '/sell?u=<script>', 'sell'])(
    '다른 사이트로 가는 길은 첫 화면으로 바꾼다: %s',
    (value) => {
      expect(safeNext(value)).toBe('/')
    },
  )
})

describe('로그인 상태 쿠키', () => {
  it('점이 든 돌아갈 길도 그대로 되찾는다', () => {
    const value = stateCookieValue('abc_DEF-123', '/sell?u=memo-new-project.vercel.app')
    expect(readStateCookie(value)).toEqual({
      state: 'abc_DEF-123',
      next: '/sell?u=memo-new-project.vercel.app',
    })
  })

  it('쿠키가 없거나 깨졌으면 빈 상태를 돌려준다', () => {
    expect(readStateCookie('')).toEqual({ state: '', next: '/' })
    expect(readStateCookie('abc.%E0%A4%A')).toEqual({ state: 'abc', next: '/' })
  })
})
