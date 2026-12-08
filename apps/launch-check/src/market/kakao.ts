import { siteUrl } from './session.js'
import type { KakaoProfile } from './users.js'

/** 카카오 앱 키가 아직 없을 때. */
export class KakaoUnavailableError extends Error {}

const restKey = (): string => {
  const key = process.env.KAKAO_REST_KEY
  if (!key) throw new KakaoUnavailableError('KAKAO_REST_KEY 가 없다')
  return key
}

/** 카카오 개발자 사이트의 Redirect URI 에 똑같이 등록해야 하는 주소. */
const redirectUri = (): string => `${siteUrl()}/api/auth`

export const authorizeUrl = (state: string): string => {
  const params = new URLSearchParams({
    client_id: restKey(),
    redirect_uri: redirectUri(),
    response_type: 'code',
    state,
  })
  return `https://kauth.kakao.com/oauth/authorize?${params.toString()}`
}

const field = (body: unknown, key: string): unknown =>
  typeof body === 'object' && body !== null
    ? Object.entries(body).find(([name]) => name === key)?.[1]
    : undefined

const exchange = async (code: string): Promise<string> => {
  const form = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: restKey(),
    redirect_uri: redirectUri(),
    code,
  })
  const secret = process.env.KAKAO_CLIENT_SECRET
  if (secret) form.set('client_secret', secret)
  const response = await fetch('https://kauth.kakao.com/oauth/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded;charset=utf-8' },
    body: form,
    signal: AbortSignal.timeout(8000),
  })
  const body: unknown = await response.json().catch(() => null)
  const token = field(body, 'access_token')
  // 카카오가 알려 준 오류 이름(예: KOE010)을 기록에 남겨 원인을 바로 알 수 있게 한다.
  if (!response.ok || typeof token !== 'string')
    throw new Error(`kakao token ${response.status} ${String(field(body, 'error_code') ?? '')}`.trim())
  return token
}

/** 카카오가 준 사진 주소는 http 일 때가 있어 https 로 바꿔 쓴다. */
const httpsImage = (value: unknown): string | null => {
  if (typeof value !== 'string' || !URL.canParse(value)) return null
  const url = new URL(value)
  url.protocol = 'https:'
  return url.toString()
}

/** 카카오가 돌려준 코드로 회원 번호·별명·사진을 받아 온다. */
export const fetchKakaoProfile = async (code: string): Promise<KakaoProfile> => {
  const accessToken = await exchange(code)
  const response = await fetch('https://kapi.kakao.com/v2/user/me', {
    headers: { authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(8000),
  })
  const body: unknown = await response.json().catch(() => null)
  const id = field(body, 'id')
  if (!response.ok || (typeof id !== 'number' && typeof id !== 'string'))
    throw new Error(`kakao profile ${response.status}`)
  const profile = field(field(body, 'kakao_account'), 'profile')
  const nickname = field(profile, 'nickname')
  return {
    kakaoId: String(id),
    // 별명 제공에 동의하지 않은 사람은 기본 이름으로 가입된다.
    nickname: typeof nickname === 'string' && nickname.trim() !== '' ? nickname.trim().slice(0, 30) : '회원',
    imageUrl: httpsImage(field(profile, 'profile_image_url')),
  }
}
