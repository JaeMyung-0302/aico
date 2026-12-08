export type Status = "pass" | "warn" | "missing" | "unknown";

export type StageId = "show" | "trust" | "pay" | "promote";

export type CheckResult = {
  id: string;
  stage: StageId;
  status: Status;
  /** 손님에게 보이는 항목 이름. 개발 용어를 쓰지 않는다. */
  title: string;
  /** 지금 상태와, 왜 필요한지. */
  detail: string;
};

export type Probes = {
  /** 없는 주소로 들어갔을 때의 응답 코드. 확인하지 못하면 null. */
  notFoundStatus: number | null;
  hasRobots: boolean;
  hasSitemap: boolean;
  /** www 유무를 바꾼 주소가 도착한 호스트. 열리지 않으면 null. */
  altHostFinal: string | null;
  /** robots.txt 가 검색 로봇 전체를 막고 있는지. */
  blocksRobots: boolean;
  /** 공유 미리보기 사진이 실제로 열리는지. 사진이 없으면 null. */
  shareImageOk: boolean | null;
  /** 아이콘 태그가 없어도 /favicon.ico 가 있으면 true. */
  hasFavicon: boolean;
};

export type Snapshot = {
  requestedUrl: string;
  finalUrl: string;
  /** 첫 화면 HTML. */
  html: string;
  /** HTML 과 화면 코드(스크립트)를 합친 글자. 화면에 나올 문구와 연동 흔적을 찾는 데 쓴다. */
  text: string;
  /** 소문자 이름의 응답 헤더. */
  headers: Record<string, string>;
  probes: Probes;
};

export type Report = {
  url: string;
  checkedAt: string;
  checks: CheckResult[];
};
