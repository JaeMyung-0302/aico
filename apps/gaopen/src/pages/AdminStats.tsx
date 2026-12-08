import classNames from 'classnames/bind'
import { fetchCounts } from '../api'
import styles from '../components/Account.module.scss'
import { EVENT_LABEL, type DailyCount, type EventKind } from '../market/events'
import { useAsync } from '../useAsync'

const cx = classNames.bind(styles)

const KINDS = Object.keys(EVENT_LABEL).filter((kind): kind is EventKind => kind in EVENT_LABEL)

const countOf = (counts: DailyCount[], day: string, kind: EventKind): number =>
  counts.find((item) => item.day === day && item.kind === kind)?.count ?? 0

/** 최근 14일 동안 진단·신청이 몇 번 있었는지. 숫자만 있고 누가 했는지는 없다. */
export const AdminStats = ({ adminKey }: { adminKey: string }) => {
  const state = useAsync(() => fetchCounts(adminKey), 'stats')

  if (state.kind === 'loading') return <p className={cx('muted')}>불러오는 중이에요…</p>
  if (state.kind === 'error') return <p className={cx('error')}>{state.message}</p>
  const counts = state.value
  const days = [...new Set(counts.map((item) => item.day))]
  return (
    <>
      <h2 className={cx('sectionTitle')}>최근 14일</h2>
      <div className={cx('statsTotals')}>
        {KINDS.map((kind) => (
          <span key={kind} className={cx('statsTotal')}>
            <strong>
              {counts.filter((item) => item.kind === kind).reduce((sum, item) => sum + item.count, 0)}
            </strong>
            {EVENT_LABEL[kind]}
          </span>
        ))}
      </div>
      {days.length === 0 ? (
        <p className={cx('muted')}>아직 숫자가 없어요.</p>
      ) : (
        <table className={cx('statsTable')}>
          <thead>
            <tr>
              <th>날짜</th>
              {KINDS.map((kind) => (
                <th key={kind}>{EVENT_LABEL[kind]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day}>
                <td>{day.slice(5)}</td>
                {KINDS.map((kind) => (
                  <td key={kind}>{countOf(counts, day, kind)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
