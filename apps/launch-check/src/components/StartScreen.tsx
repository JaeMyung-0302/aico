import classNames from 'classnames/bind'
import { useState, type FormEvent } from 'react'
import { STAGES } from '../summary'
import styles from './StartScreen.module.scss'

const cx = classNames.bind(styles)

type Props = {
  error?: string
  onUrlSubmit: (url: string) => void
  onNoUrlClick: () => void
}

export const StartScreen = ({ error, onUrlSubmit, onNoUrlClick }: Props) => {
  const [url, setUrl] = useState('')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (url.trim() !== '') onUrlSubmit(url.trim())
  }

  return (
    <section>
      <h1 className={cx('title')}>
        만든 서비스,
        <br />
        지금 팔 수 있나요?
      </h1>
      <p className={cx('lead')}>
        주소를 넣으면 손님에게 돈을 받기까지 무엇이 빠졌는지 알려 드려요. 무료이고, 가입도 필요
        없어요.
      </p>
      <form className={cx('form')} onSubmit={handleSubmit}>
        <label className={cx('label')} htmlFor="service-url">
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
