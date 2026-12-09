import type { CheckResult } from './diagnose/types'

export type QuestionId = 'tool' | 'selling' | 'business' | 'kind' | 'deadline'

export type Question = { id: QuestionId; ask: string; options: string[] }

export type Answers = Record<QuestionId, string>

export const NO_BUSINESS = '없어요'
export const FREE = '아직 무료예요'
export const APP_KINDS = ['휴대폰 앱', '둘 다']

export const QUESTIONS: Question[] = [
  {
    id: 'tool',
    ask: '무엇으로 만들었나요?',
    options: ['러버블', '커서·클로드 코드', '볼트·레플릿', '다른 도구'],
  },
  {
    id: 'selling',
    ask: '무엇을 팔 건가요?',
    options: ['매달 받는 구독', '한 번 사는 상품', '예약·상담', FREE],
  },
  { id: 'business', ask: '사업자등록이 있나요?', options: ['있어요', '준비 중이에요', NO_BUSINESS] },
  { id: 'kind', ask: '어디에서 쓰는 서비스인가요?', options: ['웹사이트', ...APP_KINDS] },
  { id: 'deadline', ask: '언제까지 열고 싶나요?', options: ['이번 주', '이번 달', '정하지 않았어요'] },
]

const businessCheck = (business: string): CheckResult => ({
  id: 'biz-number',
  stage: 'trust',
  title: '사업자 정보 표시',
  ...(business === '있어요'
    ? { status: 'warn', detail: '사업자등록이 있으니, 화면 아래에 정보를 표시하기만 하면 돼요.' }
    : {
        status: 'missing',
        detail:
          '카드 결제를 받으려면 사업자등록이 필요해요. 집 주소로 하루 만에 낼 수 있고, 순서를 안내해 드려요.',
      }),
})

const paymentCheck = ({ selling, business }: Answers): CheckResult => {
  const base = { id: 'payment', stage: 'pay', title: '카드 결제 연결' } as const
  if (selling === FREE)
    return { ...base, status: 'pass', detail: '돈을 받지 않는 동안에는 결제가 필요 없어요.' }
  if (business === '있어요')
    return { ...base, status: 'missing', detail: '주소가 생기면 바로 카드 결제 심사를 넣을 수 있어요.' }
  return {
    ...base,
    status: 'missing',
    detail:
      '사업자등록 전에는 카드 결제 심사를 받을 수 없어요. 그동안은 결제 링크나 계좌이체로 먼저 팔아 볼 수 있어요.',
  }
}

/** 아직 주소가 없는 사람의 답으로 같은 4단계 결과를 만든다. */
export const checksFromAnswers = (answers: Answers): CheckResult[] => [
  {
    id: 'own-domain',
    stage: 'show',
    title: '누구나 들어올 수 있는 주소',
    status: 'missing',
    detail: '지금은 나만 볼 수 있어요. 주소가 생겨야 손님에게 보여 줄 수 있어요.',
  },
  businessCheck(answers.business),
  {
    id: 'policies',
    stage: 'trust',
    title: answers.selling === FREE ? '약관·개인정보처리방침' : '약관·개인정보처리방침·환불 규정',
    status: 'unknown',
    detail: '주소가 생기면 함께 확인해 드려요.',
  },
  paymentCheck(answers),
  {
    id: 'share',
    stage: 'promote',
    title: '카카오톡 공유와 검색',
    status: 'unknown',
    detail: '주소가 생기면 함께 확인해 드려요.',
  },
]

export const answersMemo = (answers: Answers): string =>
  QUESTIONS.map((question) => `${question.ask} ${answers[question.id]}`).join(' / ')
