import { isEventKind, type DailyCount, type EventKind } from './events.js'
import { query } from './store.js'

/** 오늘(한국 시간) 칸을 하나 올린다. */
export const recordEvent = async (kind: EventKind): Promise<void> => {
  await query(
    `insert into daily_counts (day, kind, count)
     values ((now() at time zone 'Asia/Seoul')::date, $1, 1)
     on conflict (day, kind) do update set count = daily_counts.count + 1`,
    [kind],
  )
}

/** 최근 며칠의 숫자. 오늘이 맨 앞. */
export const recentCounts = async (days = 14): Promise<DailyCount[]> => {
  const rows = await query(
    `select to_char(day, 'YYYY-MM-DD') as day, kind, count from daily_counts
     where day > (now() at time zone 'Asia/Seoul')::date - $1::int
     order by day desc`,
    [days],
  )
  return rows.flatMap((row) => {
    const kind = String(row.kind)
    return isEventKind(kind) ? [{ day: String(row.day), kind, count: Number(row.count) }] : []
  })
}
