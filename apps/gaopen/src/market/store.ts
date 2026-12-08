import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import pg from 'pg'
import type { Listing, ListingInput, ListingKind, StageStatus } from './listing.js'

type Row = Record<string, unknown>

export type NewListing = ListingInput & {
  imageUrl: string | null
  readiness: number
  stages: StageStatus[]
  ownerId: string
}

/** 내가 올린 글. 승인 전이거나 거절된 글도 주인에게는 보인다. */
export type OwnListing = Listing & { status: string; createdAt: string }

/** 승인을 기다리는 글. 관리 화면에서만 보며 판매자 연락처가 들어 있다. */
export type PendingListing = Listing & { sellerContact: string; createdAt: string }

export class StoreUnavailableError extends Error {}

let pool: pg.Pool | null = null

// 저장소 주소가 없는 상태에서도 다른 기능은 돌아가도록 처음 쓸 때 연결한다.
export const query = async (text: string, values: unknown[] = []): Promise<Row[]> => {
  const url = process.env.DATABASE_URL
  if (!url) throw new StoreUnavailableError('DATABASE_URL 이 없다')
  pool ??= new pg.Pool({ connectionString: url, max: 5 })
  const result = await pool.query<Row>(text, values)
  return result.rows
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '')

const isoOrNull = (value: unknown): string | null => {
  if (value instanceof Date) return value.toISOString()
  return typeof value === 'string' ? value : null
}

const isStageStatus = (value: unknown): value is StageStatus =>
  typeof value === 'object' && value !== null && 'id' in value && 'status' in value

const toKind = (value: unknown): ListingKind => (value === 'transfer' ? 'transfer' : 'use')

const toListing = (row: Row): Listing => ({
  id: text(row.id),
  kind: toKind(row.kind),
  name: text(row.name),
  tagline: text(row.tagline),
  description: text(row.description),
  url: text(row.url),
  price: text(row.price),
  buyLink: text(row.buy_link),
  seller: text(row.seller),
  imageUrl: typeof row.image_url === 'string' ? row.image_url : null,
  readiness: typeof row.readiness === 'number' ? row.readiness : 0,
  stages: Array.isArray(row.stages) ? row.stages.filter(isStageStatus) : [],
  publishedAt: isoOrNull(row.published_at),
})

export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex')

/** 길이가 달라도 걸리는 시간이 같도록 해시끼리 비교한다. */
export const safeEqual = (a: string, b: string): boolean =>
  timingSafeEqual(Buffer.from(hashToken(a)), Buffer.from(hashToken(b)))

const INSERT = `
  insert into listings (
    id, kind, name, tagline, description, url, price, buy_link,
    seller, seller_contact, image_url, readiness, stages, edit_token_hash, owner_id
  ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14, $15)`

/** 글을 승인 대기 상태로 저장하고, 주소에 쓸 id 와 판매자만 아는 열쇠를 돌려준다. */
export const createListing = async (input: NewListing): Promise<{ id: string; token: string }> => {
  const id = randomBytes(6).toString('base64url')
  const token = randomBytes(24).toString('base64url')
  await query(INSERT, [
    id,
    input.kind,
    input.name,
    input.tagline,
    input.description,
    input.url,
    input.price,
    input.buyLink,
    input.seller,
    input.sellerContact,
    input.imageUrl,
    input.readiness,
    JSON.stringify(input.stages),
    hashToken(token),
    input.ownerId,
  ])
  return { id, token }
}

export const listPublished = async (): Promise<Listing[]> => {
  const rows = await query(
    `select * from listings where status = 'published' order by published_at desc limit 200`,
  )
  return rows.map(toListing)
}

export const getPublished = async (id: string): Promise<Listing | null> => {
  const rows = await query(`select * from listings where id = $1 and status = 'published'`, [id])
  return rows[0] ? toListing(rows[0]) : null
}

export const listPending = async (): Promise<PendingListing[]> => {
  const rows = await query(
    `select * from listings where status = 'pending' order by created_at asc limit 200`,
  )
  return rows.map((row) => ({
    ...toListing(row),
    sellerContact: text(row.seller_contact),
    createdAt: isoOrNull(row.created_at) ?? '',
  }))
}

/** 승인 대기 글을 공개하거나 거절한다. 바뀐 글이 없으면 false. */
export const review = async (id: string, approve: boolean): Promise<boolean> => {
  const rows = approve
    ? await query(
        `update listings set status = 'published', published_at = now()
         where id = $1 and status = 'pending' returning id`,
        [id],
      )
    : await query(
        `update listings set status = 'rejected' where id = $1 and status = 'pending' returning id`,
        [id],
      )
  return rows.length > 0
}

/** 판매자가 자기 열쇠로 글을 내린다. 열쇠가 맞지 않으면 false. */
export const removeByToken = async (id: string, token: string): Promise<boolean> => {
  const rows = await query(
    `update listings set status = 'removed'
     where id = $1 and edit_token_hash = $2 and status in ('pending', 'published')
     returning id`,
    [id, hashToken(token)],
  )
  return rows.length > 0
}

export const listOwn = async (ownerId: string): Promise<OwnListing[]> => {
  const rows = await query(
    `select * from listings where owner_id = $1 and status <> 'removed'
     order by created_at desc limit 100`,
    [ownerId],
  )
  return rows.map((row) => ({
    ...toListing(row),
    status: text(row.status),
    createdAt: isoOrNull(row.created_at) ?? '',
  }))
}

/** 로그인한 주인이 자기 글을 내린다. 남의 글이면 false. */
export const removeByOwner = async (id: string, ownerId: string): Promise<boolean> => {
  const rows = await query(
    `update listings set status = 'removed'
     where id = $1 and owner_id = $2 and status <> 'removed' returning id`,
    [id, ownerId],
  )
  return rows.length > 0
}

/** 서버가 켜질 때 표를 최신 모양으로 맞춘다. 여러 문장이 든 글을 그대로 실행한다. */
export const runScript = async (script: string): Promise<void> => {
  await query('select 1')
  await pool?.query(script)
}
