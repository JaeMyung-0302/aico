import { failure, json, textField } from '../../src/market/http.js'
import { isSameOrigin } from '../../src/market/session.js'
import { isEventKind } from '../../src/market/events.js'
import { recordEvent } from '../../src/market/stats.js'

/** 화면에서 "진단했다", "신청했다" 같은 일을 알려 오면 숫자만 하나 올린다. */
export const POST = async (request: Request): Promise<Response> => {
  if (!isSameOrigin(request)) return json({ message: '허용되지 않은 요청이에요.' }, 403)
  try {
    const kind = textField(await request.json().catch(() => null), 'kind')
    if (!isEventKind(kind)) return json({ message: '모르는 이름이에요.' }, 400)
    await recordEvent(kind)
    return json({ ok: true })
  } catch (error) {
    return failure('events post', error)
  }
}
