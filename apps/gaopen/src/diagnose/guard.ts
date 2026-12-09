import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export type DiagnoseErrorCode =
  "invalid" | "local" | "private" | "denied" | "blocked" | "unreachable" | "not-page";

const MESSAGES: Record<DiagnoseErrorCode, string> = {
  invalid: "주소를 다시 확인해 주세요. 예: myservice.com",
  local:
    "내 컴퓨터에서만 열리는 주소예요. 배포해서 다른 사람도 들어올 수 있는 주소를 넣거나, 아래 '아직 주소가 없어요'로 확인해 보세요.",
  private:
    "로그인해야 열리는 미리보기 주소예요. 배포한 뒤 받은, 누구나 열 수 있는 공개 주소를 넣어 주세요.",
  denied:
    "이 주소가 바깥 접속을 막고 있어서 진단하지 못했어요. 로그인해야 열리는 주소라면 누구나 열 수 있는 공개 주소를 넣어 주세요.",
  blocked:
    "이 주소는 진단할 수 없어요. 누구나 들어올 수 있는 공개 주소를 넣어 주세요.",
  unreachable:
    "주소가 열리지 않아요. 주소가 맞는지, 지금 접속이 되는지 확인해 주세요.",
  "not-page":
    "이 주소는 화면이 아니라 파일로 응답해요. 서비스 첫 화면 주소를 넣어 주세요.",
};

export class DiagnoseError extends Error {
  readonly code: DiagnoseErrorCode;

  constructor(code: DiagnoseErrorCode) {
    super(MESSAGES[code]);
    this.code = code;
  }
}

const isPrivateV4 = (ip: string): boolean => {
  const [a = 0, b = 0] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || b === 0)) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
};

const isPrivateV6 = (ip: string): boolean => {
  const lower = ip.toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower)?.[1];
  if (mapped) return isPrivateV4(mapped);
  return (
    lower === "::" ||
    lower === "::1" ||
    lower.startsWith("::ffff:") ||
    lower.startsWith("64:ff9b:") ||
    /^f[cd]/.test(lower) ||
    /^fe[89ab]/.test(lower)
  );
};

/** 내부망·자기 자신·클라우드 내부 주소인지. 이런 주소는 서버가 대신 읽어 주면 안 된다. */
export const isPrivateAddress = (ip: string): boolean =>
  isIP(ip) === 4 ? isPrivateV4(ip) : isPrivateV6(ip);

/** 만드는 사람의 컴퓨터나 같은 와이파이 안에서만 열리는 주소. 바이브코딩 중에 가장 많이 넣는 주소다. */
const isLocalHost = (host: string): boolean => {
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local"))
    return true;
  if (isIP(host) !== 4) return false;
  const [a = 0, b = 0] = host.split(".").map(Number);
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
};

/** 손님이 넣은 글자를 주소로 바꾼다. http(s) 와 기본 포트, 이름으로 된 주소만 받는다. */
export const parseTarget = (input: string): URL => {
  const trimmed = input.trim();
  if (trimmed.length === 0 || trimmed.length > 300)
    throw new DiagnoseError("invalid");
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  if (!URL.canParse(withScheme)) throw new DiagnoseError("invalid");
  const url = new URL(withScheme);
  if (isLocalHost(url.hostname)) throw new DiagnoseError("local");
  if (!url.hostname.includes(".")) throw new DiagnoseError("invalid");
  assertShape(url);
  return url;
};

const assertShape = (url: URL): void => {
  const isHttp = url.protocol === "http:" || url.protocol === "https:";
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!isHttp || url.port !== "" || url.username !== "" || isIP(host) !== 0)
    throw new DiagnoseError("blocked");
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  )
    throw new DiagnoseError("blocked");
};

/** 주소가 가리키는 서버가 전부 공개 주소인지 확인한다. 이동(리다이렉트)할 때마다 다시 부른다. */
export const assertPublic = async (url: URL): Promise<void> => {
  assertShape(url);
  const addresses = await lookup(url.hostname, { all: true }).catch(() => {
    throw new DiagnoseError("unreachable");
  });
  if (addresses.length === 0) throw new DiagnoseError("unreachable");
  if (addresses.some(({ address }) => isPrivateAddress(address)))
    throw new DiagnoseError("blocked");
};
