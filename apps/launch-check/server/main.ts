import { readFileSync } from 'node:fs'
import { createServer, type IncomingMessage } from 'node:http'
import { runScript } from '../src/market/store.js'
import * as admin from './handlers/admin.js'
import * as auth from './handlers/auth.js'
import * as events from './handlers/events.js'
import * as listings from './handlers/listings.js'

type Handler = (request: Request) => Promise<Response>

const ROUTES: Record<string, Record<string, Handler | undefined>> = {
  '/api/listings': listings,
  '/api/admin': admin,
  '/api/auth': auth,
  '/api/events': events,
}

const MAX_BODY_BYTES = 20_000
const PORT = Number(process.env.PORT ?? 4011)

const readBody = async (req: IncomingMessage): Promise<string> => {
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req) {
    total += (chunk as Buffer).byteLength
    if (total > MAX_BODY_BYTES) throw new Error('body too large')
    chunks.push(chunk as Buffer)
  }
  return Buffer.concat(chunks).toString('utf8')
}

const toRequest = async (req: IncomingMessage): Promise<Request> => {
  const method = req.method ?? 'GET'
  const headers = new Headers()
  for (const [name, value] of Object.entries(req.headers))
    if (typeof value === 'string') headers.set(name, value)
  const hasBody = method !== 'GET' && method !== 'HEAD'
  return new Request(`http://localhost${req.url ?? '/'}`, {
    method,
    headers,
    body: hasBody ? await readBody(req) : undefined,
  })
}

const server = createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0] ?? '/'
  if (path === '/health') {
    res.writeHead(200).end('ok')
    return
  }
  const handler = ROUTES[path]?.[req.method ?? 'GET']
  if (!handler) {
    res.writeHead(404).end()
    return
  }
  try {
    const response = await handler(await toRequest(req))
    const headers: Record<string, string | string[]> = Object.fromEntries(response.headers)
    // 쿠키는 여러 개일 수 있어 하나로 합쳐지지 않게 따로 넣는다.
    const cookies = response.headers.getSetCookie()
    if (cookies.length > 0) headers['set-cookie'] = cookies
    res.writeHead(response.status, headers)
    res.end(await response.text())
  } catch (error) {
    console.error('request failed', error)
    res.writeHead(400).end()
  }
})

const start = async (): Promise<void> => {
  // 새 표와 새 칸을 서버가 켜질 때 맞춘다. schema.sql 은 여러 번 실행해도 같은 결과가 된다.
  const schemaPath = process.env.SCHEMA_PATH
  if (schemaPath) await runScript(readFileSync(schemaPath, 'utf8'))
  server.listen(PORT, () => console.info(`launch-check api listening on ${PORT}`))
}

start().catch((error: unknown) => {
  console.error('start failed', error)
  process.exit(1)
})
