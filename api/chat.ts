import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import type { IncomingMessage, ServerResponse } from 'node:http'

type Request = IncomingMessage & { body?: unknown }
type Response = ServerResponse & {
  status(code: number): Response
  json(payload: unknown): void
}

type ProviderKind = 'openai-compatible' | 'anthropic' | 'gemini'
interface ProviderInput {
  id: string
  name: string
  kind: ProviderKind
  baseUrl: string
  model: string
}
interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}
interface ChatBody {
  provider: ProviderInput
  apiKey: string
  systemPrompt?: string
  messages: ChatMessage[]
}

const REQUEST_TIMEOUT_MS = 50_000
const MAX_MESSAGES = 40
const MAX_MESSAGE_LENGTH = 30_000

function respond(res: Response, status: number, payload: unknown) {
  return res.status(status).json(payload)
}

function isPrivateIPv4(address: string): boolean {
  const parts = address.split('.').map(Number)
  if (parts.length !== 4 || parts.some(part => !Number.isInteger(part) || part < 0 || part > 255)) return true
  const [a, b, c] = parts
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || (b === 0 && c === 0) || (b === 0 && c === 2))) ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 198 && (b === 18 || b === 19 || b === 51 && c === 100)) ||
    (a === 203 && b === 0 && c === 113) ||
    (a === 255 && b === 255 && c === 255)
}

function isPrivateAddress(address: string): boolean {
  const version = isIP(address)
  if (version === 4) return isPrivateIPv4(address)
  if (version === 6) {
    const value = address.toLowerCase()
    return value === '::' || value === '::1' || value.startsWith('fc') ||
      value.startsWith('fd') || /^fe[89ab]/.test(value) ||
      value.startsWith('ff') || value.startsWith('2001:db8') ||
      value.startsWith('::ffff:')
  }
  return true
}

async function validateProviderUrl(baseUrl: string): Promise<URL> {
  if (baseUrl.length > 2000) throw new Error('The provider URL is too long.')
  let parsed: URL
  try {
    parsed = new URL(baseUrl)
  } catch {
    throw new Error('Enter a valid HTTPS API base URL in Settings.')
  }

  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('The web preview only allows HTTPS provider endpoints without URL credentials.')
  }

  const hostname = parsed.hostname.toLowerCase()
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') || hostname.endsWith('.internal') ||
      hostname.endsWith('.test') || hostname.endsWith('.invalid') ||
      hostname.endsWith('.example')) {
    throw new Error('That provider host is not allowed from the web preview.')
  }

  if (isIP(hostname)) {
    if (isPrivateAddress(hostname)) throw new Error('Private network provider addresses are not allowed.')
  } else {
    const addresses = await lookup(hostname, { all: true, verbatim: true })
    if (!addresses.length || addresses.some(item => isPrivateAddress(item.address))) {
      throw new Error('The provider hostname must resolve only to public IP addresses.')
    }
  }

  return parsed
}

function parseBody(value: unknown): ChatBody | null {
  if (!value || typeof value !== 'object') return null
  const body = value as Record<string, unknown>
  const provider = body.provider as Record<string, unknown> | undefined
  if (!provider || typeof provider !== 'object') return null
  if (typeof body.apiKey !== 'string' || body.apiKey.length < 4 || body.apiKey.length > 4096) return null
  if (!['openai-compatible', 'anthropic', 'gemini'].includes(String(provider.kind))) return null
  if (typeof provider.baseUrl !== 'string' || typeof provider.model !== 'string' ||
      typeof provider.id !== 'string' || typeof provider.name !== 'string') return null
  if (!Array.isArray(body.messages) || body.messages.length === 0) return null

  const messages = body.messages.slice(-MAX_MESSAGES).map((item: unknown) => {
    const message = item as Record<string, unknown>
    if (!message || (message.role !== 'user' && message.role !== 'assistant')) {
      throw new Error('A chat message has an invalid role.')
    }
    return {
      role: message.role,
      content: String(message.content ?? '').slice(0, MAX_MESSAGE_LENGTH)
    } as ChatMessage
  })

  if (!messages.some(message => message.role === 'user' && message.content.trim())) return null

  return {
    provider: {
      id: provider.id.slice(0, 100),
      name: provider.name.slice(0, 100),
      kind: provider.kind as ProviderKind,
      baseUrl: provider.baseUrl,
      model: provider.model.slice(0, 200)
    },
    apiKey: body.apiKey,
    systemPrompt: typeof body.systemPrompt === 'string' ? body.systemPrompt.slice(0, 12_000) : '',
    messages
  }
}

