import classNames from 'classnames/bind'
import { useState, type FormEvent } from 'react'
import { fetchPending, reviewListing, type PendingListing } from '../api'
import { KIND_LABEL } from '../market/listing'
import { AdminMembers } from './AdminMembers'
import { AdminStats } from './AdminStats'
import styles from './Form.module.scss'

const cx = classNames.bind(styles)

export const AdminPage = () => {
  const [adminKey, setAdminKey] = useState('')
  const [pending, setPending] = useState<PendingListing[] | null>(null)
  const [message, setMessage] = useState('')

  const load = async () => {
    try {
      setPending(await fetchPending(adminKey))
      setMessage('')
    } catch (error) {
      setPending(null)
      setMessage(error instanceof Error ? error.message : '불러오지 못했어요.')
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void load()
  }

  const handleReviewClick = async (id: string, action: 'approve' | 'reject') => {
    try {
      await reviewListing(adminKey, id, action)
      setPending((previous) => previous?.filter((listing) => listing.id !== id) ?? null)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '처리하지 못했어요.')
    }
  }

  return (
    <section>
      <form className={cx('box')} onSubmit={handleSubmit}>
        <h1 className={cx('title')}>관리</h1>
        <label className={cx('field')}>
          <span className={cx('label')}>관리 열쇠</span>
          <input
            className={cx('input')}
            type="password"
            value={adminKey}
            autoComplete="off"
            required
            onChange={(event) => setAdminKey(event.target.value)}
          />
        </label>
        {message && (
          <p className={cx('error')} role="alert">
            {message}
          </p>
        )}
        <button type="submit" className={cx('submit')}>
          기다리는 글과 회원 보기
        </button>
      </form>
      {pending?.length === 0 && <p className={cx('lead')}>기다리는 글이 없어요.</p>}
      {pending?.map((listing) => (
        <article key={listing.id} className={cx('box', 'pending')}>
          <span className={cx('hint')}>
            {KIND_LABEL[listing.kind]} · 준비도 {listing.readiness}% · {listing.createdAt.slice(0, 10)}
          </span>
          <h2 className={cx('pendingName')}>{listing.name}</h2>
          <p className={cx('lead')}>{listing.tagline}</p>
          <p className={cx('description')}>{listing.description}</p>
          <dl className={cx('facts')}>
            <dt>주소</dt>
            <dd>{listing.url}</dd>
            <dt>가격</dt>
            <dd>{listing.price}</dd>
            <dt>구매자가 갈 곳</dt>
            <dd>{listing.buyLink}</dd>
            <dt>판매자</dt>
            <dd>
              {listing.seller} ({listing.sellerContact})
            </dd>
          </dl>
          <div className={cx('actions')}>
            <button
              type="button"
              className={cx('submit')}
              onClick={() => handleReviewClick(listing.id, 'approve')}
            >
              승인
            </button>
            <button
              type="button"
              className={cx('submit', 'danger')}
              onClick={() => handleReviewClick(listing.id, 'reject')}
            >
              거절
            </button>
          </div>
        </article>
      ))}
      {pending !== null && <AdminStats adminKey={adminKey} />}
      {pending !== null && <AdminMembers adminKey={adminKey} />}
    </section>
  )
}
