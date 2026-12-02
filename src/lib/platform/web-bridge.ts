import type {
  Conversation,
  ProviderConfig,
  VesperBridge,
  VesperSettings
} from '../../types/vesper'
import { providerCatalog, mergeProviderSettings } from '../providers/catalog'

const SETTINGS_KEY = 'vesper.web.settings.v1'
const CONVERSATIONS_KEY = 'vesper.web.conversations.v1'
const API_KEY_PREFIX = 'vesper.web.provider-key.'

const defaultSettings: VesperSettings = {
  providers: providerCatalog.map(provider => ({ ...provider })),
  activeProviderId: 'openai',
  systemPrompt: 'You are Vesper, a clear, capable, friendly AI assistant. Be concise by default and explain complex topics carefully.',
  speech: { enabled: true, rate: 1, pitch: 1, language: 'en-US' }
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const value = window.localStorage.getItem(key)
    return value ? JSON.parse(value) as T : fallback
  } catch {
    return fallback
  }
}

function writeLocal(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    throw new Error('Browser storage is unavailable or full. Check your browser storage settings.')
  }
}

function readSessionKey(providerId: string): string {
  try {
    return window.sessionStorage.getItem(API_KEY_PREFIX + providerId) || ''
  } catch {
    return ''
  }
}

function writeSessionKey(providerId: string, apiKey: string): void {
  try {
    if (apiKey) window.sessionStorage.setItem(API_KEY_PREFIX + providerId, apiKey)
    else window.sessionStorage.removeItem(API_KEY_PREFIX + providerId)
  } catch {
    throw new Error('This browser tab cannot store session credentials. Check browser privacy settings.')
  }
}

interface StoredSettings {
  providers?: ProviderConfig[]
  activeProviderId?: string | null
  systemPrompt?: string
  speech?: VesperSettings['speech']
}

function readSettings(): VesperSettings {
  const stored = readLocal<StoredSettings>(SETTINGS_KEY, {})
  const providers = mergeProviderSettings(stored.providers || []).map(provider => ({
    ...provider,
    apiKey: '',
    hasKey: Boolean(readSessionKey(provider.id))
  }))

  return {
    ...defaultSettings,
    activeProviderId: stored.activeProviderId ?? defaultSettings.activeProviderId,
    systemPrompt: stored.systemPrompt || defaultSettings.systemPrompt,
    speech: { ...defaultSettings.speech, ...stored.speech },
    providers
  }
}

function readConversations(): Conversation[] {
  const stored = readLocal<Conversation[]>(CONVERSATIONS_KEY, [])
  return Array.isArray(stored) ? stored : []
}

