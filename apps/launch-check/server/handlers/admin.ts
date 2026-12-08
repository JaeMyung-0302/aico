import { failure, json, textField } from '../../src/market/http.js'
import { listPending, review, safeEqual } from '../../src/market/store.js'
import { recentCounts } from '../../src/market/stats.js'
import { listMembers, setMemberBlocked } from '../../src/market/users.js'

const isAdmin = (request: Request): boolean => {
  const expected = process.env.ADMIN_KEY
  const given = request.headers.get('x-admin-key') ?? ''
  // 열쇠를 정하지 않았으면 아무도 들어올 수 없다.
  return Boolean(expected) && expected !== undefined && safeEqual(given, expected)
}

const DENIED = { message: '관리 열쇠가 맞지 않아요.' }

export const GET = async (request: Request): Promise<Response> => {
  if (!isAdmin(request)) return json(DENIED, 401)
  try {
    if (new URL(request.url).searchParams.has('stats')) return json({ counts: await recentCounts() })
    if (new URL(request.url).searchParams.has('members'))
      return json({ members: await listMembers() })
    return json({ listings: await listPending() })
  } catch (error) {
    return failure('admin get', error)
  }
}

export const POST = async (request: Request): Promise<Response> => {
  if (!isAdmin(request)) return json(DENIED, 401)
  try {
    const body: unknown = await request.json().catch(() => null)
    const action = textField(body, 'action')
    if (action === 'block' || action === 'unblock')
      return (await setMemberBlocked(textField(body, 'userId'), action === 'block'))
        ? json({ ok: true })
        : json({ message: '없는 회원이에요.' }, 404)
    if (action !== 'approve' && action !== 'reject')
      return json({ message: '승인 또는 거절만 할 수 있어요.' }, 400)
    const changed = await review(textField(body, 'id'), action === 'approve')
    return changed ? json({ ok: true }) : json({ message: '이미 처리된 글이에요.' }, 404)
  } catch (error) {
    return failure('admin post', error)
  }
}
