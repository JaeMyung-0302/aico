import classNames from 'classnames/bind'
import { BrowserRouter, Link, NavLink, Route, Routes, useSearchParams } from 'react-router-dom'
import styles from './App.module.scss'
import { useAuth } from './auth-context'
import { AuthProvider } from './AuthProvider'
import { Footer } from './components/Footer'
import { Avatar } from './components/LoginPrompt'
import { AdminPage } from './pages/AdminPage'
import { DiagnosePage } from './pages/DiagnosePage'
import { ListingPage } from './pages/ListingPage'
import { ManagePage } from './pages/ManagePage'
import { MarketPage } from './pages/MarketPage'
import { MePage } from './pages/MePage'
import { PolicyPage } from './pages/PolicyPage'
import { SellPage } from './pages/SellPage'
import { BRAND } from './site-config'

const cx = classNames.bind(styles)

const NAV: [path: string, label: string][] = [
  ['/', '구경하기'],
  ['/sell', '올리기'],
  ['/check', '출시 진단'],
]

const LOGIN_NOTICE: Record<string, string> = {
  cancelled: '로그인이 끝나지 않았어요. 다시 시도해 주세요.',
  failed: '카카오 로그인에 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.',
  blocked: '이용이 제한된 계정이에요. 문의가 필요하면 아래 연락처로 알려 주세요.',
  unavailable: '로그인을 준비하고 있어요. 조금 뒤에 다시 와 주세요.',
}

/** 카카오에서 돌아왔는데 로그인이 되지 않았을 때 이유를 알려 준다. */
const LoginNotice = () => {
  const [params] = useSearchParams()
  const message = LOGIN_NOTICE[params.get('login') ?? '']
  return message ? (
    <p className={cx('notice')} role="alert">
      {message}
    </p>
  ) : null
}

const NotFound = () => (
  <div className={cx('notFound')}>
    <strong>없는 페이지예요</strong>
    <p>주소가 바뀌었거나 내려간 글일 수 있어요.</p>
    <Link to="/" className={cx('notFoundLink')}>
      구경하러 가기
    </Link>
  </div>
)

const AccountLink = () => {
  const { me, isLoading } = useAuth()
  if (isLoading) return <span className={cx('account')} />
  return (
    <Link to="/me" className={cx('account', { accountIn: me !== null })}>
      {me ? <Avatar me={me} isSmall /> : '로그인'}
    </Link>
  )
}

export const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <div className={cx('page')}>
        <header className={cx('header')}>
          <Link to="/" className={cx('brand')}>
            <span className={cx('mark')} aria-hidden="true">
              가
            </span>
            {BRAND}
          </Link>
          <nav className={cx('nav')} aria-label="주요 메뉴">
            {NAV.map(([path, label]) => (
              <NavLink
                key={path}
                to={path}
                end={path === '/'}
                className={({ isActive }) => cx('navLink', { navActive: isActive })}
              >
                {label}
              </NavLink>
            ))}
            <AccountLink />
          </nav>
        </header>
        <main className={cx('main')}>
          <LoginNotice />
          <Routes>
            <Route path="/" element={<MarketPage />} />
            <Route path="/market" element={<MarketPage />} />
            <Route path="/market/:id" element={<ListingPage />} />
            <Route path="/check" element={<DiagnosePage />} />
            <Route path="/sell" element={<SellPage />} />
            <Route path="/me" element={<MePage />} />
            <Route path="/manage" element={<ManagePage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/policy" element={<PolicyPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </AuthProvider>
  </BrowserRouter>
)
