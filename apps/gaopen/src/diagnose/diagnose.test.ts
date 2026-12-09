import { describe, expect, it } from 'vitest'
import { analyze, isBuilderHost } from './checks'
import { alternateHost, decodeEscapes, isLoginWall, scriptUrls } from './collect'
import { DiagnoseError, isPrivateAddress, parseTarget } from './guard'
import { findSecrets } from './secrets'
import {
  blocksAllRobots,
  hasBizNumber,
  hasContact,
  hasMailOrderNumber,
  hasRefundPolicy,
  hasSocialLogin,
  sitemapInRobots,
  visibleText,
} from './signals'
import type { Snapshot, Status } from './types'

const READY_HTML = `<html><head><title>달리기 일지</title>
<meta name="description" content="매일 달린 거리를 기록하세요">
<meta property="og:title" content="달리기 일지"><meta property="og:image" content="https://run.example.com/og.png">
<meta name="viewport" content="width=device-width"><link rel="icon" href="/favicon.ico">
<meta name="naver-site-verification" content="abc"></head><body>
<h1>달리기 일지</h1><p>매일 달린 거리를 기록하고 주간·월간 그래프로 돌아보는 달리기 기록 서비스예요. 친구와 기록을 나누고 목표를 함께 채워 보세요. 가입하면 첫 달은 무료로 써 볼 수 있어요. 휴대폰과 컴퓨터에서 모두 쓸 수 있고, 기록은 언제든 내려받을 수 있어요.</p>
월 9,900원 <script src="https://js.tosspayments.com/v2"></script>
<footer>상호 달리기 | 대표 홍길동 | 사업자등록번호 123-45-67891 | 통신판매업 신고 2026-서울강남-01234
| 02-123-4567 | <a href="/privacy">개인정보처리방침</a> <a href="/terms">이용약관</a> 환불 규정
<a href="https://kauth.kakao.com/oauth">카카오 로그인</a></footer></body></html>`

const snapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  requestedUrl: 'https://run.example.com/',
  finalUrl: 'https://run.example.com/',
  html: READY_HTML,
  text: READY_HTML,
  headers: {},
  probes: {
    notFoundStatus: 404,
    hasRobots: true,
    hasSitemap: true,
    altHostFinal: 'run.example.com',
    blocksRobots: false,
    shareImageOk: true,
    hasFavicon: true,
  },
  ...overrides,
})

const statusOf = (input: Snapshot, id: string): Status | undefined =>
  analyze(input).find((check) => check.id === id)?.status

const EMPTY_SHELL = '<html><head><title>Vite + React</title></head><body><div id="root"></div></body></html>'

