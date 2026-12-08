import { afterEach, describe, expect, it, vi } from 'vitest'
import { POST } from './apply'

const request = (body: object) =>
  new Request('http://localhost/api/apply', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

const APPLICATION = { name: '홍길동', contact: '010-1234-5678', url: 'a.com', product: '돈 받기', memo: '' }

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('대행 신청 전달', () => {
  it('메일 설정이 있으면 Resend 로 보내고 받는 주소와 제목을 넣는다', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test')
    vi.stubEnv('APPLY_NOTIFY_EMAIL', 'me@example.kr')
    vi.stubEnv('APPLY_WEBHOOK_URL', 'https://hooks.example/x')
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const response = await POST(request(APPLICATION))

    expect(response.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('https://api.resend.com/emails')
    const sent = JSON.parse(String(init.body))
    expect(sent.to).toEqual(['me@example.kr'])
    expect(sent.subject).toContain('홍길동')
    expect(sent.text).toContain('010-1234-5678')
  })

  it('메일 설정이 없으면 웹훅으로 보낸다', async () => {
    vi.stubEnv('RESEND_API_KEY', '')
    vi.stubEnv('APPLY_WEBHOOK_URL', 'https://hooks.example/x')
    const fetchMock = vi.fn().mockResolvedValue(new Response('ok', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    expect((await POST(request(APPLICATION))).status).toBe(200)
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://hooks.example/x')
  })

  it('아무 설정도 없으면 503', async () => {
    vi.stubEnv('RESEND_API_KEY', '')
    vi.stubEnv('APPLY_NOTIFY_EMAIL', '')
    vi.stubEnv('APPLY_WEBHOOK_URL', '')
    vi.stubGlobal('fetch', vi.fn())
    expect((await POST(request(APPLICATION))).status).toBe(503)
  })

  it('메일 서비스가 거절하면 502 로 알린다', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test')
    vi.stubEnv('APPLY_NOTIFY_EMAIL', 'me@example.kr')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 403 })))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect((await POST(request(APPLICATION))).status).toBe(502)
  })
})
