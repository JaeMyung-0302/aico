import { StoreUnavailableError } from './store.js'

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })

export const textField = (body: unknown, key: string): string => {
  if (typeof body !== 'object' || body === null) return ''
  const value: unknown = Object.entries(body).find(([name]) => name === key)?.[1]
  return typeof value === 'string' ? value.trim() : ''
}

/** 저장소가 아직 연결되지 않았으면 503, 그 밖의 문제는 500 으로 답한다. */
export const failure = (label: string, error: unknown): Response => {
  if (error instanceof StoreUnavailableError)
    return json({ message: '장터를 준비하고 있어요. 조금 뒤에 다시 와 주세요.' }, 503)
  console.error(`${label} failed`, error)
  return json({ message: '문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.' }, 500)
}
