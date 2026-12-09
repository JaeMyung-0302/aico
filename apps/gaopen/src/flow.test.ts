import { describe, expect, it } from 'vitest'
import { parseApplication } from '../api/apply'
import type { CheckResult, StageId, Status } from './diagnose/types'
import { recommend } from './products'
import { answersMemo, checksFromAnswers, FREE, NO_BUSINESS, type Answers } from './questionnaire'
import { checksFor, readiness, summarize } from './summary'

const check = (stage: StageId, status: Status): CheckResult => ({
  id: `${stage}-${status}`,
  stage,
  status,
  title: '',
  detail: '',
})

const ANSWERS: Answers = {
  tool: '러버블',
  selling: '한 번 사는 상품',
  business: '있어요',
  kind: '웹사이트',
  deadline: '이번 달',
}

describe('summarize', () => {
  it('단계 상태는 그 안에서 가장 나쁜 항목을 따른다', () => {
    const stages = summarize([
      check('show', 'pass'),
      check('trust', 'pass'),
      check('trust', 'warn'),
      check('pay', 'warn'),
      check('pay', 'missing'),
    ])
    expect(stages.map((stage) => stage.status)).toEqual(['pass', 'warn', 'missing', 'unknown'])
    expect(stages.map((stage) => stage.todo)).toEqual([0, 1, 2, 0])
  })

  it('준비도는 확인하지 못한 항목을 빼고 계산한다', () => {
    expect(readiness([check('show', 'pass'), check('pay', 'missing'), check('pay', 'unknown')])).toBe(50)
    expect(readiness([check('show', 'unknown')])).toBe(0)
  })
})

describe('recommend', () => {
  it('결제가 비어 있으면 "돈 받기", 아니면 "주소 열기", 앱이면 "스토어 올리기"', () => {
    expect(recommend(summarize([check('pay', 'missing')]), false)).toBe('pay')
    expect(recommend(summarize([check('pay', 'pass')]), false)).toBe('open')
    expect(recommend(summarize([check('pay', 'pass')]), true)).toBe('store')
  })
})

describe('checksFromAnswers', () => {
  const statusOf = (answers: Answers, id: string): Status | undefined =>
    checksFromAnswers(answers).find((item) => item.id === id)?.status

  it('주소가 없으면 1단계는 항상 "없음"이다', () => {
    expect(statusOf(ANSWERS, 'own-domain')).toBe('missing')
  })

  it('사업자등록이 있으면 표시만 남고, 없으면 "없음"이다', () => {
    expect(statusOf(ANSWERS, 'biz-number')).toBe('warn')
    expect(statusOf({ ...ANSWERS, business: NO_BUSINESS }, 'biz-number')).toBe('missing')
  })

  it('무료면 결제는 통과, 사업자가 없으면 먼저 팔아 볼 방법을 알려 준다', () => {
    expect(statusOf({ ...ANSWERS, selling: FREE }, 'payment')).toBe('pass')
    const noBusiness = checksFromAnswers({ ...ANSWERS, business: NO_BUSINESS })
    expect(noBusiness.find((item) => item.id === 'payment')?.detail).toContain('계좌이체')
  })

  it('무료면 약관 항목에 환불 규정을 묻지 않는다', () => {
    const titleOf = (answers: Answers) =>
      checksFromAnswers(answers).find((item) => item.id === 'policies')?.title
    expect(titleOf({ ...ANSWERS, selling: FREE })).not.toContain('환불')
    expect(titleOf(ANSWERS)).toContain('환불')
  })

  it('답을 신청 메모 한 줄로 만든다', () => {
    expect(answersMemo(ANSWERS)).toContain('무엇으로 만들었나요? 러버블')
  })
})

describe('parseApplication', () => {
  it('이름과 연락처가 있어야 받는다', () => {
    expect(parseApplication({ name: ' 홍길동 ', contact: '010-0000-0000' })).toEqual({
      name: '홍길동',
      contact: '010-0000-0000',
      url: '',
      product: '',
      memo: '',
    })
    expect(parseApplication({ name: '홍길동' })).toBeNull()
    expect(parseApplication(null)).toBeNull()
    expect(parseApplication({ name: 1, contact: {} })).toBeNull()
  })

  it('너무 긴 값은 자른다', () => {
    const parsed = parseApplication({ name: '가'.repeat(100), contact: 'a', memo: '나'.repeat(5000) })
    expect(parsed?.name).toHaveLength(40)
    expect(parsed?.memo).toHaveLength(1000)
  })
})

describe('무료로 공개할 때', () => {
  const named = (id: string, stage: StageId, status: Status): CheckResult => ({ id, stage, status, title: '', detail: '' })
  const ALL = [
    named('own-domain', 'show', 'missing'),
    named('biz-number', 'trust', 'missing'),
    named('mail-order', 'trust', 'missing'),
    named('privacy', 'trust', 'missing'),
    named('terms', 'trust', 'missing'),
    named('refund', 'trust', 'missing'),
    named('secrets', 'trust', 'pass'),
    named('payment', 'pay', 'missing'),
    named('price', 'pay', 'missing'),
    named('login', 'pay', 'unknown'),
    named('share', 'promote', 'warn'),
  ]

  it('판매에만 필요한 항목은 빼고 본다', () => {
    expect(checksFor(ALL, 'free').map((check) => check.id)).toEqual(['own-domain', 'privacy', 'secrets', 'share'])
    expect(checksFor(ALL, 'sell')).toHaveLength(ALL.length)
  })

  it('돈 받기 단계는 보이지 않고, 믿게 하기는 결제 대신 쓰는 것을 묻는다', () => {
    const stages = summarize(checksFor(ALL, 'free'), 'free')
    expect(stages.map((stage) => stage.id)).toEqual(['show', 'trust', 'promote'])
    expect(stages.map((stage) => stage.step)).toEqual([1, 2, 3])
    expect(stages.find((stage) => stage.id === 'trust')?.question).not.toContain('결제')
  })

  it('결제가 비어 있어도 주소 열기를 권한다', () => {
    const stages = summarize(checksFor(ALL, 'free'), 'free')
    expect(recommend(stages, false, 'free')).toBe('open')
    expect(recommend(summarize(ALL), false, 'sell')).toBe('pay')
  })
})
