import classNames from 'classnames/bind'
import { BRAND, BUSINESS } from '../site-config'
import styles from './Policy.module.scss'

const cx = classNames.bind(styles)

const UPDATED = '2026년 12월 7일'

type Section = { title: string; lines: string[] }

const PRIVACY: Section[] = [
  {
    title: '모으는 정보',
    lines: [
      '카카오로 로그인할 때: 카카오 회원번호, 별명, 프로필 사진 주소',
      '글을 올릴 때: 서비스 소개 내용, 만든 사람 이름(공개), 내 연락처(비공개)',
      '출시 대행을 신청할 때: 이름, 연락처, 하고 싶은 말, 진단한 주소',
      '로그인 상태를 유지하기 위한 쿠키 1개 (30일 뒤 사라져요)',
    ],
  },
  {
    title: '쓰는 곳',
    lines: [
      '회원 확인과 내가 올린 글 관리',
      '글에 문제가 있을 때 올린 사람에게 연락',
      '출시 대행 상담 연락',
      '광고나 다른 목적에는 쓰지 않아요.',
    ],
  },
  {
    title: '보관하는 기간',
    lines: [
      '회원 정보: 탈퇴하면 바로 지워요. 올린 글도 함께 내려가요.',
      '글에 적은 내 연락처: 글을 내린 뒤 30일 안에 지워요.',
      '대행 신청 정보: 상담이 끝난 뒤 30일 안에 지워요.',
    ],
  },
  {
    title: '맡기는 곳',
    lines: [
      'Amazon Web Services (서울): 회원 정보와 글 보관',
      'Vercel Inc. (미국): 화면 전송과 대행 신청 접수',
      '카카오: 로그인 확인',
      '이 밖의 다른 곳에 정보를 넘기지 않아요. 법에 따라 요청을 받은 경우는 예외예요.',
    ],
  },
  {
    title: '내 권리',
    lines: [
      '내 정보 화면에서 올린 글을 내리거나 언제든 탈퇴할 수 있어요.',
      `정보를 보여 달라거나 고치거나 지워 달라는 요청은 ${BUSINESS.email} 로 보내 주세요. 열흘 안에 처리해요.`,
      `개인정보 책임자: ${BUSINESS.owner} (${BUSINESS.email})`,
    ],
  },
]

const TERMS: Section[] = [
  {
    title: `${BRAND}이 하는 일`,
    lines: [
      `${BRAND}은 만든 사람이 자기 서비스를 소개하는 곳이에요. 무료로 올리고 무료로 구경해요.`,
      `${BRAND}은 거래의 당사자가 아니에요. 결제, 환불, 서비스 품질은 만든 사람과 이용하는 사람이 직접 정해요.`,
      '출시 진단은 첫 화면에서 누구나 볼 수 있는 것만 읽은 참고용 결과이며, 실제와 다를 수 있어요.',
    ],
  },
  {
    title: '올릴 수 없는 것',
    lines: [
      '불법이거나 남의 것을 베낀 서비스',
      '실제로 열리지 않는 주소, 사실과 다른 소개',
      '남을 속이거나 해치려는 내용',
      '이런 글은 미리 알리지 않고 내릴 수 있고, 반복되면 이용을 제한해요.',
    ],
  },
  {
    title: '글과 책임',
    lines: [
      '올린 글의 내용과 그 글로 생긴 거래의 책임은 올린 사람에게 있어요.',
      '새로 올린 글은 확인을 거친 뒤 보여요.',
      `${BRAND}은 올린 글을 서비스 안에서 소개하는 데에만 써요.`,
    ],
  },
  {
    title: '출시 대행',
    lines: [
      '대행은 신청 뒤 상담에서 할 일, 가격, 기간, 환불 기준을 글로 확인한 다음 시작해요.',
      '주소 비용, 결제사 수수료, 스토어 계정 비용은 따로 들어요.',
    ],
  },
]

const Block = ({ id, title, sections }: { id: string; title: string; sections: Section[] }) => (
  <section id={id} className={cx('block')}>
    <h1 className={cx('title')}>{title}</h1>
    <p className={cx('updated')}>{UPDATED}부터 적용</p>
    {sections.map((section) => (
      <div key={section.title}>
        <h2 className={cx('subTitle')}>{section.title}</h2>
        <ul className={cx('lines')}>
          {section.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    ))}
  </section>
)

export const PolicyPage = () => (
  <>
    <Block id="privacy" title="개인정보처리방침" sections={PRIVACY} />
    <Block id="terms" title="이용약관" sections={TERMS} />
  </>
)
