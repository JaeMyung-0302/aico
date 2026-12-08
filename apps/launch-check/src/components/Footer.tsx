import classNames from 'classnames/bind'
import { Link } from 'react-router-dom'
import { BRAND, BUSINESS } from '../site-config'
import styles from './Footer.module.scss'

const cx = classNames.bind(styles)

const LINES: [label: string, value: string][] = [
  ['상호', BUSINESS.name],
  ['대표', BUSINESS.owner],
  ['사업자등록번호', BUSINESS.registrationNumber],
  ['통신판매업 신고', BUSINESS.mailOrderNumber],
  ['주소', BUSINESS.address],
  ['메일', BUSINESS.email],
]

export const Footer = () => {
  const filled = LINES.filter(([, value]) => value !== '')
  return (
    <footer className={cx('footer')}>
      <p className={cx('note')}>
        {BRAND}의 글은 만든 사람이 직접 올린 것이에요. {BRAND}은 거래의 당사자가 아니며, 결제와
        환불은 만든 사람과 직접 진행해요.
      </p>
      <p className={cx('links')}>
        <Link to="/policy">개인정보처리방침 · 이용약관</Link>
      </p>
      {filled.length > 0 && (
        <p className={cx('business')}>
          {filled.map(([label, value]) => `${label} ${value}`).join(' · ')}
        </p>
      )}
    </footer>
  )
}
