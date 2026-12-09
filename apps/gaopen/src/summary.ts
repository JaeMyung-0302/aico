import type { CheckResult, StageId, Status } from './diagnose/types.js'

export type Stage = { id: StageId; step: number; name: string; question: string }

export const STAGES: Stage[] = [
  { id: 'show', step: 1, name: '보여 주기', question: '누구나 들어올 수 있는 내 주소가 있나요' },
  { id: 'trust', step: 2, name: '믿게 하기', question: '처음 온 손님이 믿고 결제할 만한가요' },
  { id: 'pay', step: 3, name: '돈 받기', question: '카드로 결제받을 수 있나요' },
  { id: 'promote', step: 4, name: '알리기', question: '카카오톡에 공유하고 검색에 나오나요' },
]

/** 돈을 받으려는지(sell), 아직은 무료로 공개하려는지(free). */
export type Goal = 'sell' | 'free'

/** 무료로 공개할 때도 챙겨야 하는 항목. 사업자·결제·가격·환불처럼 팔 때만 필요한 것은 뺀다. */
const FREE_CHECK_IDS = new Set([
  'own-domain',
  'secure',
  'www',
  'not-found',
  'contact',
  'privacy',
  'policies',
  'secrets',
  'database',
  'title',
  'share',
  'mobile',
  'crawl',
  'search',
])

const FREE_QUESTION: Partial<Record<StageId, string>> = {
  trust: '처음 온 사람이 믿고 쓸 만한가요',
}

export const checksFor = (checks: CheckResult[], goal: Goal): CheckResult[] =>
  goal === 'free' ? checks.filter((check) => FREE_CHECK_IDS.has(check.id)) : checks

export type StageSummary = Stage & {
  status: Status
  checks: CheckResult[]
  /** 손볼 것(없음 + 주의)의 개수. */
  todo: number
}

const worst = (statuses: Status[]): Status => {
  if (statuses.includes('missing')) return 'missing'
  if (statuses.includes('warn')) return 'warn'
  if (statuses.includes('pass')) return 'pass'
  return 'unknown'
}

/** 단계별로 묶는다. 무료 공개면 항목이 하나도 없는 단계(돈 받기)는 보여 주지 않는다. */
export const summarize = (checks: CheckResult[], goal: Goal = 'sell'): StageSummary[] =>
  STAGES.map((stage) => {
    const own = checks.filter((check) => check.stage === stage.id)
    return {
      ...stage,
      question: goal === 'free' ? (FREE_QUESTION[stage.id] ?? stage.question) : stage.question,
      checks: own,
      status: worst(own.map((check) => check.status)),
      todo: own.filter((check) => check.status === 'missing' || check.status === 'warn').length,
    }
  })
    .filter((stage) => goal === 'sell' || stage.checks.length > 0)
    // 숨긴 단계가 있어도 번호는 1, 2, 3 으로 이어지게 한다.
    .map((stage, index) => ({ ...stage, step: index + 1 }))

/** 확인된 항목 중 통과한 비율(0~100). 확인하지 못한 항목은 계산에서 뺀다. */
export const readiness = (checks: CheckResult[]): number => {
  const known = checks.filter((check) => check.status !== 'unknown')
  if (known.length === 0) return 0
  return Math.round((known.filter((check) => check.status === 'pass').length / known.length) * 100)
}
