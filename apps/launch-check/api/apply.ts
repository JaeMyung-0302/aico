const FIELDS = ['name', 'contact', 'url', 'product', 'memo'] as const

type Field = (typeof FIELDS)[number]
type Application = Record<Field, string>

const MAX_LENGTH: Record<Field, number> = { name: 40, contact: 80, url: 300, product: 40, memo: 1000 }

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })

const textOf = (body: object, key: string): string => {
  const value: unknown = Object.entries(body).find(([name]) => name === key)?.[1]
  return typeof value === 'string' ? value.trim() : ''
}

/** 받은 값을 글자로만 읽고 길이를 자른다. 이름과 연락처가 없으면 null. */
export const parseApplication = (body: unknown): Application | null => {
  if (typeof body !== 'object' || body === null) return null
  const [name, contact, url, product, memo] = FIELDS.map((field) =>
    textOf(body, field).slice(0, MAX_LENGTH[field]),
  )
  if (!name || !contact) return null
  return { name, contact, url: url ?? '', product: product ?? '', memo: memo ?? '' }
}

const toMessage = (application: Application): string =>
  [
    '새 출시 대행 신청',
    `이름: ${application.name}`,
    `연락처: ${application.contact}`,
    `주소: ${application.url || '(없음)'}`,
    `상품: ${application.product || '(미정)'}`,
    `메모: ${application.memo || '(없음)'}`,
  ].join('\n')

class NotConfiguredError extends Error {}

/** 메일로 알린다. Resend 의 시험용 보내는 주소는 Resend 가입 메일로만 보낼 수 있다. */
const sendMail = async (apiKey: string, to: string, application: Application): Promise<void> => {
  const sent = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: process.env.APPLY_MAIL_FROM || '가오픈 알림 <onboarding@resend.dev>',
      to: [to],
      subject: `[가오픈] 출시 대행 신청 - ${application.name}`,
      text: toMessage(application),
    }),
    signal: AbortSignal.timeout(8000),
  })
  if (!sent.ok) throw new Error(`resend responded ${sent.status}`)
}

const sendWebhook = async (webhook: string, application: Application): Promise<void> => {
  const sent = await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: toMessage(application) }),
    signal: AbortSignal.timeout(8000),
  })
  if (!sent.ok) throw new Error(`webhook responded ${sent.status}`)
}

/** 메일 설정이 있으면 메일로, 없으면 웹훅으로 보낸다. 둘 다 없으면 받지 않는다. */
const deliver = async (application: Application): Promise<void> => {
  const apiKey = process.env.RESEND_API_KEY
  const to = process.env.APPLY_NOTIFY_EMAIL
  if (apiKey && to) return sendMail(apiKey, to, application)
  const webhook = process.env.APPLY_WEBHOOK_URL
  if (webhook) return sendWebhook(webhook, application)
  throw new NotConfiguredError('RESEND_API_KEY·APPLY_NOTIFY_EMAIL 또는 APPLY_WEBHOOK_URL 이 없다')
}

export const POST = async (request: Request): Promise<Response> => {
  const body: unknown = await request.json().catch(() => null)
  // 사람 눈에 안 보이는 칸이 채워져 있으면 자동 프로그램이 보낸 것으로 보고 조용히 버린다.
  if (typeof body === 'object' && body !== null && textOf(body, 'website') !== '')
    return json({ ok: true })
  const application = parseApplication(body)
  if (application === null) return json({ message: '이름과 연락처를 적어 주세요.' }, 400)
  try {
    await deliver(application)
    return json({ ok: true })
  } catch (error) {
    console.error('apply failed', error)
    const message =
      error instanceof NotConfiguredError
        ? '지금은 신청을 받을 수 없어요. 잠시 뒤 다시 시도해 주세요.'
        : '신청이 전달되지 않았어요. 잠시 뒤 다시 시도해 주세요.'
    return json({ message }, error instanceof NotConfiguredError ? 503 : 502)
  }
}
