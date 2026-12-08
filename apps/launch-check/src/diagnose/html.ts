/** 태그 하나에서 속성 값을 읽는다. 따옴표가 없는 값(name=viewport)도 읽는다. */
export const attr = (tag: string, name: string): string | null => {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag)
  return match ? (match[1] ?? match[2] ?? match[3] ?? '') : null
}

/** 이름이 같은 태그를 전부 찾는다. */
export const tags = (html: string, name: string): string[] =>
  html.match(new RegExp(`<${name}\\b[^>]*>`, 'gi')) ?? []

/** <meta name="…"> 또는 <meta property="…"> 의 content. */
export const metaContent = (html: string, key: string): string | null => {
  const found = tags(html, 'meta').find(
    (tag) => (attr(tag, 'name') ?? attr(tag, 'property'))?.toLowerCase() === key,
  )
  return found ? attr(found, 'content') : null
}

/** <link rel="…"> 중 rel 에 주어진 낱말이 들어 있는 것의 href 목록. */
export const linkHrefs = (html: string, rel: string): string[] =>
  tags(html, 'link')
    .filter((tag) => (attr(tag, 'rel') ?? '').toLowerCase().split(/\s+/).includes(rel))
    .map((tag) => attr(tag, 'href') ?? '')
    .filter((href) => href !== '')
