import { linkHrefs, metaContent } from './html.js'
import { findSecrets } from "./secrets.js";
import {
  hasBizNumber,
  hasContact,
  hasMailOrderNumber,
  hasRefundPolicy,
  hasSocialLogin,
  visibleText,
} from "./signals.js";
import type { CheckResult, Snapshot, StageId, Status } from "./types.js";

type Outcome = [status: Status, detail: string];

type Check = {
  id: string;
  stage: StageId;
  title: string;
  run: (snapshot: Snapshot) => Outcome;
};

/** 제작 도구가 기본으로 주는 주소. 여기에 해당하면 자체 주소가 없는 것으로 본다. */
const BUILDER_HOSTS = [
  "vercel.app",
  "lovable.app",
  "lovableproject.com",
  "netlify.app",
  "replit.app",
  "repl.co",
  "pages.dev",
  "workers.dev",
  "web.app",
  "firebaseapp.com",
  "github.io",
  "onrender.com",
  "bolt.host",
  "base44.app",
  "railway.app",
  "fly.dev",
];

const DEFAULT_TITLES =
  /^(vite \+ react(?: \+ ts)?|vite app|react app|create next app|next\.js|v0 app|lovable.*|bolt.*|my app|untitled|document|home|)$/i;

const hostOf = (url: string): string => new URL(url).hostname.toLowerCase();