describe('analyze', () => {
  it('준비가 끝난 사이트는 20개 항목이 전부 통과한다', () => {
    const results = analyze(snapshot())
    expect(results).toHaveLength(20)
    expect(results.filter((check) => check.status !== 'pass')).toEqual([])
  })

  it('제작 도구가 준 주소의 빈 껍데기는 핵심 항목이 전부 "없음"이다', () => {
    const bare = snapshot({
      finalUrl: 'https://my-app.lovable.app/',
      html: EMPTY_SHELL,
      text: EMPTY_SHELL,
      headers: {},
      probes: {
        notFoundStatus: 200,
        hasRobots: false,
        hasSitemap: false,
        altHostFinal: null,
        blocksRobots: false,
        shareImageOk: null,
        hasFavicon: false,
      },
    })
    const missing = ['own-domain', 'biz-number', 'mail-order', 'contact', 'privacy', 'terms', 'refund']
    const more = ['payment', 'price', 'title', 'share', 'mobile', 'search']
    for (const id of [...missing, ...more]) expect(statusOf(bare, id), id).toBe('missing')
    expect(statusOf(bare, 'www')).toBe('unknown')
    expect(statusOf(bare, 'not-found')).toBe('warn')
    expect(statusOf(bare, 'crawl')).toBe('warn')
    expect(statusOf(bare, 'login')).toBe('unknown')
  })

  it('따옴표 없이 적힌 태그도 읽는다', () => {
    const html = '<head><title>가게</title><meta name=viewport content="width=device-width"><link rel=icon href=data:,></head>'
    expect(statusOf(snapshot({ html, text: html }), 'mobile')).toBe('pass')
  })

  it.each([
    '<a href="https://docs.github.com/site-policy/github-terms/github-terms-of-service">Terms</a>',
    '<a href="/terms_of_use">Terms</a>',
    '<a href="/legal/tos">Terms of Service</a>',
  ])('영어로 된 약관 링크도 찾는다: %s', (link) => {
    const html = `<html><body>${link}</body></html>`
    expect(statusOf(snapshot({ html, text: html }), 'terms')).toBe('pass')
  })

  it('http 주소는 안전한 연결이 "없음"이다', () => {
    expect(statusOf(snapshot({ finalUrl: 'http://run.example.com/' }), 'secure')).toBe('missing')
  })

  it('화면 코드 안에만 있는 문구도 찾는다', () => {
    const text = `${EMPTY_SHELL}\nconst footer="사업자등록번호 123-45-67891 이용약관"`
    const spa = snapshot({ html: EMPTY_SHELL, text })
    expect(statusOf(spa, 'biz-number')).toBe('pass')
    expect(statusOf(spa, 'terms')).toBe('pass')
    expect(statusOf(spa, 'privacy')).toBe('missing')
  })

  it('www 주소가 다른 곳으로 가면 주의, 열리지 않아도 주의다', () => {
    const elsewhere = snapshot({ probes: { ...snapshot().probes, altHostFinal: 'parked.example.net' } })
    const closed = snapshot({ probes: { ...snapshot().probes, altHostFinal: null } })
    expect(statusOf(elsewhere, 'www')).toBe('warn')
    expect(statusOf(closed, 'www')).toBe('warn')
  })

  it('Supabase 는 밖에서 확인할 수 없으므로 감점하지 않고 점검만 권한다', () => {
    const text = `${READY_HTML} https://abcdefghijklmnopqrst.supabase.co`
    expect(statusOf(snapshot({ text }), 'database')).toBe('unknown')
  })

  const withHtml = (html: string, probes: Partial<Snapshot['probes']> = {}): Snapshot =>
    snapshot({ html, text: html, probes: { ...snapshot().probes, ...probes } })

  it('공유 미리보기: 제목은 페이지 제목으로 대신하고, 사진이 열리지 않으면 주의다', () => {
    const noOgTitle = READY_HTML.replace('<meta property="og:title" content="달리기 일지">', '')
    expect(statusOf(withHtml(noOgTitle), 'share')).toBe('pass')
    expect(statusOf(withHtml(READY_HTML, { shareImageOk: false }), 'share')).toBe('warn')
    const relative = READY_HTML.replace('https://run.example.com/og.png', '/og.png')
    expect(statusOf(withHtml(relative), 'share')).toBe('warn')
    const noImage = READY_HTML.replace(/<meta property="og:image"[^>]*>/, '')
    expect(statusOf(withHtml(noImage, { shareImageOk: null }), 'share')).toBe('warn')
  })

  it('검색을 막아 둔 설정이 있으면 검색 준비가 "없음"이다', () => {
    const noindex = READY_HTML.replace('<head>', '<head><meta name="robots" content="noindex, nofollow">')
    expect(statusOf(withHtml(noindex), 'search')).toBe('missing')
    expect(statusOf(withHtml(READY_HTML, { blocksRobots: true }), 'search')).toBe('missing')
    expect(statusOf(snapshot({ headers: { 'x-robots-tag': 'noindex' } }), 'search')).toBe('missing')
  })

  it('아이콘 태그가 없어도 /favicon.ico 가 있으면 통과한다', () => {
    const noIconTag = READY_HTML.replace('<link rel="icon" href="/favicon.ico">', '')
    expect(statusOf(withHtml(noIconTag, { hasFavicon: true }), 'mobile')).toBe('pass')
    expect(statusOf(withHtml(noIconTag, { hasFavicon: false }), 'mobile')).toBe('warn')
  })

  it('비밀 키가 보이면 "없음"이고, 키 값은 결과에 남기지 않는다', () => {
    const key = `sk-ant-${'a'.repeat(40)}`
    const result = analyze(snapshot({ text: `${READY_HTML} ${key}` })).find(
      (check) => check.id === 'secrets',
    )
    expect(result?.status).toBe('missing')
    expect(result?.detail).toContain('Anthropic')
    expect(result?.detail).not.toContain(key)
  })
})

