import type { Report } from './diagnose/types'
import type { Listing, ListingInput } from './market/listing'
import { isEventKind, type DailyCount, type EventKind } from './market/events'

export type ApplyInput = {
  name: string
  contact: string
  url: string
  product: string
  memo: string
  /** 사람에게 보이지 않는 칸. 자동 프로그램을 거르는 데 쓴다. */
  website: string
}

const FALLBACK = '연결이 원활하지 않아요. 잠시 뒤 다시 시도해 주세요.'

const messageOf = (body: unknown): string =>
  typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string'
    ? body.message
    : FALLBACK

const call = async (
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  payload?: unknown,
  headers: Record<string, string> = {},
): Promise<unknown> => {
  const response = await fetch(path, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  }).catch(() => {
    throw new Error(FALLBACK)
  })
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) throw new Error(messageOf(body))
  return body
}

const post = (path: string, payload: unknown): Promise<unknown> => call('POST', path, payload)

const field = (body: unknown, key: string): unknown =>
  typeof body === 'object' && body !== null
    ? Object.entries(body).find(([name]) => name === key)?.[1]
    : undefined

const isReport = (body: unknown): body is Report =>
  typeof body === 'object' && body !== null && 'checks' in body && Array.isArray(body.checks)

export const requestDiagnosis = async (url: string): Promise<Report> => {
  const body = await post('/api/diagnose', { url })
  if (!isReport(body)) throw new Error(FALLBACK)
  return body
}

export const requestApply = async (input: ApplyInput): Promise<void> => {
  await post('/api/apply', input)
}

export type PendingListing = Listing & { sellerContact: string; createdAt: string }

export type Created = { id: string; token: string }

// 서버가 만든 값이라 모양까지만 확인하고 그대로 쓴다.
const isListing = (value: unknown): value is Listing =>
  typeof field(value, 'id') === 'string' && Array.isArray(field(value, 'stages'))

const listingsOf = <T extends Listing>(body: unknown, guard: (value: unknown) => value is T): T[] => {
  const list = field(body, 'listings')
  return Array.isArray(list) ? list.filter(guard) : []
}

const isPending = (value: unknown): value is PendingListing =>
  isListing(value) && typeof field(value, 'sellerContact') === 'string'

export const fetchListings = async (): Promise<Listing[]> =>
  listingsOf(await call('GET', '/api/listings'), isListing)

export const fetchListing = async (id: string): Promise<Listing> => {
  const listing = field(await call('GET', `/api/listings?id=${encodeURIComponent(id)}`), 'listing')
  if (!isListing(listing)) throw new Error(FALLBACK)
  return listing
}

export const createListing = async (input: ListingInput & { website: string }): Promise<Created> => {
  const body = await post('/api/listings', input)
  const id = field(body, 'id')
  const token = field(body, 'token')
  if (typeof id !== 'string' || typeof token !== 'string') throw new Error(FALLBACK)
  return { id, token }
}

export const removeListing = async (id: string, token: string): Promise<void> => {
  await call('DELETE', '/api/listings', { id, token })
}

export type Me = { id: string; nickname: string; imageUrl: string | null }

/** 내가 올린 글. 승인 전이거나 거절된 글도 들어 있다. */
export type OwnListing = Listing & { status: string }

export type Member = Me & {
  status: 'active' | 'blocked'
  createdAt: string
  lastLoginAt: string
  listingCount: number
}

const isMe = (value: unknown): value is Me =>
  typeof field(value, 'id') === 'string' && typeof field(value, 'nickname') === 'string'

export const fetchMe = async (): Promise<Me | null> => {
  const user = field(await call('GET', '/api/auth'), 'user')
  return isMe(user) ? user : null
}

export const logout = async (): Promise<void> => {
  await post('/api/auth', { action: 'logout' })
}

export const leave = async (): Promise<void> => {
  await post('/api/auth', { action: 'leave' })
}

const isOwn = (value: unknown): value is OwnListing =>
  isListing(value) && typeof field(value, 'status') === 'string'

export const fetchOwnListings = async (): Promise<OwnListing[]> =>
  listingsOf(await call('GET', '/api/listings?mine=1'), isOwn)

export const removeOwnListing = async (id: string): Promise<void> => {
  await call('DELETE', '/api/listings', { id })
}

export const fetchPending = async (adminKey: string): Promise<PendingListing[]> =>
  listingsOf(await call('GET', '/api/admin', undefined, { 'x-admin-key': adminKey }), isPending)

export const reviewListing = async (
  adminKey: string,
  id: string,
  action: 'approve' | 'reject',
): Promise<void> => {
  await call('POST', '/api/admin', { id, action }, { 'x-admin-key': adminKey })
}

const isMember = (value: unknown): value is Member =>
  isMe(value) && typeof field(value, 'listingCount') === 'number'

export const fetchMembers = async (adminKey: string): Promise<Member[]> => {
  const list = field(
    await call('GET', '/api/admin?members=1', undefined, { 'x-admin-key': adminKey }),
    'members',
  )
  return Array.isArray(list) ? list.filter(isMember) : []
}

export const setMemberBlocked = async (
  adminKey: string,
  userId: string,
  isBlocked: boolean,
): Promise<void> => {
  const action = isBlocked ? 'block' : 'unblock'
  await call('POST', '/api/admin', { userId, action }, { 'x-admin-key': adminKey })
}

/** 숫자만 센다. 실패해도 화면은 그대로 둔다. */
export const track = (kind: EventKind): void => {
  void fetch('/api/events', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ kind }),
    keepalive: true,
  }).catch(() => undefined)
}

const isDailyCount = (value: unknown): value is DailyCount =>
  typeof value === 'object' &&
  value !== null &&
  'day' in value &&
  typeof value.day === 'string' &&
  'kind' in value &&
  typeof value.kind === 'string' &&
  isEventKind(value.kind) &&
  'count' in value &&
  typeof value.count === 'number'

export const fetchCounts = async (adminKey: string): Promise<DailyCount[]> => {
  const list = field(
    await call('GET', '/api/admin?stats=1', undefined, { 'x-admin-key': adminKey }),
    'counts',
  )
  return Array.isArray(list) ? list.filter(isDailyCount) : []
}
