import { userBySession, type User } from './users.js'

export const SESSION_COOKIE = 'lc_session'
export const STATE_COOKIE = 'lc_state'

/** 손님이 실제로 여는 우리 사이트 주소. 카카오가 돌아올 곳과 쿠키 보안 설정이 여기서 정해진다. */
export const siteUrl = (): string => process.env.SITE_URL ?? 'http://localhost:5184'

export const readCookie = (request: Request, name: string): string => {
  const pairs = (request.headers.get('cookie') ?? '').split(';').map((pair) => pair.trim())
  const found = pairs.find((pair) => pair.startsWith(`${name}=`))
  return found ? found.slice(name.length + 1) : ''
}

/** 화면 코드가 읽을 수 없는 쿠키. maxAge 가 0 이면 지운다. */
export const cookie = (name: string, value: string, maxAge: number): string => {
  const secure = siteUrl().startsWith('https://') ? '; Secure' : ''
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
}

export const currentUser = async (request: Request): Promise<User | null> => {
  const token = readCookie(request, SESSION_COOKIE)
  return token === '' ? null : userBySession(token)
}

/** 다른 사이트가 로그인한 사람 몰래 보낸 요청을 거른다. */
export const isSameOrigin = (request: Request): boolean => {
  const origin = request.headers.get('origin')
  return origin === null || origin === new URL(siteUrl()).origin
}
