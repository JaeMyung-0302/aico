import { analyze } from '../src/diagnose/checks.js'
import { collect } from '../src/diagnose/collect.js'
import { DiagnoseError, parseTarget } from '../src/diagnose/guard.js'
import type { Report } from '../src/diagnose/types.js'

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })

const readUrl = (body: unknown): string | null =>
  typeof body === 'object' && body !== null && 'url' in body && typeof body.url === 'string'
    ? body.url
    : null

export const POST = async (request: Request): Promise<Response> => {
  try {
    const input = readUrl(await request.json().catch(() => null))
    if (input === null) throw new DiagnoseError('invalid')
    const snapshot = await collect(parseTarget(input))
    const report: Report = {
      url: snapshot.finalUrl,
      checkedAt: new Date().toISOString(),
      checks: analyze(snapshot),
    }
    return json(report)
  } catch (error) {
    if (error instanceof DiagnoseError) return json({ message: error.message }, 400)
    console.error('diagnose failed', error)
    return json({ message: '진단 중에 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.' }, 500)
  }
}
