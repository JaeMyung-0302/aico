import { describe, expect, it } from 'vitest'
import { normalizeBuyLink, parseListingInput } from './listing'
import { hashToken, safeEqual } from './store'

const VALID = {
  kind: 'use',
  name: '달리기 일지',
  tagline: '매일 달린 거리를 기록하는 서비스',
  description: '달린 거리와 시간을 적으면 주간·월간 기록을 그래프로 보여 줍니다.',
  url: 'run.example.com',
  price: '월 9,900원',
  buyLink: 'https://run.example.com/pay',
  seller: '홍길동',
  sellerContact: 'hong@example.com',
}

const messageOf = (body: unknown): string => {
  const parsed = parseListingInput(body)
  return parsed.ok ? '' : parsed.message
}

describe('parseListingInput', () => {
  it('올바른 글을 받는다', () => {
    const parsed = parseListingInput({ ...VALID, name: '  달리기 일지  ', extra: 'x' })
    expect(parsed).toEqual({ ok: true, value: VALID })
  })

  it('팔 방법을 고르지 않으면 받지 않는다', () => {
    expect(messageOf({ ...VALID, kind: 'gift' })).toContain('골라')
  })

  it('너무 짧거나 긴 값은 어느 칸인지 알려 준다', () => {
    expect(messageOf({ ...VALID, name: '가' })).toContain('이름')
    expect(messageOf({ ...VALID, description: '짧음' })).toContain('자세한 설명')
    expect(messageOf({ ...VALID, tagline: '가'.repeat(81) })).toContain('80자')
  })

  it('글자가 아닌 값은 빈 값으로 본다', () => {
    expect(messageOf({ ...VALID, seller: 123 })).toContain('판매자 이름')
    expect(messageOf(null)).not.toBe('')
  })

  it('구매자가 갈 곳이 위험한 주소면 받지 않는다', () => {
    for (const buyLink of ['javascript:alert(1)', 'http://run.example.com', 'data:text/html,x']) {
      expect(messageOf({ ...VALID, buyLink }), buyLink).toContain('https')
    }
  })
})

describe('normalizeBuyLink', () => {
  it('갈 곳을 비우면 빈 값으로 받는다 (서비스 주소로 채운다)', () => {
    const parsed = parseListingInput({ ...VALID, buyLink: '  ' })
    expect(parsed.ok && parsed.value.buyLink).toBe('')
  })

  it('메일 주소는 메일 보내기 주소로 바꾼다', () => {
    expect(normalizeBuyLink('hong@example.com')).toBe('mailto:hong@example.com')
  })

  it('https 주소는 그대로 둔다', () => {
    expect(normalizeBuyLink('https://open.kakao.com/o/abc')).toBe('https://open.kakao.com/o/abc')
    expect(normalizeBuyLink('https://localhost')).toBeNull()
  })
})

describe('열쇠 비교', () => {
  it('같은 값만 같다고 한다', () => {
    expect(safeEqual('abc', 'abc')).toBe(true)
    expect(safeEqual('abc', 'abcd')).toBe(false)
    expect(safeEqual('', 'abc')).toBe(false)
  })

  it('열쇠는 해시로만 저장한다', () => {
    expect(hashToken('abc')).toHaveLength(64)
    expect(hashToken('abc')).not.toContain('abc')
  })
})
