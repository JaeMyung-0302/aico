import classNames from 'classnames/bind'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { fetchOwnListings, leave, logout, removeOwnListing, type OwnListing } from '../api'
import { useAuth } from '../auth-context'
import styles from '../components/Account.module.scss'
import { Avatar, LoginPrompt } from '../components/LoginPrompt'
import { useAsync } from '../useAsync'

const cx = classNames.bind(styles)

const STATUS_LABEL: Record<string, string> = {
  pending: '확인 중',
  published: '장터에 있어요',
  rejected: '올리지 못했어요',
}

const OwnList = () => {
  const [version, setVersion] = useState(0)
  const [message, setMessage] = useState('')
  const [confirmId, setConfirmId] = useState('')
  const state = useAsync(fetchOwnListings, `own-${version}`)

  const handleRemoveClick = async (listing: OwnListing) => {
    try {
      await removeOwnListing(listing.id)
      setMessage('')
      setVersion((previous) => previous + 1)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '글을 내리지 못했어요.')
    }
  }

  if (state.kind === 'loading') return <p className={cx('muted')}>불러오는 중이에요…</p>
  if (state.kind === 'error') return <p className={cx('error')}>{state.message}</p>
  if (state.value.length === 0)
    return (
      <div className={cx('empty')}>
        <p>아직 올린 것이 없어요.</p>
        <Link to="/sell" className={cx('small')}>
          내 것 올리기
        </Link>
      </div>
    )
  return (
    <>
      <ul className={cx('list')}>
        {state.value.map((listing) => (
          <li key={listing.id} className={cx('item')}>
            <span>
              <span className={cx('badge', listing.status)}>
                {STATUS_LABEL[listing.status] ?? listing.status}
              </span>
              {listing.status === 'published' ? (
                <Link to={`/market/${listing.id}`} className={cx('itemName')}>
                  {listing.name}
                </Link>
              ) : (
                <span className={cx('itemName')}>{listing.name}</span>
              )}
              <span className={cx('muted')}>{listing.price}</span>
            </span>
            {confirmId === listing.id ? (
              <span className={cx('confirm')}>
                <button
                  type="button"
                  className={cx('small', 'smallDanger')}
                  onClick={() => handleRemoveClick(listing)}
                >
                  정말 내리기
                </button>
                <button type="button" className={cx('small')} onClick={() => setConfirmId('')}>
                  취소
                </button>
              </span>
            ) : (
              <button type="button" className={cx('small')} onClick={() => setConfirmId(listing.id)}>
                내리기
              </button>
            )}
          </li>
        ))}
      </ul>
      {message && (
        <p className={cx('error')} role="alert">
          {message}
        </p>
      )}
    </>
  )
}

export const MePage = () => {
  const { me, isLoading, reload } = useAuth()
  const navigate = useNavigate()
  const [isLeaving, setIsLeaving] = useState(false)
  const [message, setMessage] = useState('')

  // 로그아웃과 탈퇴 모두 끝나면 첫 화면으로 돌아간다.
  const handleExit = async (exit: () => Promise<void>) => {
    try {
      await exit()
      await reload()
      navigate('/')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '처리하지 못했어요.')
    }
  }

  if (isLoading) return <p className={cx('muted')}>불러오는 중이에요…</p>
  if (!me)
    return (
      <LoginPrompt
        title="내 정보를 보려면 로그인해 주세요"
        lead="올린 글을 한곳에서 보고 내릴 수 있어요."
        next="/me"
      />
    )

  return (
    <section>
      <div className={cx('profile')}>
        <Avatar me={me} />
        <span>
          <strong className={cx('nickname')}>{me.nickname}</strong>
          <span className={cx('muted')}>카카오로 로그인했어요</span>
        </span>
      </div>
      <div className={cx('sectionHead')}>
        <h2 className={cx('sectionTitle')}>내가 올린 것</h2>
        <Link to="/sell" className={cx('small')}>
          새로 올리기
        </Link>
      </div>
      <OwnList />
      <div className={cx('foot')}>
        <button type="button" className={cx('small')} onClick={() => handleExit(logout)}>
          로그아웃
        </button>
        {isLeaving ? (
          <>
            <span className={cx('muted')}>올린 글이 모두 내려가고 내 정보가 지워져요.</span>
            <button
              type="button"
              className={cx('small', 'smallDanger')}
              onClick={() => handleExit(leave)}
            >
              정말 탈퇴하기
            </button>
            <button type="button" className={cx('small')} onClick={() => setIsLeaving(false)}>
              취소
            </button>
          </>
        ) : (
          <button type="button" className={cx('small')} onClick={() => setIsLeaving(true)}>
            탈퇴하기
          </button>
        )}
      </div>
      {message && (
        <p className={cx('error')} role="alert">
          {message}
        </p>
      )}
    </section>
  )
}
