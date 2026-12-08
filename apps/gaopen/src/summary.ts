import type { CheckResult, StageId, Status } from './diagnose/types.js'

export type Stage = { id: StageId; step: number; name: string; question: string }

export const STAGES: Stage[] = [
  { id: 'show', step: 1, name: '보여 주기', question: '누구나 들어올 수 있는 내 주소가 있나요' },
  { id: 'trust', step: 2, name: '믿게 하기', question: '처음 온 손님이 믿고 결제할 만한가요' },
  { id: 'pay', step: 3, name: '돈 받기', question: '카드로 결제받을 수 있나요' },
  { id: 'promote', step: 4, name: '알리기', question: '카카오톡에 공유하고 검색에 나오나요' },
]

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

export const summarize = (checks: CheckResult[]): StageSummary[] =>
  STAGES.map((stage) => {
    const own = checks.filter((check) => check.stage === stage.id)
    return {
      ...stage,
      checks: own,
      status: worst(own.map((check) => check.status)),
      todo: own.filter((check) => check.status === 'missing' || check.status === 'warn').length,
    }
  })

/** 확인된 항목 중 통과한 비율(0~100). 확인하지 못한 항목은 계산에서 뺀다. */
export const readiness = (checks: CheckResult[]): number => {
  const known = checks.filter((check) => check.status !== 'unknown')
  if (known.length === 0) return 0
  return Math.round((known.filter((check) => check.status === 'pass').length / known.length) * 100)
}
