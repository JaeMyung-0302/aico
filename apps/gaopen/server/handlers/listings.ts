import { analyze } from '../../src/diagnose/checks.js'
import { collect } from '../../src/diagnose/collect.js'
import { DiagnoseError, parseTarget } from '../../src/diagnose/guard.js'
import { metaContent } from '../../src/diagnose/html.js'
import type { Snapshot } from '../../src/diagnose/types.js'
import { failure, json, textField } from '../../src/market/http.js'
import { parseListingInput, type ListingInput } from '../../src/market/listing.js'
import { currentUser, isSameOrigin } from '../../src/market/session.js'
import {
  createListing,
  getPublished,
  listOwn,
  listPublished,
  removeByOwner,
  removeByToken,
} from '../../src/market/store.js'
import { readiness, summarize } from '../../src/summary.js'

/** 서비스가 내건 대표 사진. https 로 열리는 것만 쓴다. */
const imageOf = ({ html, finalUrl }: Snapshot): string | null => {
  const source = metaContent(html, 'og:image')
  if (!source || !URL.canParse(source, finalUrl)) return null
  const url = new URL(source, finalUrl)
  return url.protocol === 'https:' ? url.toString() : null
}

const notify = async (input: ListingInput, id: string): Promise<void> => {
  const webhook = process.env.APPLY_WEBHOOK_URL
  if (!webhook) return
  const text = [
    '장터에 새 글이 올라와 승인을 기다립니다',
    `이름: ${input.name}`,
    `주소: ${input.url}`,
    `판매자: ${input.seller} (${input.sellerContact})`,
    `글 번호: ${id}`,
  ].join('\n')
  // 알림이 실패해도 글은 이미 저장됐으니 판매자에게는 성공으로 답한다.
  await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(5000),
  }).catch((error: unknown) => console.error('listing notify failed', error))
}

const LOGIN_NEEDED = { message: '로그인이 필요해요.' }
const FORBIDDEN = { message: '허용되지 않은 요청이에요.' }

export const GET = async (request: Request): Promise<Response> => {
  try {
    const params = new URL(request.url).searchParams
    if (params.has('mine')) {
      const user = await currentUser(request)
      return user ? json({ listings: await listOwn(user.id) }) : json(LOGIN_NEEDED, 401)
    }
    const id = params.get('id')
    if (id === null) return json({ listings: await listPublished() })
    const listing = await getPublished(id)
    return listing ? json({ listing }) : json({ message: '없는 글이에요.' }, 404)
  } catch (error) {
    return failure('listings get', error)
  }
}

export const POST = async (request: Request): Promise<Response> => {
  if (!isSameOrigin(request)) return json(FORBIDDEN, 403)
  try {
    const body: unknown = await request.json().catch(() => null)
    // 사람 눈에 안 보이는 칸이 채워져 있으면 자동 프로그램으로 보고 조용히 버린다.
    if (textField(body, 'website') !== '') return json({ id: '', token: '' })
    const user = await currentUser(request)
    if (!user) return json(LOGIN_NEEDED, 401)
    const parsed = parseListingInput(body)
    if ('message' in parsed) return json({ message: parsed.message }, 400)
    const snapshot = await collect(parseTarget(parsed.value.url))
    const checks = analyze(snapshot)
    const created = await createListing({
      ...parsed.value,
      url: snapshot.finalUrl,
      buyLink: parsed.value.buyLink || snapshot.finalUrl,
      imageUrl: imageOf(snapshot),
      readiness: readiness(checks),
      stages: summarize(checks).map(({ id, status }) => ({ id, status })),
      ownerId: user.id,
    })
    await notify(parsed.value, created.id)
    return json(created, 201)
  } catch (error) {
    if (error instanceof DiagnoseError) return json({ message: error.message }, 400)
    return failure('listings post', error)
  }
}

export const DELETE = async (request: Request): Promise<Response> => {
  if (!isSameOrigin(request)) return json(FORBIDDEN, 403)
  try {
    const body: unknown = await request.json().catch(() => null)
    const id = textField(body, 'id')
    const token = textField(body, 'token')
    // 예전 방식(관리 주소의 열쇠)으로 올린 글도 계속 내릴 수 있다.
    if (token !== '')
      return (await removeByToken(id, token))
        ? json({ ok: true })
        : json({ message: '글을 찾지 못했어요. 관리 주소가 맞는지 확인해 주세요.' }, 404)
    const user = await currentUser(request)
    if (!user) return json(LOGIN_NEEDED, 401)
    return (await removeByOwner(id, user.id))
      ? json({ ok: true })
      : json({ message: '내 글에서 찾지 못했어요.' }, 404)
  } catch (error) {
    return failure('listings delete', error)
  }
}