export const isBuilderHost = (host: string): boolean =>
  BUILDER_HOSTS.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`),
  );

const stripWww = (host: string): string => host.replace(/^www\./, "");

const titleOf = (html: string): string =>
  (/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? "").trim();

/** 문구가 있으면 통과, 없으면 '없음'. */
const byText =
  (pattern: RegExp, found: string, notFound: string) =>
  ({ text }: Snapshot): Outcome =>
    pattern.test(text) ? ["pass", found] : ["missing", notFound];

/** 판정 함수가 참이면 통과, 아니면 '없음'. */
const byTest =
  (test: (text: string) => boolean, found: string, notFound: string) =>
  ({ text }: Snapshot): Outcome =>
    test(text) ? ["pass", found] : ["missing", notFound];

const runOwnDomain = ({ finalUrl }: Snapshot): Outcome =>
  isBuilderHost(hostOf(finalUrl))
    ? [
        "missing",
        `지금 주소(${hostOf(finalUrl)})는 제작 도구가 빌려준 주소예요. 내 이름으로 된 주소가 있어야 처음 온 사람이 믿고 들어와요. 돈을 받으려면 결제 심사에도 필요해요.`,
      ]
    : ["pass", "내 이름으로 된 주소를 쓰고 있어요."];

const runSecure = ({ finalUrl }: Snapshot): Outcome =>
  finalUrl.startsWith("https://")
    ? ["pass", "주소창에 자물쇠가 표시돼요."]
    : [
        "missing",
        '주소창에 "주의 요함"이 떠요. 들어온 사람이 불안해서 나가고, 결제도 붙일 수 없어요.',
      ];

const runWwwUnified = ({ finalUrl, probes }: Snapshot): Outcome => {
  const host = hostOf(finalUrl);
  if (isBuilderHost(host))
    return ["unknown", "내 주소를 연결한 뒤에 확인할 수 있어요."];
  if (probes.altHostFinal === null)
    return [
      "warn",
      "www 를 붙이거나 뗀 주소로 들어가면 열리지 않아요. 그렇게 들어오는 손님은 빈 화면을 보게 돼요.",
    ];
  return stripWww(probes.altHostFinal) === stripWww(host)
    ? ["pass", "주소가 한 곳으로 잘 모여요."]
    : ["warn", "www 를 붙인 주소와 뗀 주소가 서로 다른 곳으로 가요."];
};

const runNotFound = ({ probes }: Snapshot): Outcome => {
  if (probes.notFoundStatus === null)
    return ["unknown", "이 항목은 자동으로 확인하지 못했어요."];
  return probes.notFoundStatus === 404
    ? ["pass", '잘못된 주소로 들어오면 "없는 페이지" 안내가 나와요.']
    : [
        "warn",
        "잘못된 주소로 들어와도 정상 페이지처럼 응답해요. 검색에 빈 페이지가 잔뜩 잡힐 수 있어요.",
      ];
};

const runSecrets = ({ text }: Snapshot): Outcome => {
  const found = findSecrets(text);
  if (found.length === 0)
    return ["pass", "누구나 볼 수 있는 곳에 비밀 키는 보이지 않아요."];
  const names = [...new Set(found.map((secret) => secret.name))].join(", ");
  return [
    "missing",
    `비밀 키가 누구나 볼 수 있는 곳에 들어 있어요 (${names}). 남이 내 돈으로 쓰거나 손님 정보를 볼 수 있으니, 지금 바로 키를 새로 발급받으세요.`,
  ];
};

const runDatabase = ({ text }: Snapshot): Outcome =>
  /[a-z0-9]{20}\.supabase\.co/.test(text)
    ? [
        "unknown",
        "Supabase 에 손님 정보를 저장하고 있어요. 남이 내 손님 정보를 읽을 수 없게 잠겨 있는지는 밖에서 확인할 수 없어서, 한 번 점검해 보세요.",
      ]
    : ["pass", "밖에서 보이는 저장소 연결은 없어요."];

const runTitle = ({ html }: Snapshot): Outcome => {
  const title = titleOf(html);
  if (DEFAULT_TITLES.test(title))
    return [
      "missing",
      "브라우저 탭과 검색 결과에 서비스 이름이 아니라 기본 문구가 나와요. 처음 보는 사람이 무엇인지 알 수 없어요.",
    ];
  return metaContent(html, "description")
    ? ["pass", `검색 결과에 "${title}"와 소개 문구가 나와요.`]
    : [
        "warn",
        `이름("${title}")은 있는데 한 줄 소개가 없어요. 검색 결과에 엉뚱한 문구가 나올 수 있어요.`,
      ];
};

const runSharePreview = ({ html, probes }: Snapshot): Outcome => {
  // 카카오톡은 og:title 이 없으면 페이지 제목을 대신 쓴다.
  const hasTitle =
    metaContent(html, "og:title") !== null || !DEFAULT_TITLES.test(titleOf(html));
  const image = metaContent(html, "og:image") ?? metaContent(html, "twitter:image");
  if (!image)
    return hasTitle
      ? ["warn", "카카오톡에 붙여 넣으면 제목은 나오지만 사진이 없어요. 사진이 있으면 훨씬 많이 눌러 봐요."]
      : ["missing", "카카오톡에 붙여 넣으면 주소만 덩그러니 나와요. 눌러 보는 사람이 크게 줄어요."];
  if (!/^https?:\/\//i.test(image))
    return ["warn", "미리보기 사진 주소가 https:// 로 시작하지 않아요. 카카오톡에서 사진이 안 나올 수 있어요."];
  if (probes.shareImageOk === false)
    return ["warn", "미리보기 사진을 정해 두었지만 그 사진이 열리지 않아요. 카카오톡에 깨진 그림으로 나와요."];
  return ["pass", "카카오톡에 붙여 넣으면 사진과 제목이 함께 나와요."];
};

const runMobile = ({ html, probes }: Snapshot): Outcome => {
  const hasViewport = metaContent(html, "viewport") !== null;
  const hasIcon = linkHrefs(html, 'icon').length > 0 || probes.hasFavicon
  if (hasViewport && hasIcon)
    return ["pass", "휴대폰 화면 설정과 아이콘이 있어요."];
  if (!hasViewport)
    return [
      "missing",
      "휴대폰에서 글자가 깨알처럼 작게 보일 수 있어요. 손님 대부분은 휴대폰으로 들어와요.",
    ];
  return ["warn", "브라우저 탭에 내 서비스 아이콘이 없어요."];
};

/** 검색 로봇이 코드를 실행하지 않고 읽었을 때 보이는 글자가 이보다 적으면 빈 화면으로 본다. */
const MIN_VISIBLE_CHARS = 150;

const runCrawlable = ({ html }: Snapshot): Outcome =>
  visibleText(html).length >= MIN_VISIBLE_CHARS
    ? ["pass", "검색 로봇이 첫 화면의 글을 바로 읽을 수 있어요."]
    : [
        "warn",
        "첫 화면의 글이 화면이 다 켜진 뒤에야 나타나요. 네이버 같은 검색 로봇은 빈 화면으로 읽을 수 있어서 검색에 잘 안 나와요.",
      ];

const runSearch = ({ html, headers, probes }: Snapshot): Outcome => {
  const isHidden =
    /noindex/i.test(metaContent(html, "robots") ?? "") ||
    /noindex/i.test(headers["x-robots-tag"] ?? "") ||
    probes.blocksRobots;
  if (isHidden)
    return [
      "missing",
      "검색에 나오지 않도록 막아 둔 설정이 켜져 있어요. 이대로면 네이버·구글에서 찾을 수 없어요.",
    ];
  const verified =
    metaContent(html, "naver-site-verification") !== null ||
    metaContent(html, "google-site-verification") !== null;
  const ready = probes.hasRobots && probes.hasSitemap;
  if (ready && verified)
    return ["pass", "네이버·구글 검색에 나올 준비가 되어 있어요."];
  if (ready)
    return [
      "pass",
      "검색 로봇이 찾아올 안내 파일이 있어요. 네이버 서치어드바이저와 구글 서치 콘솔에 등록까지 하면 더 빨리 나와요.",
    ];
  return [
    "missing",
    "네이버·구글이 내 사이트를 찾아갈 안내 파일이 없어요. 검색에 잘 나오지 않아요.",
  ];
};

export const CHECKS: Check[] = [
  {
    id: "own-domain",
    stage: "show",
    title: "내 이름으로 된 주소",
    run: runOwnDomain,
  },
  {
    id: "secure",
    stage: "show",
    title: "안전한 연결(자물쇠 표시)",
    run: runSecure,
  },
  {
    id: "www",
    stage: "show",
    title: "www 를 붙여도 떼도 열리기",
    run: runWwwUnified,
  },
  {
    id: "not-found",
    stage: "show",
    title: "없는 페이지 안내",
    run: runNotFound,
  },
  {
    id: "biz-number",
    stage: "trust",
    title: "사업자등록번호 표시",
    run: byTest(
      hasBizNumber,
      "사업자등록번호가 보여요.",
      "사업자등록번호를 찾지 못했어요. 카드 결제 심사에서 가장 먼저 보는 항목이에요.",
    ),
  },
  {
    id: "mail-order",
    stage: "trust",
    title: "통신판매업 신고번호 표시",
    run: byTest(
      hasMailOrderNumber,
      "통신판매업 신고번호가 보여요.",
      "통신판매업 신고번호를 찾지 못했어요. 인터넷으로 물건이나 서비스를 팔려면 필요해요.",
    ),
  },
  {
    id: "contact",
    stage: "trust",
    title: "연락처 표시",
    run: byTest(
      hasContact,
      "전화번호나 메일 주소, 카카오톡 채널이 보여요.",
      "문제가 생겼을 때 연락할 곳을 찾지 못했어요. 처음 온 사람이 믿고 쓰기 어렵고, 결제도 망설여요.",
    ),
  },
  {
    id: "privacy",
    stage: "trust",
    title: "개인정보처리방침",
    run: byText(
      /개인\s*정보\s*처리\s*방침|privacy[\s-]?policy|\/privacy/i,
      "개인정보처리방침이 있어요.",
      "개인정보처리방침을 찾지 못했어요. 이름·연락처를 하나라도 받으면 법으로 꼭 있어야 해요.",
    ),
  },
  {
    id: "terms",
    stage: "trust",
    title: "이용약관",
    run: byText(
      /이용\s*약관|terms[\s_-]of[\s_-](?:service|use)|\/terms/i,
      "이용약관이 있어요.",
      "이용약관을 찾지 못했어요. 손님과 분쟁이 생겼을 때 기준이 돼요.",
    ),
  },
  {
    id: "refund",
    stage: "trust",
    title: "환불·취소 규정",
    run: byTest(
      hasRefundPolicy,
      "환불·취소 안내가 있어요.",
      "환불·취소 안내를 찾지 못했어요. 결제 전에 손님이 가장 궁금해하는 내용이에요.",
    ),
  },
  {
    id: "secrets",
    stage: "trust",
    title: "비밀 키가 새지 않는지",
    run: runSecrets,
  },
  {
    id: "database",
    stage: "trust",
    title: "손님 정보 저장소 잠금",
    run: runDatabase,
  },
  {
    id: "payment",
    stage: "pay",
    title: "카드 결제 연결",
    run: byText(
      /tosspayments|portone|iamport|bootpay|payapp|payletter|js\.stripe\.com|paddle\.com|lemonsqueezy|polar\.sh|paypal\.com|payple|kakaopay|naverpay|nicepay|inicis|kcp\.co\.kr|danal/i,
      "결제 서비스가 연결된 흔적이 있어요. 실제 결제가 되는지는 심사 통과 여부에 달려 있어요.",
      "결제 서비스가 연결된 흔적을 찾지 못했어요. 지금은 손님이 카드로 돈을 낼 수 없어요.",
    ),
  },
  {
    id: "price",
    stage: "pay",
    title: "가격 표시",
    run: byText(
      /(?:\d{1,3}(?:,\d{3})+|\d+\s*만|(?<![\d,.])\d{3,7})\s*원|₩\s*\d/,
      "가격이 적혀 있어요.",
      "가격을 찾지 못했어요. 무엇을 얼마에 파는지 보여야 결제 심사를 받을 수 있어요.",
    ),
  },
  {
    id: "login",
    stage: "pay",
    title: "간편 로그인",
    run: ({ text }) =>
      hasSocialLogin(text)
        ? ["pass", "카카오·네이버·구글 로그인이 연결된 흔적이 있어요."]
        : [
            "unknown",
            "첫 화면에서는 간편 로그인을 확인하지 못했어요. 누가 결제했는지 알아야 하는 서비스라면 필요해요.",
          ],
  },
  {
    id: "title",
    stage: "promote",
    title: "검색 결과에 나오는 이름과 소개",
    run: runTitle,
  },
  {
    id: "share",
    stage: "promote",
    title: "카카오톡 공유 미리보기",
    run: runSharePreview,
  },
  {
    id: "mobile",
    stage: "promote",
    title: "휴대폰 화면과 아이콘",
    run: runMobile,
  },
  {
    id: "crawl",
    stage: "promote",
    title: "검색 로봇이 읽는 첫 화면",
    run: runCrawlable,
  },
  {
    id: "search",
    stage: "promote",
    title: "네이버·구글 검색 준비",
    run: runSearch,
  },
];

export const analyze = (snapshot: Snapshot): CheckResult[] =>
  CHECKS.map(({ id, stage, title, run }) => {
    const [status, detail] = run(snapshot);
    return { id, stage, title, status, detail };
  });
