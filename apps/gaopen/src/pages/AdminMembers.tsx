import classNames from 'classnames/bind'
import { useState } from 'react'
import { fetchMembers, setMemberBlocked, type Member } from '../api'
import styles from '../components/Account.module.scss'
import { Avatar } from '../components/LoginPrompt'
import { useAsync } from '../useAsync'

const cx = classNames.bind(styles)

/** 가입한 회원을 보고, 문제가 있는 회원을 막거나 푼다. */
export const AdminMembers = ({ adminKey }: { adminKey: string }) => {
  const [version, setVersion] = useState(0)
  const [message, setMessage] = useState('')
  const state = useAsync(() => fetchMembers(adminKey), `members-${version}`)

  const handleBlockClick = async (member: Member) => {
    try {
      await setMemberBlocked(adminKey, member.id, member.status === 'active')
      setMessage('')
      setVersion((previous) => previous + 1)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '처리하지 못했어요.')
    }
  }

  if (state.kind === 'loading') return <p className={cx('muted')}>불러오는 중이에요…</p>
  if (state.kind === 'error') return <p className={cx('error')}>{state.message}</p>
  return (
    <>
      <h2 className={cx('sectionTitle')}>회원 {state.value.length}명</h2>
      {message && (
        <p className={cx('error')} role="alert">
          {message}
        </p>
      )}
      <ul className={cx('list')}>
        {state.value.map((member) => (
          <li key={member.id} className={cx('item')}>
            <span className={cx('member')}>
              <Avatar me={member} isSmall />
              <span>
                {member.status === 'blocked' && <span className={cx('badge', 'blocked')}>막음</span>}
                <strong>{member.nickname}</strong>
                <span className={cx('muted')}>
                  {' '}
                  · 가입 {member.createdAt.slice(0, 10)} · 최근 {member.lastLoginAt.slice(0, 10)} · 글{' '}
                  {member.listingCount}개
                </span>
              </span>
            </span>
            <button
              type="button"
              className={cx('small', { smallDanger: member.status === 'active' })}
              onClick={() => handleBlockClick(member)}
            >
              {member.status === 'active' ? '막기' : '풀기'}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
