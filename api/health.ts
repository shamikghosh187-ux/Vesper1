import type { IncomingMessage, ServerResponse } from 'node:http'

type Request = IncomingMessage & { method?: string }
type Response = ServerResponse & {
  status(code: number): Response
  json(payload: unknown): void
}

export default function handler(req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  res.setHeader('X-Content-Type-Options', 'nosniff')

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    return res.status(405).json({ ok: false, error: 'Method not allowed.' })
  }

  return res.status(200).json({
    ok: true,
    service: 'vesper-web-voice',
    timestamp: Date.now()
  })
}
