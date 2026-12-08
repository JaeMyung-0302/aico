import classNames from 'classnames/bind'
import { useState, type FormEvent } from 'react'
import { requestApply, track } from '../api'
import { KAKAO_CHANNEL_URL } from '../site-config'
import styles from './ApplyForm.module.scss'

const cx = classNames.bind(styles)

type Props = { url: string; product: string; memo: string }

type State = { kind: 'idle' | 'sending' | 'done' } | { kind: 'error'; message: string }

export const ApplyForm = ({ url, product, memo }: Props) => {
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [note, setNote] = useState('')
  const [website, setWebsite] = useState('')
  const [state, setState] = useState<State>({ kind: 'idle' })

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setState({ kind: 'sending' })
    try {
      const fullMemo = [memo, note].filter(Boolean).join(' / ')
      await requestApply({ name, contact, url, product, memo: fullMemo, website })
      setState({ kind: 'done' })
      track('apply')
    } catch (error) {
      const message = error instanceof Error ? error.message : '신청이 전달되지 않았어요.'
      setState({ kind: 'error', message })
    }
  }

  if (state.kind === 'done')
    return (
      <div className={cx('form')} role="status">
        <h2 className={cx('title')}>신청을 받았어요</h2>
        <p className={cx('lead')}>
          하루 안에 적어 주신 연락처로 연락드릴게요. 연락드리기 전에는 어떤 비용도 들지 않아요.
        </p>
      </div>
    )

  return (
    <form className={cx('form')} onSubmit={handleSubmit}>
      <h2 className={cx('title')}>{product} 신청</h2>
      <p className={cx('lead')}>
        먼저 연락드려 할 일과 기간을 확인해요. 결제는 그다음이고, 맡기 어려운 경우에는 받지 않아요.
      </p>
      <label className={cx('field')}>
        <span className={cx('label')}>이름</span>
        <input
          className={cx('input')}
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          maxLength={40}
          required
        />
      </label>
      <label className={cx('field')}>
        <span className={cx('label')}>연락처 (전화번호나 메일)</span>
        <input
          className={cx('input')}
          value={contact}
          onChange={(event) => setContact(event.target.value)}
          maxLength={80}
          required
        />
      </label>
      <label className={cx('field')}>
        <span className={cx('label')}>하고 싶은 말 (선택)</span>
        <textarea
          className={cx('input', 'textarea')}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={600}
          rows={3}
        />
      </label>
      <label className={cx('trap')} aria-hidden="true">
        홈페이지
        <input
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
          tabIndex={-1}
          autoComplete="off"
        />
      </label>
      <p className={cx('privacy')}>
        이름과 연락처는 상담 연락에만 쓰고, 상담이 끝나면 30일 안에 지웁니다.
      </p>
      {state.kind === 'error' && (
        <p className={cx('error')} role="alert">
          {state.message}
        </p>
      )}
      <button type="submit" className={cx('submit')} disabled={state.kind === 'sending'}>
        {state.kind === 'sending' ? '보내는 중…' : '신청하기'}
      </button>
      {KAKAO_CHANNEL_URL && (
        <a className={cx('kakao')} href={KAKAO_CHANNEL_URL} target="_blank" rel="noreferrer">
          카카오톡으로 먼저 물어보기
        </a>
      )}
    </form>
  )
}
