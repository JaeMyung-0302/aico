import { randomBytes } from 'node:crypto'
import { hashToken, query } from './store.js'

/** 로그인한 사람에게 보여 주는 내 정보. */
export type User = { id: string; nickname: string; imageUrl: string | null }

/** 관리 화면에서 보는 회원. */
export type Member = User & {
  status: 'active' | 'blocked'
  createdAt: string
  lastLoginAt: string
  listingCount: number
}

export type KakaoProfile = { kakaoId: string; nickname: string; imageUrl: string | null }

const SESSION_DAYS = 30
export const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60

type Row = Record<string, unknown>

const text = (value: unknown): string => (typeof value === 'string' ? value : '')

const iso = (value: unknown): string => (value instanceof Date ? value.toISOString() : text(value))

const toUser = (row: Row): User => ({
  id: text(row.id),
  nickname: text(row.nickname),
  imageUrl: typeof row.image_url === 'string' ? row.image_url : null,
})

/** 처음이면 가입시키고, 다시 온 사람이면 별명·사진을 새로 맞춘다. 막힌 회원이면 null. */
export const upsertKakaoUser = async (profile: KakaoProfile): Promise<User | null> => {
  const rows = await query(
    `insert into users (id, kakao_id, nickname, image_url) values ($1, $2, $3, $4)
     on conflict (kakao_id) do update
       set nickname = excluded.nickname, image_url = excluded.image_url, last_login_at = now()
     returning *`,
    [randomBytes(8).toString('base64url'), profile.kakaoId, profile.nickname, profile.imageUrl],
  )
  const row = rows[0]
  return row && row.status === 'active' ? toUser(row) : null
}

/** 로그인 열쇠를 새로 만든다. 열쇠는 쿠키에만 두고 저장소에는 해시만 남긴다. */
export const createSession = async (userId: string): Promise<string> => {
  const token = randomBytes(32).toString('base64url')
  await query(`delete from sessions where expires_at < now()`)
  await query(
    `insert into sessions (token_hash, user_id, expires_at)
     values ($1, $2, now() + make_interval(days => $3))`,
    [hashToken(token), userId, SESSION_DAYS],
  )
  return token
}

export const userBySession = async (token: string): Promise<User | null> => {
  const rows = await query(
    `select u.* from sessions s join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now() and u.status = 'active'`,
    [hashToken(token)],
  )
  return rows[0] ? toUser(rows[0]) : null
}

export const deleteSession = async (token: string): Promise<void> => {
  await query(`delete from sessions where token_hash = $1`, [hashToken(token)])
}

/** 탈퇴. 올린 글을 내리고 회원 정보와 로그인 상태를 지운다. */
export const deleteUser = async (userId: string): Promise<void> => {
  await query(
    `update listings set status = 'removed'
     where owner_id = $1 and status in ('pending', 'published')`,
    [userId],
  )
  await query(`delete from users where id = $1`, [userId])
}

export const listMembers = async (): Promise<Member[]> => {
  const rows = await query(
    `select u.*, count(l.id) filter (where l.status in ('pending', 'published'))::int as listing_count
     from users u left join listings l on l.owner_id = u.id
     group by u.id order by u.created_at desc limit 500`,
  )
  return rows.map((row) => ({
    ...toUser(row),
    status: row.status === 'blocked' ? 'blocked' : 'active',
    createdAt: iso(row.created_at),
    lastLoginAt: iso(row.last_login_at),
    listingCount: typeof row.listing_count === 'number' ? row.listing_count : 0,
  }))
}

/** 회원을 막거나 푼다. 막으면 로그인이 바로 풀리고 올린 글도 내려간다. */
export const setMemberBlocked = async (userId: string, isBlocked: boolean): Promise<boolean> => {
  const rows = await query(`update users set status = $2 where id = $1 returning id`, [
    userId,
    isBlocked ? 'blocked' : 'active',
  ])
  if (rows.length === 0) return false
  if (!isBlocked) return true
  await query(`delete from sessions where user_id = $1`, [userId])
  await query(
    `update listings set status = 'removed'
     where owner_id = $1 and status in ('pending', 'published')`,
    [userId],
  )
  return true
}