describe('글자 판정', () => {
  it('사업자등록번호는 검증식을 통과하는 번호만 센다', () => {
    expect(hasBizNumber('사업자등록번호 613-81-65278')).toBe(true)
    expect(hasBizNumber('사업자등록번호 123-45-67890')).toBe(false)
    // 계좌번호 한가운데가 우연히 같은 모양이어도 세지 않는다.
    expect(hasBizNumber('국민은행 1613-81-652789')).toBe(false)
  })

  it('통신판매업은 이름표가 아니라 번호가 있어야 한다', () => {
    expect(hasMailOrderNumber('통신판매업신고 : 제 2021-서울강남-00551 호')).toBe(true)
    expect(hasMailOrderNumber('제2018-성남분당B-0062호')).toBe(true)
    expect(hasMailOrderNumber('["통신판매업 신고", mailOrderNumber]')).toBe(false)
  })

  it('그림 파일 이름·예시 값·식별자 조각은 연락처로 세지 않는다', () => {
    const noise = [
      'og-main@2x.png',
      'images/48828d01-1491-4545-8519-9c3d38cc3986/a.webp',
      'placeholder="010-0000-0000"',
      '010-1234-5678',
      'buyer@example.kr',
      'placeholder="https://open.kakao.com/o/…"',
      'abc123@o45.ingest.sentry.io',
    ]
    for (const text of noise) expect(hasContact(text), text).toBe(false)
    const real = ['문의 02-123-4567', '고객센터 1599-5319', '+82-10-4478-0303', 'help@run.co.kr', 'https://pf.kakao.com/_abcde', 'open.kakao.com/o/gAbCdEf']
    for (const text of real) expect(hasContact(text), text).toBe(true)
  })

  it('환불은 안내 문구만 세고 함수 이름은 세지 않는다', () => {
    for (const text of ['refundPayment:(e,t)=>', 'REFUND:"REFUND"', '결제와 환불은 판매자와 구매자 사이에서'])
      expect(hasRefundPolicy(text), text).toBe(false)
    for (const text of ['환불 규정', '취소 및 환불', '청약철회', '7일 이내 전액 환불', 'Refund Policy'])
      expect(hasRefundPolicy(text), text).toBe(true)
  })

  it('간편 로그인은 연결 주소나 버튼 문구로 알아본다', () => {
    for (const text of ['kauth.kakao.com/oauth', '카카오로 시작하기', '구글 계정으로 로그인', 'Continue with Google'])
      expect(hasSocialLogin(text), text).toBe(true)
    expect(hasSocialLogin('이메일과 비밀번호로 로그인')).toBe(false)
  })

  it('Supabase 라이브러리에 들어 있는 함수 이름만으로는 간편 로그인으로 보지 않는다', () => {
    // 케어스케줄러(이메일 로그인만 있음)의 화면 코드에 실제로 들어 있던 조각
    expect(hasSocialLogin('session:null},error:e};throw e}}async signInWithOAuth(e){var t,s,r,i;return')).toBe(false)
    for (const text of ['signInWithOAuth({provider:"kakao"', "signInWithOAuth({ provider: 'google', options: {} })"])
      expect(hasSocialLogin(text), text).toBe(true)
  })

  it('코드를 실행하지 않았을 때 보이는 글자만 남긴다', () => {
    expect(visibleText('<div id="root"></div><script>const a="긴 글"</script><style>p{}</style>')).toBe('')
    expect(visibleText('<h1>달리기&nbsp;일지</h1><p>기록</p>')).toBe('달리기 일지 기록')
  })

  it('robots.txt 에서 전체 차단과 사이트 지도 주소를 읽는다', () => {
    expect(blocksAllRobots('User-agent: *\nDisallow: /\n')).toBe(true)
    expect(blocksAllRobots('User-agent: *\nDisallow: /admin\n')).toBe(false)
    expect(blocksAllRobots('User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nAllow: /\n')).toBe(false)
    // 네이버처럼 전부 막되 첫 화면만 열어 둔 경우는 검색에 나온다.
    expect(blocksAllRobots('User-agent: *\nDisallow: /\nAllow : /$\n')).toBe(false)
    expect(sitemapInRobots('User-agent: *\nAllow: /\nSitemap: https://a.com/s.xml')).toBe('https://a.com/s.xml')
    expect(sitemapInRobots('User-agent: *\nAllow: /')).toBeNull()
  })
})

describe('findSecrets', () => {
  const jwt = (role: string): string =>
    ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify({ role, iss: 'supabase' })).toString('base64url'), 's'.repeat(20)].join('.')

  it('Supabase 관리자 키만 잡고 공개용 키는 잡지 않는다', () => {
    expect(findSecrets(jwt('service_role')).map((found) => found.name)).toEqual(['Supabase 관리자 키'])
    expect(findSecrets(jwt('anon'))).toEqual([])
  })

  it('같은 키는 한 번만 센다', () => {
    const key = `sk_live_${'b'.repeat(24)}`
    expect(findSecrets(`${key} ${key}`)).toHaveLength(1)
  })

  it('평범한 글에서는 아무것도 잡지 않는다', () => {
    expect(findSecrets(READY_HTML)).toEqual([])
  })
})

