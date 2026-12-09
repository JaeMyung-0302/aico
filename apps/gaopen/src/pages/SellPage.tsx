import classNames from 'classnames/bind'
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { createListing } from '../api'
import { useAuth } from '../auth-context'
import { LoginPrompt } from '../components/LoginPrompt'
import { KIND_HINT, KIND_LABEL, type ListingInput, type ListingKind } from '../market/listing'
import styles from './Form.module.scss'

const cx = classNames.bind(styles)

type TextField = Exclude<keyof ListingInput, 'kind'>

type FieldSpec = {
  id: TextField
  label: string
  hint: string
  placeholder: string
  max: number
  isLong?: boolean
  isOptional?: boolean
}

const FIELDS: FieldSpec[] = [
  { id: 'name', label: '이름', hint: '서비스 이름', placeholder: '달리기 일지', max: 40 },
  {
    id: 'tagline',
    label: '한 줄 소개',
    hint: '무엇을 해 주는 서비스인지 한 문장으로',
    placeholder: '매일 달린 거리를 기록하고 그래프로 보여 줘요',
    max: 80,
  },
  {
    id: 'description',
    label: '자세한 설명',
    hint: '누가 쓰면 좋은지, 무엇이 포함되는지 (20자 이상)',
    placeholder: '',
    max: 1500,
    isLong: true,
  },
  {
    id: 'url',
    label: '서비스 주소',
    hint: '누구나 열 수 있는 주소여야 해요. 올릴 때 잘 열리는지 확인해요',
    placeholder: 'myservice.com',
    max: 300,
  },
  { id: 'price', label: '가격', hint: '적고 싶은 대로. 무료면 무료라고 적어 주세요', placeholder: '월 9,900원', max: 40 },
  {
    id: 'buyLink',
    label: '관심 있는 사람이 갈 곳',
    hint: '비워 두면 서비스 주소로 보내요. 결제 링크, 오픈채팅 주소(https), 메일 주소도 돼요',
    placeholder: 'https://open.kakao.com/o/…',
    max: 300,
    isOptional: true,
  },
  { id: 'seller', label: '만든 사람 이름', hint: '공개돼요. 별명도 괜찮아요', placeholder: '', max: 30 },
  {
    id: 'sellerContact',
    label: '내 연락처',
    hint: '공개되지 않아요. 글에 문제가 있을 때만 연락드려요',
    placeholder: '전화번호나 메일',
    max: 80,
  },
]

const EMPTY: ListingInput = {
  kind: 'use',
  name: '',
  tagline: '',
  description: '',
  url: '',
  price: '',
  buyLink: '',
  seller: '',
  sellerContact: '',
}

type State = { kind: 'idle' | 'sending' } | { kind: 'error'; message: string }

const Done = () => (
  <section className={cx('box')} role="status">
    <h1 className={cx('title')}>글을 받았어요</h1>
    <p className={cx('lead')}>
      확인한 뒤 하루 안에 장터에 올라가요. 진행 상황은 내 정보에서 볼 수 있고, 글도 거기서 내릴 수
      있어요.
    </p>
    <Link to="/me" className={cx('submit', 'asLink')}>
      내가 올린 것 보기
    </Link>
  </section>
)

export const SellPage = () => {
  const { me, isLoading } = useAuth()
  if (isLoading) return <p className={cx('lead')}>불러오는 중이에요…</p>
  if (!me)
    return (
      <LoginPrompt
        title="만든 것을 올리려면 로그인해 주세요"
        lead="무료예요. 올리면 소개 페이지가 생기고, 관심 있는 사람이 바로 찾아와요."
        next={`/sell${window.location.search}`}
      />
    )
  return <SellForm nickname={me.nickname} />
}

const SellForm = ({ nickname }: { nickname: string }) => {
  const [params] = useSearchParams()
  const [values, setValues] = useState<ListingInput>({
    ...EMPTY,
    url: params.get('u') ?? '',
    seller: nickname,
  })
  const [website, setWebsite] = useState('')
  const [state, setState] = useState<State>({ kind: 'idle' })
  const [isDone, setIsDone] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setState({ kind: 'sending' })
    try {
      await createListing({ ...values, website })
      setIsDone(true)
    } catch (error) {
      const message = error instanceof Error ? error.message : '글을 올리지 못했어요.'
      setState({ kind: 'error', message })
    }
  }

  if (isDone) return <Done />

  return (
    <form className={cx('box')} onSubmit={handleSubmit}>
      <h1 className={cx('title')}>내가 만든 것 올리기</h1>
      <p className={cx('lead')}>
        무료예요. 올리면 소개 페이지가 생기고, 관심 있는 사람이 내가 적은 곳으로 바로 찾아와요.
      </p>
      <fieldset className={cx('kinds')}>
        <legend className={cx('label')}>어떻게 선보일 건가요?</legend>
        {(['use', 'transfer'] satisfies ListingKind[]).map((kind) => (
          <button
            key={kind}
            type="button"
            className={cx('kindOption', { kindActive: values.kind === kind })}
            aria-pressed={values.kind === kind}
            onClick={() => setValues((previous) => ({ ...previous, kind }))}
          >
            <strong>{KIND_LABEL[kind]}</strong>
            <span>{KIND_HINT[kind]}</span>
          </button>
        ))}
      </fieldset>
      {FIELDS.map((field) => (
        <label key={field.id} className={cx('field')}>
          <span className={cx('label')}>
            {field.label}
            {field.isOptional && ' (선택)'}
          </span>
          <span className={cx('hint')}>{field.hint}</span>
          {field.isLong ? (
            <textarea
              className={cx('input', 'textarea')}
              value={values[field.id]}
              maxLength={field.max}
              rows={6}
              required
              onChange={(event) =>
                setValues((previous) => ({ ...previous, [field.id]: event.target.value }))
              }
            />
          ) : (
            <input
              className={cx('input')}
              value={values[field.id]}
              placeholder={field.placeholder}
              maxLength={field.max}
              required={!field.isOptional}
              onChange={(event) =>
                setValues((previous) => ({ ...previous, [field.id]: event.target.value }))
              }
            />
          )}
        </label>
      ))}
      <label className={cx('trap')} aria-hidden="true">
        홈페이지
        <input
          value={website}
          tabIndex={-1}
          autoComplete="off"
          onChange={(event) => setWebsite(event.target.value)}
        />
      </label>
      <p className={cx('hint')}>
        불법이거나 남의 것을 베낀 서비스, 실제로 열리지 않는 주소는 올릴 수 없어요. 내 연락처는 글
        관리에만 쓰고, 글을 내리면 30일 안에 지워요.
      </p>
      {state.kind === 'error' && (
        <p className={cx('error')} role="alert">
          {state.message}
        </p>
      )}
      <button type="submit" className={cx('submit')} disabled={state.kind === 'sending'}>
        {state.kind === 'sending' ? '서비스를 확인하는 중이에요…' : '올리기'}
      </button>
    </form>
  )
}
