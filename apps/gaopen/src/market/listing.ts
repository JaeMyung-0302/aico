import type { StageId, Status } from '../diagnose/types.js'

export type ListingKind = 'use' | 'transfer'

export const KIND_LABEL: Record<ListingKind, string> = {
  use: '바로 써 보게 하기',
  transfer: '통째로 넘기기',
}

export const KIND_HINT: Record<ListingKind, string> = {
  use: '무료든 유료든, 사람들이 지금 써 볼 수 있어요',
  transfer: '서비스와 코드를 다른 사람에게 넘겨요',
}

/** 구경하는 사람에게 보여 주는 이름. */
export const KIND_BUYER_LABEL: Record<ListingKind, string> = {
  use: '바로 써 보기',
  transfer: '통째로 인수',
}

export const KIND_BUYER_HINT: Record<ListingKind, string> = {
  use: '지금 바로 써 볼 수 있어요',
  transfer: '서비스와 코드를 통째로 넘겨받아요',
}

export type StageStatus = { id: StageId; status: Status }

/** 판매자가 적어 내는 값. */
export type ListingInput = {
  kind: ListingKind
  name: string
  tagline: string
  description: string
  url: string
  price: string
  buyLink: string
  seller: string
  sellerContact: string
}

/** 누구에게나 보여 주는 글. 판매자 연락처와 열쇠는 들어 있지 않다. */
export type Listing = {
  id: string
  kind: ListingKind
  name: string
  tagline: string
  description: string
  url: string
  price: string
  buyLink: string
  seller: string
  imageUrl: string | null
  readiness: number
  stages: StageStatus[]
  publishedAt: string | null
}

type Rule = { label: string; min: number; max: number }

const RULES: Record<Exclude<keyof ListingInput, 'kind' | 'url' | 'buyLink'>, Rule> = {
  name: { label: '이름', min: 2, max: 40 },
  tagline: { label: '한 줄 소개', min: 5, max: 80 },
  description: { label: '자세한 설명', min: 20, max: 1500 },
  price: { label: '가격', min: 1, max: 40 },
  seller: { label: '판매자 이름', min: 1, max: 30 },
  sellerContact: { label: '연락처', min: 3, max: 80 },
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; message: string }

const textOf = (body: object, key: string): string => {
  const value: unknown = Object.entries(body).find(([name]) => name === key)?.[1]
  return typeof value === 'string' ? value.trim() : ''
}

/** 구매자가 눌러서 가는 곳. https 주소이거나 메일 주소만 받는다. */
export const normalizeBuyLink = (input: string): string | null => {
  if (/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(input)) return `mailto:${input}`
  if (!URL.canParse(input)) return null
  const url = new URL(input)
  return url.protocol === 'https:' && url.hostname.includes('.') ? url.toString() : null
}

const lengthError = (body: object): string | null => {
  for (const [key, rule] of Object.entries(RULES)) {
    const length = textOf(body, key).length
    if (length < rule.min) return `${rule.label}을(를) ${rule.min}자 이상 적어 주세요.`
    if (length > rule.max) return `${rule.label}은(는) ${rule.max}자까지 적을 수 있어요.`
  }
  return null
}

/** 받은 값을 글자로만 읽고 길이와 모양을 확인한다. 서비스 주소가 열리는지는 따로 확인한다. */
export const parseListingInput = (body: unknown): Parsed<ListingInput> => {
  if (typeof body !== 'object' || body === null)
    return { ok: false, message: '내용을 다시 확인해 주세요.' }
  const kind = textOf(body, 'kind')
  if (kind !== 'use' && kind !== 'transfer')
    return { ok: false, message: '어떻게 팔지 골라 주세요.' }
  const error = lengthError(body)
  if (error) return { ok: false, message: error }
  const url = textOf(body, 'url')
  if (url === '' || url.length > 300) return { ok: false, message: '서비스 주소를 적어 주세요.' }
  // 비워 두면 '' 로 받고, 올릴 때 확인한 서비스 주소로 채운다.
  const buyLinkText = textOf(body, 'buyLink')
  const buyLink = buyLinkText === '' ? '' : normalizeBuyLink(buyLinkText)
  if (buyLink === null || buyLink.length > 300)
    return {
      ok: false,
      message: '구매자가 갈 곳은 https 로 시작하는 주소나 메일 주소로 적어 주세요.',
    }
  return {
    ok: true,
    value: {
      kind,
      url,
      buyLink,
      name: textOf(body, 'name'),
      tagline: textOf(body, 'tagline'),
      description: textOf(body, 'description'),
      price: textOf(body, 'price'),
      seller: textOf(body, 'seller'),
      sellerContact: textOf(body, 'sellerContact'),
    },
  }
}