describe('guard', () => {
  it('내부망·자기 자신·클라우드 내부 주소를 막는다', () => {
    const blocked = ['127.0.0.1', '10.0.0.5', '172.16.0.1', '192.168.0.1', '169.254.169.254']
    const blockedV6 = ['100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1']
    for (const ip of [...blocked, ...blockedV6]) expect(isPrivateAddress(ip), ip).toBe(true)
    for (const ip of ['8.8.8.8', '172.32.0.1', '2606:4700::1111']) expect(isPrivateAddress(ip), ip).toBe(false)
  })

  it.each(['localhost:5173', 'http://localhost:3000/', '127.0.0.1:8080', 'http://192.168.0.10:5173', 'myapp.local'])(
    '내 컴퓨터에서만 열리는 주소는 따로 안내한다: %s',
    (input) => {
      expect(() => parseTarget(input)).toThrow(expect.objectContaining({ code: 'local' }))
    },
  )

  it('주소 앞머리가 없으면 https 를 붙인다', () => {
    expect(parseTarget(' myservice.com ').toString()).toBe('https://myservice.com/')
  })

  it.each([
    'http://127.0.0.1',
    'http://localhost.internal',
    'https://example.com:8080',
    'https://user:pw@example.com',
    'http://[::1]/',
    'ftp://example.com',
    'hello',
    '',
  ])('받지 않는 주소: %s', (input) => {
    expect(() => parseTarget(input)).toThrow(DiagnoseError)
  })
})

describe('collect helpers', () => {
  it('같은 주소의 화면 코드만 고른다', () => {
    const html = `<script type="module" src="/assets/index-abc.js"></script>
      <link rel="modulepreload" href="/assets/vendor.js"><script src="https://cdn.other.com/x.js"></script>`
    expect(scriptUrls(html, 'https://run.example.com/').map(String)).toEqual([
      'https://run.example.com/assets/index-abc.js',
      'https://run.example.com/assets/vendor.js',
    ])
  })

  it('뿌리가 같은 주소의 화면 코드와 따옴표 없는 속성도 읽는다', () => {
    const html = '<script src=/s.js></script><script src="https://static.example.com/a.js"></script>'
    expect(scriptUrls(html, 'https://example.com/').map(String)).toEqual([
      'https://example.com/s.js',
      'https://static.example.com/a.js',
    ])
  })

  it('\\uXXXX 로 적힌 한글을 되돌린다', () => {
    expect(decodeEscapes('\\uc774\\uc6a9\\uc57d\\uad00')).toBe('이용약관')
  })

  it('www 짝 주소는 대표 주소에만 만든다', () => {
    expect(alternateHost(new URL('https://example.com/'))?.hostname).toBe('www.example.com')
    expect(alternateHost(new URL('https://www.example.co.kr/'))?.hostname).toBe('example.co.kr')
    expect(alternateHost(new URL('https://example.co.kr/'))?.hostname).toBe('www.example.co.kr')
    expect(alternateHost(new URL('https://app.example.com/'))).toBeNull()
  })

  it('로그인 화면으로 보내는 미리보기 주소를 알아본다', () => {
    const vercel = new URL('https://my-app-git-main-me.vercel.app/')
    expect(isLoginWall(vercel, new URL('https://vercel.com/sso-api?url=https%3A%2F%2Fmy-app-git-main-me.vercel.app%2F&nonce=1'))).toBe(true)
    const lovable = new URL('https://preview--my-app.lovable.app/')
    expect(isLoginWall(lovable, new URL('https://lovable.dev/auth-bridge?project_id=p&return_url=https%3A%2F%2Fpreview--my-app.lovable.app%2F'))).toBe(true)
  })

  it('내 주소로 옮겨 가는 것은 로그인 화면으로 보지 않는다', () => {
    expect(isLoginWall(new URL('https://my-app.vercel.app/'), new URL('https://myapp.com/'))).toBe(false)
    expect(isLoginWall(new URL('https://example.com/'), new URL('https://www.example.com/?from=example.com'))).toBe(false)
    expect(isLoginWall(new URL('https://my-app.vercel.app/'), new URL('https://myapp.com/?q=%E0%A4%A'))).toBe(false)
  })

  it('제작 도구 주소를 알아본다', () => {
    expect(isBuilderHost('my-app.vercel.app')).toBe(true)
    expect(isBuilderHost('notvercel.app')).toBe(false)
  })
})
