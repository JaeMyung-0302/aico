import type { Goal, StageSummary } from './summary'

export type Product = {
  id: 'open' | 'pay' | 'store'
  name: string
  price: string
  days: string
  includes: string[]
}

export const PRODUCTS: Product[] = [
  {
    id: 'open',
    name: '주소 열기',
    price: '29만 원',
    days: '3일',
    includes: [
      '누구나 들어올 수 있게 올리기',
      '내 이름으로 된 주소 연결',
      '사업자 정보·약관·개인정보처리방침·환불 규정',
      '카카오톡 공유 미리보기, 네이버·구글 검색 등록',
    ],
  },
  {
    id: 'pay',
    name: '돈 받기',
    price: '49만 원',
    days: '5일 + 심사 기간',
    includes: ['"주소 열기" 전부', '카드 결제 연결', '카드사 심사 서류와 반려 대응'],
  },
  {
    id: 'store',
    name: '스토어 올리기',
    price: '79만 원',
    days: '7일 + 심사 기간',
    includes: ['"돈 받기" 전부', '앱 스토어 1곳 등록과 심사 제출', '반려 1회 대응'],
  },
]

/** 앱을 원하면 "스토어 올리기", 돈을 받을 건데 결제가 비어 있으면 "돈 받기", 그 밖에는 "주소 열기". */
export const recommend = (
  stages: StageSummary[],
  wantsApp: boolean,
  goal: Goal = 'sell',
): Product['id'] => {
  if (wantsApp) return 'store'
  if (goal === 'free') return 'open'
  const pay = stages.find((stage) => stage.id === 'pay')
  return pay?.status === 'missing' ? 'pay' : 'open'
}
