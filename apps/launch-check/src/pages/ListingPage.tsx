import classNames from 'classnames/bind'
import { Link, useParams } from 'react-router-dom'
import { fetchListing, track } from '../api'
import { KIND_BUYER_HINT, KIND_BUYER_LABEL, type Listing } from '../market/listing'
import { useAsync } from '../useAsync'
import styles from './Market.module.scss'
import { Thumbnail } from './MarketPage'

const cx = classNames.bind(styles)

const hostOf = (url: string): string => (URL.canParse(url) ? new URL(url).hostname : url)

const Detail = ({ listing }: { listing: Listing }) => (
  <article>
    <Thumbnail listing={listing} />
    <span className={cx('kind')}>
      {KIND_BUYER_LABEL[listing.kind]} · {KIND_BUYER_HINT[listing.kind]}
    </span>
    <h1 className={cx('title')}>{listing.name}</h1>
    <p className={cx('lead')}>{listing.tagline}</p>
    <div className={cx('buyBox')}>
      <div>
        <span className={cx('priceLabel')}>가격</span>
        <strong className={cx('price')}>{listing.price}</strong>
        <span className={cx('seller')}>만든 사람 {listing.seller}</span>
      </div>
      <a
        className={cx('primary')}
        href={listing.buyLink}
        target="_blank"
        rel="noopener noreferrer nofollow ugc"
        onClick={() => track('buy_click')}
      >
        {listing.buyLink.startsWith('mailto:') ? '만든 사람에게 메일 보내기' : '보러 가기'}
      </a>
    </div>
    <p className={cx('notice')}>
      결제와 환불은 만든 사람과 직접 진행해요. 처음 거래하는 상대라면 큰돈을 먼저 보내지 마세요.
    </p>
    <h2 className={cx('subTitle')}>소개</h2>
    <p className={cx('description')}>{listing.description}</p>
    <a className={cx('visit')} href={listing.url} target="_blank" rel="noopener noreferrer nofollow ugc">
      {hostOf(listing.url)} 열어 보기 →
    </a>
  </article>
)

export const ListingPage = () => {
  const { id = '' } = useParams()
  const state = useAsync(() => fetchListing(id), id)

  return (
    <section>
      <Link to="/" className={cx('back')}>
        ← 구경하기
      </Link>
      {state.kind === 'loading' && <p className={cx('status')}>불러오는 중이에요…</p>}
      {state.kind === 'error' && (
        <p className={cx('status')} role="alert">
          {state.message}
        </p>
      )}
      {state.kind === 'ready' && <Detail listing={state.value} />}
    </section>
  )
}
