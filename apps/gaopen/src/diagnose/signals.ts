/**
 * 화면 글자에서 "진짜로 있는지"를 가려내는 판정들.
 * 화면 코드에는 그림 파일 이름, 예시 값, 함수 이름이 섞여 있어서 모양만 보고 판정하면 틀린다.
 */

const BIZ_WEIGHTS = [1, 3, 7, 1, 3, 7, 1, 3, 5];

/** 국세청 검증식에 맞는 사업자등록번호인지. 계좌번호나 지어낸 번호는 여기서 걸러진다. */
export const isValidBizNumber = (value: string): boolean => {
  const digits = value.replace(/\D/g, "").split("").map(Number);
  if (digits.length !== 10) return false;
  const sum = BIZ_WEIGHTS.reduce(
    (total, weight, index) => total + weight * (digits[index] ?? 0),
    0,
  );
  const carry = Math.floor(((digits[8] ?? 0) * 5) / 10);
  return (10 - ((sum + carry) % 10)) % 10 === digits[9];
};

/** 앞뒤가 다른 숫자에 붙어 있지 않은 000-00-00000 모양 가운데 검증식을 통과하는 것. */
export const hasBizNumber = (text: string): boolean =>
  [...text.matchAll(/(?<![\d-])\d{3}-\d{2}-\d{5}(?![\d-])/g)].some((match) =>
    isValidBizNumber(match[0]),
  );

/** 통신판매업 신고번호(2026-서울강남-01234). 이름표만 있고 번호가 비어 있으면 없는 것으로 본다. */
export const hasMailOrderNumber = (text: string): boolean =>
  /(?<!\d)20\d{2}\s*-\s*[가-힣A-Za-z]{2,}\s*-\s*\d{3,}/.test(text);

const PHONE =
  /(?<![\w-])(?:(?:\+82[- ]?\d{1,2}|0\d{1,2})[- .]\d{3,4}[- .]\d{4}|1[5-9]\d{2}-\d{4})(?![\w-])/g;

/** 0000-0000, 1234-5678 처럼 칸 안내로 적어 둔 예시 번호. */
const isSamplePhone = (phone: string): boolean => {
  const tail = phone.replace(/\D/g, "").slice(-8);
  return (
    /^(\d)\1{7}$/.test(tail) || tail === "12345678" || tail.endsWith("0000000")
  );
};

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const NOT_MAIL_DOMAIN =
  /\.(?:png|jpe?g|gif|svg|webp|avif|ico|js|css|map|woff2?)$|example|sentry|yourdomain|domain\.com$|email\.com$|test\.com$|company\.com$|w3\.org$/i;

const isRealEmail = (email: string): boolean => {
  const domain = email.slice(email.indexOf("@") + 1);
  return !NOT_MAIL_DOMAIN.test(domain) && /\.[a-z]{2,}$/i.test(domain);
};

/** 손님이 실제로 연락할 수 있는 전화번호·메일·카카오톡 채널이 있는지. */
export const hasContact = (text: string): boolean =>
  [...text.matchAll(PHONE)].some((match) => !isSamplePhone(match[0])) ||
  [...text.matchAll(EMAIL)].some((match) => isRealEmail(match[0])) ||
  /pf\.kakao\.com\/_[A-Za-z0-9]{3,}|open\.kakao\.com\/o\/[A-Za-z0-9]{5,}/.test(text);

/** 환불을 안내하는 문구. 화면 코드의 refund 같은 함수 이름은 세지 않는다. */
export const hasRefundPolicy = (text: string): boolean =>
  /환불\s*(?:규정|정책|안내|기준|방법|신청|불가|가능|처리|절차|받)|(?:취소|교환|반품)\s*(?:및|·|\/|,)\s*환불|환불\s*(?:및|·|\/|,)\s*(?:취소|교환)|청약\s*철회|전액\s*환불|refund policy/i.test(
    text,
  );

export const hasSocialLogin = (text: string): boolean =>
  /kauth\.kakao|Kakao\.Auth|nid\.naver\.com|accounts\.google\.com|appleid\.apple\.com|signInWithOAuth\(\{\s*provider\s*:\s*["'`](?:kakao|google|apple|github|naver)|signInWithPopup|GoogleAuthProvider|gsi\/client|next-auth|(?:카카오|네이버|구글|Google|Kakao|Naver)(?:톡)?\s*(?:계정)?(?:으로|로)?\s*(?:로그인|시작하기|계속하기)|(?:Sign in|Continue|Log in) with (?:Google|Kakao|Apple)/i.test(
    text,
  );

/** 화면 코드를 실행하지 않았을 때 보이는 글자. 검색 로봇이 읽는 내용에 가깝다. noscript 안의 글도 로봇은 읽는다. */
export const visibleText = (html: string): string =>
  html
    .replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

/** robots.txt 가 모든 검색 로봇에게 사이트 전체를 막고 있는지. */
export const blocksAllRobots = (robots: string): boolean => {
  const groups = robots.split(/\n(?=\s*user-agent\s*:)/i);
  // "전부 막되 첫 화면은 허용"(네이버의 Allow: /$)처럼 허용 줄이 함께 있으면 전체 차단이 아니다.
  return groups.some(
    (group) =>
      /user-agent\s*:\s*\*\s*$/im.test(group) &&
      /^\s*disallow\s*:\s*\/\s*$/im.test(group) &&
      !/^\s*allow\s*:\s*\/\S*\s*$/im.test(group),
  );
};

/** robots.txt 에 적힌 사이트 지도 주소. */
export const sitemapInRobots = (robots: string): string | null =>
  /^\s*sitemap\s*:\s*(\S+)/im.exec(robots)?.[1] ?? null;
