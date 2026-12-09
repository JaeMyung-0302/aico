/** 로그인 뒤 돌아갈 곳. 우리 사이트 안의 길과 검색어(?u=...)만 받는다. */
export const safeNext = (value: string | null): string =>
  value !== null && /^\/(?!\/)[\w\-/]*(?:\?[\w\-.~%=&+]*)?$/.test(value) ? value : '/'

/** 로그인을 시작할 때 쿠키에 담는 값. 돌아갈 길에는 점이 들 수 있어 첫 점에서만 나눈다. */
export const stateCookieValue = (state: string, next: string): string =>
  `${state}.${encodeURIComponent(safeNext(next))}`

const decodeOrRoot = (value: string): string => {
  try {
    return safeNext(decodeURIComponent(value))
  } catch {
    return '/'
  }
}

export const readStateCookie = (value: string): { state: string; next: string } => {
  const dot = value.indexOf('.')
  if (dot < 0) return { state: value, next: '/' }
  return { state: value.slice(0, dot), next: decodeOrRoot(value.slice(dot + 1)) }
}
