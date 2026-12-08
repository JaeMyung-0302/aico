export type SecretFinding = {
  /** 어떤 키인지 사람이 읽는 이름. */
  name: string;
  /** 앞 몇 글자만 남긴 값. 전체 값은 어디에도 남기지 않는다. */
  masked: string;
};

const PATTERNS: { name: string; pattern: RegExp }[] = [
  { name: "Anthropic 키", pattern: /sk-ant-[A-Za-z0-9_-]{20,}/g },
  { name: "OpenAI 키", pattern: /sk-(?:proj-)?[A-Za-z0-9_-]{40,}/g },
  { name: "Stripe 비밀 키", pattern: /sk_live_[A-Za-z0-9]{20,}/g },
  { name: "토스페이먼츠 비밀 키", pattern: /live_sk_[A-Za-z0-9]{20,}/g },
  { name: "AWS 접근 키", pattern: /AKIA[0-9A-Z]{16}/g },
];

const JWT =
  /eyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g;

const mask = (value: string): string => `${value.slice(0, 10)}…`;

const isServiceRoleJwt = (payload: string): boolean => {
  try {
    const decoded: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    return (
      typeof decoded === "object" &&
      decoded !== null &&
      "role" in decoded &&
      decoded.role === "service_role"
    );
  } catch {
    return false;
  }
};

const findServiceRoleKeys = (text: string): SecretFinding[] =>
  [...text.matchAll(JWT)]
    .filter((match) => isServiceRoleJwt(match[1] ?? ""))
    .map((match) => ({ name: "Supabase 관리자 키", masked: mask(match[0]) }));

/** 누구나 내려받는 화면 코드 안에 들어 있으면 안 되는 비밀 키를 찾는다. */
export const findSecrets = (text: string): SecretFinding[] => {
  const byPattern = PATTERNS.flatMap(({ name, pattern }) =>
    [...text.matchAll(pattern)].map((match) => ({
      name,
      masked: mask(match[0]),
    })),
  );
  const all = [...byPattern, ...findServiceRoleKeys(text)];
  return all.filter(
    (finding, index) =>
      all.findIndex((other) => other.masked === finding.masked) === index,
  );
};