async function callProvider(body: ChatBody, base: URL): Promise<string> {
  const { provider, apiKey, messages, systemPrompt } = body
  let endpoint = ''
  let headers: Record<string, string> = { 'content-type': 'application/json' }
  let requestBody: Record<string, unknown>

  if (provider.kind === 'anthropic') {
    endpoint = base.toString().replace(/\/$/, '') + '/v1/messages'
    headers = { ...headers, 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }
    requestBody = {
      model: provider.model,
      max_tokens: 1800,
      system: systemPrompt || '',
      messages
    }
  } else if (provider.kind === 'gemini') {
    endpoint = base.toString().replace(/\/$/, '') + '/v1beta/models/' +
      encodeURIComponent(provider.model) + ':generateContent'
    headers = { ...headers, 'x-goog-api-key': apiKey }
    requestBody = {
      systemInstruction: { parts: [{ text: systemPrompt || '' }] },
      contents: messages.map(message => ({
        role: message.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: message.content }]
      })),
      generationConfig: { temperature: 0.7, maxOutputTokens: 1800 }
    }
  } else {
    endpoint = base.toString().replace(/\/$/, '') + '/chat/completions'
    headers = { ...headers, authorization: 'Bearer ' + apiKey }

    const chatMessages = [
      { role: 'system', content: systemPrompt || '' },
      ...messages
    ]

    if (base.hostname.toLowerCase() === 'api.groq.com') {
      requestBody = {
        model: provider.model,
        messages: chatMessages,
        temperature: 0.7,
        max_completion_tokens: 1800,
        reasoning_effort: provider.model.startsWith('openai/gpt-oss-') ? 'medium' : undefined,
        stream: false
      }
    } else {
      requestBody = {
        model: provider.model,
        messages: chatMessages,
        temperature: 0.7,
        max_tokens: 1800,
        stream: false
      }
    }
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(requestBody),
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  })
  const data = await response.json().catch(() => ({})) as Record<string, any>

  if (!response.ok) {
    const detail = String(data?.error?.message || data?.message || 'The provider request failed.')
      .replaceAll(apiKey, '[redacted]')
      .slice(0, 500)
    throw new Error(detail + ' (HTTP ' + response.status + ')')
  }

  const answer = provider.kind === 'anthropic'
    ? data.content?.filter((part: any) => part.type === 'text').map((part: any) => part.text).join('\n')
    : provider.kind === 'gemini'
      ? data.candidates?.[0]?.content?.parts?.map((part: any) => part.text || '').join('\n')
      : data.choices?.[0]?.message?.content

  if (typeof answer !== 'string' || !answer.trim()) {
    throw new Error('The provider returned an empty response. Check its model ID and settings.')
  }
  return answer.trim()
}


export default async function handler(req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  res.setHeader('X-Content-Type-Options', 'nosniff')

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return respond(res, 405, { error: 'Method not allowed.' })
  }

  let body: ChatBody | null
  try {
    body = parseBody(req.body)
  } catch (error) {
    return respond(res, 400, { error: error instanceof Error ? error.message : 'Invalid request.' })
  }
  if (!body) return respond(res, 400, { error: 'The chat request is incomplete or invalid.' })

  try {
    const base = await validateProviderUrl(body.provider.baseUrl)
    const answer = await callProvider(body, base)
    return respond(res, 200, {
      answer,
      providerId: body.provider.id,
      model: body.provider.model,
      createdAt: Date.now()
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The provider request failed.'
    const safeMessage = message.replaceAll(body.apiKey, '[redacted]').slice(0, 600)
    return respond(res, 502, { error: safeMessage })
  }
}
