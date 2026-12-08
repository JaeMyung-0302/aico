import { afterEach, describe, expect, it, vi } from 'vitest'
import { authorizeUrl, fetchKakaoProfile, KakaoUnavailableError } from './kakao'
import { cookie, isSameOrigin, readCookie } from './session'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const requestWith = (headers: Record<string, string>): Request =>
  new Request('http://localhost/api/auth', { headers })

describe('쿠키', () => {
  it('이름이 같은 쿠키만 읽는다', () => {
    const request = requestWith({ cookie: 'a=1; lc_session=abc=def; xlc_session=no' })
    expect(readCookie(request, 'lc_session')).toBe('abc=def')
    expect(readCookie(request, 'missing')).toBe('')
  })

  it('https 주소에서는 Secure 를 붙이고 화면 코드가 읽지 못하게 한다', () => {
    vi.stubEnv('SITE_URL', 'https://example.com')
    expect(cookie('lc_session', 'v', 60)).toBe(
      'lc_session=v; Path=/; HttpOnly; SameSite=Lax; Max-Age=60; Secure',
    )
    vi.stubEnv('SITE_URL', 'http://localhost:5184')
    expect(cookie('lc_session', 'v', 60)).not.toContain('Secure')
  })
})

describe('다른 사이트에서 온 요청', () => {
  it('우리 주소이거나 출처가 없을 때만 받는다', () => {
    vi.stubEnv('SITE_URL', 'https://example.com')
    expect(isSameOrigin(requestWith({}))).toBe(true)
    expect(isSameOrigin(requestWith({ origin: 'https://example.com' }))).toBe(true)
    expect(isSameOrigin(requestWith({ origin: 'https://evil.example' }))).toBe(false)
    expect(isSameOrigin(requestWith({ origin: 'null' }))).toBe(false)
  })
})

describe('카카오 로그인', () => {
  it('앱 키가 없으면 준비 전으로 알린다', () => {
    vi.stubEnv('KAKAO_REST_KEY', '')
    expect(() => authorizeUrl('s')).toThrow(KakaoUnavailableError)
  })

  it('돌아올 주소와 state 를 넣어 카카오로 보낸다', () => {
    vi.stubEnv('KAKAO_REST_KEY', 'key')
    vi.stubEnv('SITE_URL', 'https://example.com')
    const url = new URL(authorizeUrl('state-1'))
    expect(url.origin + url.pathname).toBe('https://kauth.kakao.com/oauth/authorize')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'key',
      redirect_uri: 'https://example.com/api/auth',
      response_type: 'code',
      state: 'state-1',
    })
  })

  const stubKakao = (profile: unknown, tokenStatus = 200) => {
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const isTokenCall = String(input).includes('/oauth/token') && init?.method === 'POST'
      return isTokenCall
        ? Response.json({ access_token: 'at' }, { status: tokenStatus })
        : Response.json(profile)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  it('회원 번호·별명·사진을 받아 온다', async () => {
    vi.stubEnv('KAKAO_REST_KEY', 'key')
    vi.stubEnv('KAKAO_CLIENT_SECRET', 'secret')
    const fetchMock = stubKakao({
      id: 12345,
      kakao_account: { profile: { nickname: ' 재민 ', profile_image_url: 'http://k.kakaocdn.net/a.jpg' } },
    })
    expect(await fetchKakaoProfile('code-1')).toEqual({
      kakaoId: '12345',
      nickname: '재민',
      imageUrl: 'https://k.kakaocdn.net/a.jpg',
    })
    const form = fetchMock.mock.calls[0]?.[1]?.body
    expect(form instanceof URLSearchParams && form.get('client_secret')).toBe('secret')
    expect(form instanceof URLSearchParams && form.get('code')).toBe('code-1')
  })

  it('별명 제공에 동의하지 않았으면 기본 이름을 쓴다', async () => {
    vi.stubEnv('KAKAO_REST_KEY', 'key')
    stubKakao({ id: 7 })
    expect(await fetchKakaoProfile('c')).toEqual({ kakaoId: '7', nickname: '회원', imageUrl: null })
  })

  it('카카오가 코드를 거절하면 실패한다', async () => {
    vi.stubEnv('KAKAO_REST_KEY', 'key')
    stubKakao({}, 400)
    await expect(fetchKakaoProfile('bad')).rejects.toThrow('kakao token 400')
  })
})
