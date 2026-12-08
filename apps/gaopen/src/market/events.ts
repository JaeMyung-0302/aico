/** 화면과 서버가 함께 쓰는 이름. DB 를 쓰지 않아 화면 코드에 넣어도 된다. */

/** 세는 일. 화면에서 보내는 이름과 관리 화면의 이름표가 여기서 정해진다. */
export const EVENT_LABEL = {
  diagnose: '주소 진단',
  questions: '질문 진단',
  apply: '대행 신청',
  buy_click: '서비스 보러 가기',
} as const

export type EventKind = keyof typeof EVENT_LABEL

export const isEventKind = (value: string): value is EventKind => Object.hasOwn(EVENT_LABEL, value)

export type DailyCount = { day: string; kind: EventKind; count: number }
