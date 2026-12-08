import classNames from 'classnames/bind'
import { loginUrl } from '../auth-context'
import type { Me } from '../api'
import styles from './Account.module.scss'

const cx = classNames.bind(styles)

type Props = { title: string; lead: string; next: string }

/** 로그인이 필요한 화면에서 대신 보여 주는 안내. */
export const LoginPrompt = ({ title, lead, next }: Props) => (
  <section className={cx('prompt')}>
    <h1 className={cx('promptTitle')}>{title}</h1>
    <p className={cx('promptLead')}>{lead}</p>
    <a className={cx('kakao')} href={loginUrl(next)}>
      카카오로 3초 만에 시작하기
    </a>
    <p className={cx('promptNote')}>
      카카오에서 별명과 프로필 사진만 받아요. 전화번호나 친구 목록은 받지 않아요.
    </p>
  </section>
)

export const Avatar = ({ me, isSmall = false }: { me: Me; isSmall?: boolean }) =>
  me.imageUrl ? (
    <img
      className={cx('avatar', { avatarSmall: isSmall })}
      src={me.imageUrl}
      alt=""
      referrerPolicy="no-referrer"
    />
  ) : (
    <span className={cx('avatar', { avatarSmall: isSmall })} aria-hidden="true">
      {me.nickname.slice(0, 1)}
    </span>
  )
