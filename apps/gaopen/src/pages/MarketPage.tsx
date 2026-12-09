import classNames from 'classnames/bind'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchListings } from '../api'
import { KIND_BUYER_LABEL, type Listing, type ListingKind } from '../market/listing'
import { useAsync } from '../useAsync'
import styles from './Market.module.scss'

const cx = classNames.bind(styles)

type Filter = ListingKind | 'all'

const FILTERS: [id: Filter, label: string][] = [
  ['all', '전체'],
  ['use', KIND_BUYER_LABEL.use],
  ['transfer', KIND_BUYER_LABEL.transfer],
]

export const Thumbnail = ({ listing }: { listing: Listing }) =>
  listing.imageUrl ? (
    <img
      className={cx('thumb')}
      src={listing.imageUrl}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  ) : (
    <div className={cx('thumb', 'thumbEmpty')} aria-hidden="true">
      {listing.name.slice(0, 1)}
    </div>
  )

const Card = ({ listing }: { listing: Listing }) => (
  <Link to={`/market/${listing.id}`} className={cx('card')}>
    <Thumbnail listing={listing} />
    <div className={cx('cardBody')}>
      <span className={cx('kind')}>{KIND_BUYER_LABEL[listing.kind]}</span>
      <strong className={cx('cardName')}>{listing.name}</strong>
      <span className={cx('cardTagline')}>{listing.tagline}</span>
      <span className={cx('cardFoot')}>
        <strong className={cx('cardPrice')}>{listing.price}</strong>
        <span className={cx('ready')}>만든 사람 {listing.seller}</span>
      </span>
    </div>
  </Link>
)

export const MarketPage = () => {
  const state = useAsync(fetchListings, 'market')
  const [filter, setFilter] = useState<Filter>('all')

  return (
    <section>
      <div className={cx('hero')}>
        <h1 className={cx('heroTitle')}>
          지금 막 문을 연 서비스,
          <br />
          먼저 써 보세요
        </h1>
        <p className={cx('heroLead')}>
          혼자서 AI 와 함께 만든 작은 서비스들이 가오픈 중이에요. 마음에 들면 만든 사람에게 바로
          물어보세요.
        </p>
        <Link to="/sell" className={cx('heroButton')}>
          나도 가오픈하기
        </Link>
      </div>
      <div className={cx('filters')}>
        {FILTERS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={cx('filter', { filterActive: filter === id })}
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {state.kind === 'loading' && <p className={cx('status')}>불러오는 중이에요…</p>}
      {state.kind === 'error' && (
        <p className={cx('status')} role="alert">
          {state.message}
        </p>
      )}
      {state.kind === 'ready' && <Grid listings={state.value} filter={filter} />}
    </section>
  )
}

const Recruit = () => (
  <div className={cx('card', 'recruit')}>
    <strong className={cx('recruitTitle')}>내 서비스도 여기에</strong>
    <p className={cx('recruitLead')}>
      AI 와 함께 만든 것이면 무엇이든 돼요. 무료로 올리고, 관심 있는 사람을 바로 만나요.
    </p>
    <Link to="/sell" className={cx('primary')}>
      내 것 올리기
    </Link>
    <Link to="/check" className={cx('recruitCheck')}>
      올리기 전에 빠진 것부터 확인하기 →
    </Link>
  </div>
)

const Grid = ({ listings, filter }: { listings: Listing[]; filter: Filter }) => {
  const shown = listings.filter((listing) => filter === 'all' || listing.kind === filter)
  if (shown.length === 0)
    return (
      <div className={cx('empty')}>
        <strong>곧 첫 서비스가 문을 열어요</strong>
        <p>만든 것이 있다면 첫 번째로 가오픈해 보세요. 가장 위에 보여요.</p>
        <Link to="/sell" className={cx('primary')}>
          내 것 올리기
        </Link>
      </div>
    )
  return (
    <div className={cx('grid')}>
      {shown.map((listing) => (
        <Card key={listing.id} listing={listing} />
      ))}
      <Recruit />
    </div>
  )
}