const browserBridge: VesperBridge = {
  async getSettings() {
    return readSettings()
  },

  async saveSettings(settings) {
    const savedProviders = settings.providers.map(provider => {
      const newKey = provider.apiKey.trim()
      const existingKey = readSessionKey(provider.id)
      if (newKey) writeSessionKey(provider.id, newKey)
      else if (!provider.hasKey) writeSessionKey(provider.id, '')

      return {
        ...provider,
        apiKey: '',
        hasKey: Boolean(newKey || existingKey)
      }
    })

    writeLocal(SETTINGS_KEY, {
      providers: savedProviders,
      activeProviderId: settings.activeProviderId,
      systemPrompt: settings.systemPrompt,
      speech: settings.speech
    })
    return { success: true }
  },

  async listProviders() {
    return readSettings().providers.map(({ apiKey: _apiKey, ...provider }) => ({
      ...provider,
      hasKey: Boolean(provider.hasKey)
    }))
  },

  async sendMessage(payload) {
    const settings = readSettings()
    const provider = settings.providers.find(item => item.id === payload.providerId)
    if (!provider || !provider.enabled) {
      throw new Error('The selected provider is disabled or missing.')
    }

    const apiKey = readSessionKey(provider.id)
    if (!apiKey) throw new Error('Add an API key for ' + provider.name + ' in Settings.')

    let response: Response
    try {
      response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          provider: {
            id: provider.id,
            name: provider.name,
            kind: provider.kind,
            baseUrl: provider.baseUrl,
            model: provider.model
          },
          apiKey,
          systemPrompt: payload.systemPrompt,
          messages: payload.messages.slice(-20).map(message => ({
            role: message.role,
            content: message.content.slice(0, 12000)
          }))
        })
      })
    } catch {
      throw new Error('Vesper could not reach its /api/chat server. Check the Vercel deployment and your internet connection.')
    }

    const contentType = response.headers.get('content-type') || ''
    const rawBody = await response.text()
    let result: {
      answer?: string
      providerId?: string
      model?: string
      createdAt?: number
      error?: string
    } = {}

    if (contentType.includes('application/json')) {
      try {
        result = JSON.parse(rawBody) as typeof result
      } catch {
        throw new Error('Vesper’s API route returned invalid JSON (HTTP ' + response.status + ').')
      }
    } else {
      if (response.status === 404) {
        throw new Error('Vercel returned 404 for /api/chat. The Vesper chat function is missing from this deployment. Redeploy the latest main commit with the repository root as the project root.')
      }
      if (response.status >= 500) {
        throw new Error('Vercel could not start the /api/chat function (HTTP ' + response.status + '). Check the function runtime logs.')
      }
      throw new Error('Vesper’s /api/chat route returned HTTP ' + response.status + ' instead of JSON.')
    }

    if (!response.ok) {
      throw new Error(result.error || 'The chat server returned HTTP ' + response.status + '.')
    }
    if (!result.answer) throw new Error('The chat server returned no answer. Check the selected provider and model.')

    return {
      answer: result.answer,
      providerId: result.providerId || provider.id,
      model: result.model || provider.model,
      createdAt: result.createdAt || Date.now()
    }
  },

  async listConversations() {
    return readConversations().sort((a, b) => b.updatedAt - a.updatedAt)
  },

  async getConversation(id) {
    return readConversations().find(item => item.id === id) || null
  },

  async saveConversation(input) {
    const conversations = readConversations()
    const now = Date.now()
    const index = conversations.findIndex(item => item.id === input.id)
    const previous = index >= 0 ? conversations[index] : undefined
    const messages = Array.isArray(input.messages)
      ? input.messages.slice(-250).map(message => ({
          id: String(message.id || crypto.randomUUID()).slice(0, 100),
          role: message.role === 'assistant' ? 'assistant' as const : 'user' as const,
          content: String(message.content || '').slice(0, 30000),
          createdAt: Number(message.createdAt) || now
        }))
      : previous?.messages || []
    const firstUserMessage = messages.find(message => message.role === 'user')?.content || 'New conversation'

    const conversation: Conversation = {
      id: String(input.id).slice(0, 100),
      title: String(input.title || firstUserMessage.slice(0, 64)).slice(0, 90),
      messages,
      createdAt: previous?.createdAt || Number(input.createdAt) || now,
      updatedAt: now
    }

    if (index >= 0) conversations[index] = conversation
    else conversations.push(conversation)

    writeLocal(CONVERSATIONS_KEY, conversations)
    return conversation
  },

  async deleteConversation(id) {
    writeLocal(CONVERSATIONS_KEY, readConversations().filter(item => item.id !== id))
    return true
  },

  async clearConversations() {
    writeLocal(CONVERSATIONS_KEY, [])
    return true
  }
}

export function getVesperBridge(): VesperBridge {
  return window.vesper || browserBridge
}

export function isDesktopRuntime(): boolean {
  return Boolean(window.vesper)
}

export async function checkBrowserApi(): Promise<void> {
  if (isDesktopRuntime()) return

  let response: Response
  try {
    response = await fetch('/api/health', { method: 'GET', cache: 'no-store' })
  } catch {
    throw new Error('Vesper web API is unreachable. Check the Vercel deployment and your internet connection.')
  }

  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    if (response.status === 404) {
      throw new Error('Vercel is serving the interface, but its /api/health function is missing. Redeploy the latest main branch from the repository root.')
    }
    throw new Error('Vesper web API health check returned HTTP ' + response.status + ' without JSON.')
  }

  const result = await response.json().catch(() => null) as { ok?: boolean; service?: string } | null
  if (!response.ok || result?.ok !== true || result.service !== 'vesper-web-voice') {
    throw new Error('Vesper web API health check failed (HTTP ' + response.status + ').')
  }
}
