import { assertPublic, DiagnoseError } from "./guard.js";
import { attr, linkHrefs, metaContent, tags } from './html.js'
import { blocksAllRobots, sitemapInRobots } from './signals.js'
import type { Probes, Snapshot } from "./types.js";

const USER_AGENT = "gaopen/0.1 (+site readiness check)";
const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 4;
const MAX_PAGE_BYTES = 1_500_000;
const MAX_SCRIPT_BYTES = 3_000_000;
const MAX_SCRIPTS = 10;

type Fetched = {
  finalUrl: string;
  status: number;
  headers: Record<string, string>;
  body: string;
};

const readLimited = async (
  response: Response,
  maxBytes: number,
): Promise<string> => {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  await reader.cancel().catch(() => undefined);
  return Buffer.concat(chunks).subarray(0, maxBytes).toString("utf8");
};

/** 주소의 뿌리 이름. static.example.com 과 example.com 을 같은 곳으로 본다. */
const rootOf = (host: string): string => {
  const labels = host.split('.')
  const hasCountrySuffix = /^(?:co|or|ne|go|ac|pe|com)$/.test(labels.at(-2) ?? '')
  return labels.slice(hasCountrySuffix ? -3 : -2).join('.')
}

/**
 * 다른 사이트로 보내면서 원래 주소를 돌아올 곳으로 달아 두면 로그인 화면이다.
 * Vercel·Lovable 미리보기 주소가 이렇게 제작 도구의 로그인 화면으로 보낸다. 내 주소로 옮겨 가는 것과 구분된다.
 */
export const isLoginWall = (from: URL, to: URL): boolean =>
  rootOf(to.hostname) !== rootOf(from.hostname) &&
  [...to.searchParams.values()].some((value) => value.includes(from.hostname))

/** 이동할 때마다 공개 주소인지 다시 확인하면서 읽는다. */
const safeFetch = async (start: URL, maxBytes: number): Promise<Fetched> => {
  let current = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    await assertPublic(current);
    const response = await fetch(current, {
      redirect: "manual",
      headers: { "user-agent": USER_AGENT, accept: "text/html,*/*" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch(() => {
      throw new DiagnoseError("unreachable");
    });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      await response.body?.cancel().catch(() => undefined);
      const next = new URL(location, current);
      if (isLoginWall(current, next)) throw new DiagnoseError("private");
      current = next;
      continue;
    }
    return {
      finalUrl: current.toString(),
      status: response.status,
      headers: Object.fromEntries(response.headers),
      body: await readLimited(response, maxBytes),
    };
  }
  throw new DiagnoseError("unreachable");
};

const tryFetch = (url: URL, maxBytes: number): Promise<Fetched | null> =>
  safeFetch(url, maxBytes).catch(() => null);

/** 화면 코드 안의 한글은 \uXXXX 로 적혀 있을 수 있어서 글자로 되돌린다. */
export const decodeEscapes = (source: string): string =>
  source.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16)),
  );

/** 첫 화면이 불러오는 화면 코드 파일 목록. 남의 주소에 있는 것은 뺀다. */
export const scriptUrls = (html: string, pageUrl: string): URL[] => {
  const page = new URL(pageUrl)
  const sources = [
    ...tags(html, 'script').map((tag) => attr(tag, 'src') ?? ''),
    ...linkHrefs(html, 'modulepreload'),
  ].filter((source) => source !== '' && URL.canParse(source, page))
  return [...new Set(sources)]
    .map((source) => new URL(source, page))
    .filter((url) => rootOf(url.hostname) === rootOf(page.hostname))
    .slice(0, MAX_SCRIPTS)
}

/** www 를 붙이거나 뗀 주소. app.example.com 같은 하위 주소는 해당이 없어 null. */
export const alternateHost = (page: URL): URL | null => {
  const host = page.hostname
  if (host.startsWith('www.')) return new URL(`${page.protocol}//${host.slice(4)}/`)
  return rootOf(host) === host ? new URL(`${page.protocol}//www.${host}/`) : null
}

/** 공유 미리보기에 쓰이는 사진 주소. 주소가 온전하지 않으면 null. */
export const shareImageUrl = (html: string, pageUrl: string): URL | null => {
  const source = metaContent(html, 'og:image') ?? metaContent(html, 'twitter:image')
  return source && URL.canParse(source, pageUrl) ? new URL(source, pageUrl) : null
}

const isImage = (fetched: Fetched | null): boolean =>
  fetched?.status === 200 && (fetched.headers['content-type'] ?? '').startsWith('image/')

const probe = async (page: URL, html: string): Promise<Probes> => {
  const missingPath = new URL(`/gaopen-check-${Date.now().toString(36)}`, page)
  const alt = alternateHost(page)
  const image = shareImageUrl(html, page.toString())
  const [notFound, robots, sitemap, altPage, shareImage, favicon] = await Promise.all([
    tryFetch(missingPath, 10_000),
    tryFetch(new URL('/robots.txt', page), 50_000),
    tryFetch(new URL('/sitemap.xml', page), 50_000),
    alt ? tryFetch(alt, 1_000) : null,
    image ? tryFetch(image, 1_000) : null,
    tryFetch(new URL('/favicon.ico', page), 1_000),
  ])
  const robotsText = robots?.status === 200 && /user-agent/i.test(robots.body) ? robots.body : ''
  return {
    notFoundStatus: notFound?.status ?? null,
    hasRobots: robotsText !== '',
    // 사이트 지도는 /sitemap.xml 에 두거나 robots.txt 에 주소를 적어 둔다.
    hasSitemap:
      (sitemap?.status === 200 && /<(?:urlset|sitemapindex)/i.test(sitemap.body)) ||
      sitemapInRobots(robotsText) !== null,
    altHostFinal:
      alt === null
        ? page.hostname
        : altPage && altPage.status < 400
          ? new URL(altPage.finalUrl).hostname
          : null,
    blocksRobots: blocksAllRobots(robotsText),
    shareImageOk: image ? isImage(shareImage) : null,
    hasFavicon: isImage(favicon),
  }
}

/** 주소 하나를 읽어 진단에 필요한 재료를 모은다. */
export const collect = async (target: URL): Promise<Snapshot> => {
  const page = await safeFetch(target, MAX_PAGE_BYTES);
  if (page.status === 401 || page.status === 403) throw new DiagnoseError("private");
  if (page.status >= 400) throw new DiagnoseError("unreachable");
  if (!(page.headers["content-type"] ?? "").includes("html"))
    throw new DiagnoseError("not-page");
  const finalUrl = new URL(page.finalUrl);
  const [scripts, probes] = await Promise.all([
    Promise.all(
      scriptUrls(page.body, page.finalUrl).map((url) =>
        tryFetch(url, MAX_SCRIPT_BYTES),
      ),
    ),
    probe(finalUrl, page.body),
  ]);
  const scriptText = scripts.map((script) => script?.body ?? "").join("\n");
  return {
    requestedUrl: target.toString(),
    finalUrl: page.finalUrl,
    html: page.body,
    text: decodeEscapes(`${page.body}\n${scriptText}`),
    headers: page.headers,
    probes,
  };
};
