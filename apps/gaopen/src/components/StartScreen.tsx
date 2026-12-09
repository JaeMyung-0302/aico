import classNames from 'classnames/bind'
import { useState, type FormEvent } from 'react'
import { STAGES, type Goal } from '../summary'
import { GoalPicker } from './GoalPicker'
import styles from './StartScreen.module.scss'

const cx = classNames.bind(styles)

type Props = {
  error?: string
  initialUrl?: string
  initialGoal?: Goal | null
  onUrlSubmit: (url: string, goal: Goal) => void
  onNoUrlClick: () => void
}

export const StartScreen = ({
  error,
  initialUrl = '',
  initialGoal = null,
  onUrlSubmit,
  onNoUrlClick,
}: Props) => {
  const [url, setUrl] = useState(initialUrl)
  const [goal, setGoal] = useState<Goal | null>(initialGoal)
  const [isGoalMissing, setIsGoalMissing] = useState(false)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (url.trim() === '') return
    if (goal === null) {
      setIsGoalMissing(true)
      return
    }
    onUrlSubmit(url.trim(), goal)
  }

  const handleGoalChange = (next: Goal) => {
    setGoal(next)
    setIsGoalMissing(false)
  }

  return (
    <section>
      <h1 className={cx('title')}>
        만든 서비스,
        <br />
        지금 팔 수 있나요?
      </h1>
      <p className={cx('lead')}>
        주소를 넣으면 누구나 쓰게 하기까지, 돈을 받기까지 무엇이 빠졌는지 알려 드려요. 무료이고,
        가입도 필요 없어요.
      </p>
      <form className={cx('form')} onSubmit={handleSubmit}>
        <p className={cx('label')}>이걸로 돈을 받을 건가요?</p>
        <GoalPicker value={goal} onChange={handleGoalChange} />
        {isGoalMissing && (
          <p className={cx('error')} role="alert">
            돈을 받을 건지 먼저 골라 주세요. 무료면 팔 때만 필요한 항목은 빼고 보여 드려요.
          </p>
        )}
        <label className={cx('label', 'urlLabel')} htmlFor="service-url">
          내 서비스 주소
        </label>
        <div className={cx('row')}>
          <input
            id="service-url"
            className={cx('input')}
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="myservice.com"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          <button type="submit" className={cx('submit')}>
            진단하기
          </button>
        </div>
        {error && (
          <p className={cx('error')} role="alert">
            {error}
          </p>
        )}
      </form>
      <button type="button" className={cx('noUrl')} onClick={onNoUrlClick}>
        아직 주소가 없어요 (내 컴퓨터나 제작 도구 안에서만 돼요) →
      </button>
      <ol className={cx('stages')}>
        {STAGES.map((stage) => (
          <li key={stage.id} className={cx('stage')}>
            <span className={cx('step')}>{stage.step}</span>
            <span>
              <strong className={cx('stageName')}>{stage.name}</strong>
              <span className={cx('stageQuestion')}>{stage.question}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
