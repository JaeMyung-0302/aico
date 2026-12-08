/** 사이트 이름. 화면 위쪽과 안내 문구에 쓴다. */
export const BRAND = '가오픈'

/**
 * 우리 사이트 아래에 표시할 사업자 정보. 값이 비어 있으면 그 줄은 표시하지 않는다.
 * 결제를 붙이기 전에 반드시 실제 정보로 채운다.
 */
export const BUSINESS = {
  name: '에이코(AICO)',
  owner: '이재명',
  registrationNumber: '220-17-02629',
  mailOrderNumber: '',
  address: '',
  email: 'jaemyung123@naver.com',
}

/** 카카오톡 채널 상담 주소. 채널을 만든 뒤 Vercel 환경 변수 VITE_KAKAO_CHANNEL_URL 에 넣는다. */
export const KAKAO_CHANNEL_URL: string = import.meta.env.VITE_KAKAO_CHANNEL_URL ?? ''
