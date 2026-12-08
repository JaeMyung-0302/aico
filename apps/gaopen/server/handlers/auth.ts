import { randomBytes } from 'node:crypto'
import { failure, json, textField } from '../../src/market/http.js'
import { authorizeUrl, fetchKakaoProfile, KakaoUnavailableError } from '../../src/market/kakao.js'
import {
  cookie,
  currentUser,
  isSameOrigin,
  readCookie,
  SESSION_COOKIE,
  siteUrl,
  STATE_COOKIE,
} from '../../src/market/session.js'
import { safeEqual } from '../../src/market/store.js'
import {
  createSession,
  deleteSession,
  deleteUser,
  SESSION_SECONDS,
  upsertKakaoUser,
} from '../../src/market/users.js'

const STATE_SECONDS = 600

/** 로그인 뒤 돌아갈 곳. 우리 사이트 안의 길만 받는다. */
const safeNext = (value: string | null): string =>
  value !== null && /^\/(?!\/)[\w\-/]*$/.test(value) ? value : '/'

const redirect = (path: string, cookies: string[] = []): Response => {
  const headers = new Headers({ location: `${siteUrl()}${path}`, 'cache-control': 'no-store' })
  for (const value of cookies) headers.append('set-cookie', value)
  return new Response(null, { status: 302, headers })
}

const start = (params: URLSearchParams): Response => {
  const state = randomBytes(16).toString('base64url')
  const next = encodeURIComponent(safeNext(params.get('next')))
  return new Response(null, {
    status: 302,
    headers: {
      location: authorizeUrl(state),
      'cache-control': 'no-store',
      'set-cookie': cookie(STATE_COOKIE, `${state}.${next}`, STATE_SECONDS),
    },
  })
}

const callback = async (request: Request, params: URLSearchParams): Promise<Response> => {
  const [expected = '', next = ''] = readCookie(request, STATE_COOKIE).split('.')
  const clearState = cookie(STATE_COOKIE, '', 0)
  const code = params.get('code')
  // 카카오 화면에서 취소했거나, 우리가 시작하지 않은 로그인이면 받아 주지 않는다.
  if (code === null || expected === '' || !safeEqual(params.get('state') ?? '', expected))
    return redirect('/?login=cancelled', [clearState])
  const user = await upsertKakaoUser(await fetchKakaoProfile(code))
  if (user === null) return redirect('/?login=blocked', [clearState])
  const token = await createSession(user.id)
  return redirect(safeNext(decodeURIComponent(next)), [
    clearState,
    cookie(SESSION_COOKIE, token, SESSION_SECONDS),
  ])
}

export const GET = async (request: Request): Promise<Response> => {
  const params = new URL(request.url).searchParams
  try {
    if (params.has('start')) return start(params)
    if (params.has('code') || params.has('error')) return await callback(request, params)
    return json({ user: await currentUser(request) })
  } catch (error) {
    if (error instanceof KakaoUnavailableError) return redirect('/?login=unavailable')
    if (params.has('code')) {
      console.error('auth callback failed', error)
      return redirect('/?login=failed', [cookie(STATE_COOKIE, '', 0)])
    }
    return failure('auth get', error)
  }
}

export const POST = async (request: Request): Promise<Response> => {
  if (!isSameOrigin(request)) return json({ message: '허용되지 않은 요청이에요.' }, 403)
  try {
    const action = textField(await request.json().catch(() => null), 'action')
    if (action !== 'logout' && action !== 'leave')
      return json({ message: '할 수 없는 일이에요.' }, 400)
    const user = await currentUser(request)
    if (action === 'leave' && user) await deleteUser(user.id)
    else await deleteSession(readCookie(request, SESSION_COOKIE))
    const response = json({ ok: true })
    response.headers.append('set-cookie', cookie(SESSION_COOKIE, '', 0))
    return response
  } catch (error) {
    return failure('auth post', error)
  }
}
