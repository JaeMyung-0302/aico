import classNames from 'classnames/bind'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { removeListing } from '../api'
import styles from './Form.module.scss'

const cx = classNames.bind(styles)

type State = { kind: 'idle' | 'sending' | 'done' } | { kind: 'error'; message: string }

export const ManagePage = () => {
  // 열쇠는 주소의 # 뒤에 둔다. 이 부분은 서버로 보내지지 않아 접속 기록에 남지 않는다.
  const params = new URLSearchParams(useLocation().hash.slice(1))
  const id = params.get('id') ?? ''
  const token = params.get('token') ?? ''
  const [state, setState] = useState<State>({ kind: 'idle' })

  const handleRemoveClick = async () => {
    setState({ kind: 'sending' })
    try {
      await removeListing(id, token)
      setState({ kind: 'done' })
    } catch (error) {
      const message = error instanceof Error ? error.message : '글을 내리지 못했어요.'
      setState({ kind: 'error', message })
    }
  }

  if (id === '' || token === '')
    return (
      <section className={cx('box')}>
        <h1 className={cx('title')}>관리 주소가 올바르지 않아요</h1>
        <p className={cx('lead')}>글을 올릴 때 받은 주소를 그대로 열어 주세요.</p>
      </section>
    )

  if (state.kind === 'done')
    return (
      <section className={cx('box')} role="status">
        <h1 className={cx('title')}>글을 내렸어요</h1>
        <p className={cx('lead')}>장터에 더 이상 보이지 않아요. 다시 올리려면 새로 등록해 주세요.</p>
        <Link to="/sell" className={cx('submit', 'asLink')}>
          다시 올리기
        </Link>
      </section>
    )

  return (
    <section className={cx('box')}>
      <h1 className={cx('title')}>내 글 관리</h1>
      <p className={cx('lead')}>
        글을 내리면 장터에서 바로 사라져요. 되돌릴 수 없고, 다시 올리려면 새로 등록해야 해요.
      </p>
      {state.kind === 'error' && (
        <p className={cx('error')} role="alert">
          {state.message}
        </p>
      )}
      <button
        type="button"
        className={cx('submit', 'danger')}
        disabled={state.kind === 'sending'}
        onClick={handleRemoveClick}
      >
        {state.kind === 'sending' ? '내리는 중이에요…' : '글 내리기'}
      </button>
    </section>
  )
}
