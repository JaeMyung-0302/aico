import type { IncomingMessage } from 'node:http'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

const SERVER_HANDLERS = ['listings', 'admin', 'auth', 'events']

type Handler = (request: Request) => Promise<Response>

const readBody = async (req: IncomingMessage): Promise<string> => {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks).toString('utf8')
}

// 배포에서는 Vercel 이 api/*.ts 를 함수로 실행한다. 개발 중에는 같은 파일을 Vite 가 직접 불러 실행한다.
const localApi = (): Plugin => ({
  name: 'local-api',
  configureServer: (server) => {
    server.middlewares.use(async (req, res, next) => {
      const match = /^\/api\/([a-z-]+)(?:\?.*)?$/.exec(req.url ?? '')
      if (!match) return next()
      try {
        // 장터 글은 AWS 서버에서 도는 함수라 server/handlers 에 있다. 개발 중에는 둘 다 여기서 실행한다.
        const file = SERVER_HANDLERS.includes(match[1] ?? '')
          ? `/server/handlers/${match[1]}.ts`
          : `/api/${match[1]}.ts`
        const mod = await server.ssrLoadModule(file)
        const handler = mod[req.method ?? 'GET'] as Handler | undefined
        if (!handler) {
          res.statusCode = 405
          return res.end()
        }
        const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
        const response = await handler(
          new Request(`http://localhost${req.url}`, {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: hasBody ? await readBody(req) : undefined,
          }),
        )
        res.statusCode = response.status
        response.headers.forEach((value, key) => {
          if (key !== 'set-cookie') res.setHeader(key, value)
        })
        const cookies = response.headers.getSetCookie()
        if (cookies.length > 0) res.setHeader('set-cookie', cookies)
        res.end(await response.text())
      } catch (error) {
        next(error)
      }
    })
  },
})

export default defineConfig(({ mode }) => {
  // 개발 중에는 .env.local 의 값을 서버 함수가 읽을 수 있게 넘겨준다. 배포에서는 Vercel 이 넣는다.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''))
  return { plugins: [react(), localApi()] }
})
