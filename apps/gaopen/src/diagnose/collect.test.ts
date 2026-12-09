import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { collect } from './collect'

// 바깥 네트워크만 흉내 낸다. 이름 풀이는 아래 표대로, 읽기는 주소마다 정한 응답으로 돌려준다.
const ADDRESSES: Record<string, string> = {
  'myapp.com': '93.184.216.34',
  'vercel.com': '76.76.21.21',
}

vi.mock('node:dns/promises', () => ({
  lookup: async (host: string) => {
    if (host in ADDRESSES) return [{ address: ADDRESSES[host], family: 4 }]
    throw new Error('ENOTFOUND')
  },
}))

type Reply = { status: number; location?: string }

const stubFetch = (replies: Record<string, Reply>) => {
  const fetchMock = vi.fn(async (input: URL | string) => {
    const reply = replies[String(input)] ?? { status: 404 }
    const headers = new Headers({ 'content-type': 'text/html' })
    if (reply.location) headers.set('location', reply.location)
    const isRedirect = reply.status >= 300 && reply.status < 400
    return new Response(isRedirect ? null : '<html></html>', { status: reply.status, headers })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(() => vi.unstubAllGlobals())
afterEach(() => vi.unstubAllGlobals())

describe('collect', () => {
  it('공개 주소가 내부망으로 보내면 따라가지 않고 막는다', async () => {
    const fetchMock = stubFetch({
      'https://myapp.com/': { status: 302, location: 'http://169.254.169.254/latest/meta-data' },
    })
    await expect(collect(new URL('https://myapp.com/'))).rejects.toMatchObject({ code: 'blocked' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('제작 도구 로그인 화면으로 보내면 미리보기 주소라고 알린다', async () => {
    stubFetch({
      'https://myapp.com/': {
        status: 302,
        location: 'https://vercel.com/login?next=https%3A%2F%2Fmyapp.com%2F',
      },
    })
    await expect(collect(new URL('https://myapp.com/'))).rejects.toMatchObject({ code: 'private' })
  })

  it.each([401, 403])('%i 로 막힌 주소는 미리보기라고 단정하지 않는다', async (status) => {
    stubFetch({ 'https://myapp.com/': { status } })
    const error = await collect(new URL('https://myapp.com/')).catch((caught: unknown) => caught)
    expect(error).toMatchObject({ code: 'denied' })
    expect(error instanceof Error ? error.message : '').not.toContain('미리보기')
  })
})
