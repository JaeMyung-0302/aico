import classNames from 'classnames/bind'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { CheckResult, Status } from '../diagnose/types'
import { PRODUCTS, recommend, type Product } from '../products'
import { checksFor, readiness, summarize, type Goal, type StageSummary } from '../summary'
import { ApplyForm } from './ApplyForm'
import { GoalPicker } from './GoalPicker'
import styles from './ResultScreen.module.scss'

const cx = classNames.bind(styles)

type Props = {
  url: string
  checks: CheckResult[]
  wantsApp: boolean
  memo: string
  goal: Goal
  onGoalChange: (goal: Goal) => void
  onRestartClick: () => void
}

const STATUS_LABEL: Record<Status, string> = {
  pass: '됐어요',
  warn: '손보면 좋아요',
  missing: '없어요',
  unknown: '확인 전',
}

const headlineOf = (todo: number, goal: Goal): string => {
  if (goal === 'free')
    return todo === 0 ? '누구나 쓸 준비가 됐어요' : `누구나 쓰기까지 ${todo}가지가 남았어요`
  return todo === 0 ? '손님을 받을 준비가 됐어요' : `돈을 받기까지 ${todo}가지가 남았어요`
}

const StageCard = ({ stage }: { stage: StageSummary }) => (
  <details className={cx('stage')} open={stage.status !== 'pass'}>
    <summary className={cx('stageHead')}>
      <span className={cx('step', stage.status)}>{stage.step}</span>
      <span className={cx('stageText')}>
        <strong className={cx('stageName')}>{stage.name}</strong>
        <span className={cx('stageQuestion')}>{stage.question}</span>
      </span>
      <span className={cx('badge', stage.status)}>
        {stage.todo > 0 ? `${stage.todo}가지 남음` : STATUS_LABEL[stage.status]}
      </span>
    </summary>
    <ul className={cx('checks')}>
      {stage.checks.map((check) => (
        <li key={check.id} className={cx('check')}>
          <span className={cx('dot', check.status)} aria-hidden="true" />
          <span>
            <span className={cx('checkTitle')}>
              {check.title}
              <span className={cx('checkStatus', check.status)}>{STATUS_LABEL[check.status]}</span>
            </span>
            <span className={cx('checkDetail')}>{check.detail}</span>
          </span>
        </li>
      ))}
    </ul>
  </details>
)

export const ResultScreen = ({
  url,
  checks,
  wantsApp,
  memo,
  goal,
  onGoalChange,
  onRestartClick,
}: Props) => {
  const shown = checksFor(checks, goal)
  const stages = summarize(shown, goal)
  const todo = stages.reduce((sum, stage) => sum + stage.todo, 0)
  const score = readiness(shown)
  const meterLabel = goal === 'free' ? '공개 준비도' : '판매 준비도'
  const recommended = recommend(stages, wantsApp, goal)
  // 직접 고르기 전에는 지금 상태에 맞는 상품을 따라간다. 무료/유료를 바꾸면 추천도 바뀐다.
  const [picked, setPicked] = useState<Product['id'] | null>(null)
  const selected = picked ?? recommended
  const formRef = useRef<HTMLDivElement>(null)

  const handleProductClick = (id: Product['id']) => {
    setPicked(id)
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section>
      <div className={cx('summary')}>
        <p className={cx('target')}>{url || '아직 주소가 없는 서비스'}</p>
        <h1 className={cx('headline')}>{headlineOf(todo, goal)}</h1>
        {url && (
          <div className={cx('meter')}>
            <div
              className={cx('meterBar')}
              role="progressbar"
              aria-label={meterLabel}
              aria-valuenow={score}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className={cx('meterFill')} style={{ width: `${score}%` }} />
            </div>
            <span className={cx('meterValue')}>
              {meterLabel} {score}%
            </span>
          </div>
        )}
        <div className={cx('goal')}>
          <GoalPicker value={goal} onChange={onGoalChange} />
        </div>
        <button type="button" className={cx('restart')} onClick={onRestartClick}>
          다른 주소 진단하기
        </button>
      </div>

      {stages.map((stage) => (
        <StageCard key={stage.id} stage={stage} />
      ))}
      <p className={cx('caveat')}>
        자동 진단은 첫 화면에서 누구나 볼 수 있는 것만 읽어요. 로그인 뒤나 다른 페이지에 있는 내용은
        ‘없어요’로 나올 수 있어요. 입력한 주소는 신청하기 전에는 따로 모아 두지 않아요.
      </p>

      {url && (
        <Link className={cx('sellBanner')} to={`/sell?u=${encodeURIComponent(url)}`}>
          <strong>이 서비스를 장터에 올려 보세요</strong>
          <span>
            {goal === 'free'
              ? '소개 페이지가 생기고, 써 보고 싶은 사람이 바로 찾아와요. 무료예요. →'
              : '소개 페이지가 생기고, 사고 싶은 사람이 바로 연락할 수 있어요. 무료예요. →'}
          </span>
        </Link>
      )}

      <h2 className={cx('sectionTitle')}>남은 일, 대신 끝내 드려요</h2>
      <p className={cx('sectionLead')}>
        가격은 고정이에요. 주소·결제사·스토어에 내는 비용만 따로 들고, 시작 전에 전부 알려 드려요.
      </p>
      <div className={cx('products')}>
        {PRODUCTS.map((product) => (
          <article
            key={product.id}
            className={cx('product', { active: product.id === selected })}
          >
            {product.id === recommended && <span className={cx('pick')}>지금 상태에 맞아요</span>}
            <h3 className={cx('productName')}>{product.name}</h3>
            <p className={cx('price')}>{product.price}</p>
            <p className={cx('days')}>{product.days}</p>
            <ul className={cx('includes')}>
              {product.includes.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <button
              type="button"
              className={cx('choose')}
              onClick={() => handleProductClick(product.id)}
            >
              이걸로 신청
            </button>
          </article>
        ))}
      </div>

      <div ref={formRef} className={cx('apply')}>
        <ApplyForm
          url={url}
          memo={memo}
          product={PRODUCTS.find((product) => product.id === selected)?.name ?? ''}
        />
      </div>
    </section>
  )
}
