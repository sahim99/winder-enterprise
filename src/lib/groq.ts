export const GROQ_TEXT_MODEL = 'qwen/qwen3.8-27b'
export const GROQ_VISION_MODEL = 'qwen/qwen3.8-27b'

const TEXT_MODEL_FALLBACKS = [
  GROQ_TEXT_MODEL,
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'llama-3.3-70b-versatile',
]

export type GroqMessageContent =
  | string
  | Array<
      | { type: 'text'; text: string }
      | { type: 'image_url'; image_url: { url: string } }
    >

export interface GroqChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: GroqMessageContent
}

function stripImagesToText(messages: GroqChatMessage[]): GroqChatMessage[] {
  return messages.map((m) => {
    if (typeof m.content === 'string') return m
    const textOnly = m.content
      .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
      .map((p) => p.text)
      .join('\n')
    return { role: m.role, content: textOnly }
  })
}

async function singleGroqRequest(options: {
  apiKey: string
  model: string
  messages: GroqChatMessage[]
  temperature: number
  maxTokens: number
  useJsonFormat: boolean
  fastMode: boolean
}): Promise<{ ok: boolean; status: number; content?: string; errText?: string }> {
  const reasoningPatch =
    options.fastMode && options.model.startsWith('qwen/')
      ? { reasoning_effort: 'none' }
      : options.fastMode && options.model.startsWith('openai/gpt-oss')
      ? { reasoning_effort: 'low' }
      : {}

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.apiKey}`,
    },
    signal: AbortSignal.timeout(28000),
    body: JSON.stringify({
      model: options.model,
      messages: options.messages,
      temperature: options.temperature,
      max_tokens: options.maxTokens,
      ...reasoningPatch,
      ...(options.useJsonFormat ? { response_format: { type: 'json_object' } } : {}),
    }),
  })

  if (!res.ok) {
    return { ok: false, status: res.status, errText: await res.text() }
  }

  const data = await res.json()
  const content = data?.choices?.[0]?.message?.content
  if (typeof content !== 'string' || !content.trim()) {
    return { ok: false, status: 500, errText: 'Unexpected empty response from Groq' }
  }
  return { ok: true, status: 200, content }
}

export async function callGroqChat(options: {
  messages: GroqChatMessage[]
  model?: string
  temperature?: number
  maxTokens?: number
  jsonMode?: boolean
  fastMode?: boolean
}): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY?.trim()
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured')
  }

  const hasImages = options.messages.some((m) => Array.isArray(m.content))
  const temperature = options.temperature ?? 0.2
  const maxTokens = options.maxTokens ?? 1800
  const fastMode = options.fastMode ?? true

  const candidates = options.model
    ? [options.model, ...TEXT_MODEL_FALLBACKS.filter((m) => m !== options.model)]
    : TEXT_MODEL_FALLBACKS

  let lastError = 'Groq request failed'

  for (const model of candidates) {
    const isTextOnlyModel = model.startsWith('openai/gpt-oss')
    const msgs = isTextOnlyModel && hasImages ? stripImagesToText(options.messages) : options.messages
    const useJsonFormat = Boolean(options.jsonMode) && !isTextOnlyModel

    const attempt = await singleGroqRequest({
      apiKey,
      model,
      messages: msgs,
      temperature,
      maxTokens,
      useJsonFormat,
      fastMode,
    })

    if (attempt.ok && attempt.content) {
      return attempt.content
    }

    lastError = `Groq (${model}, ${attempt.status}): ${(attempt.errText || '').slice(0, 220)}`

    // If strict json_object failed on a model, retry same model once without response_format
    if (useJsonFormat && attempt.status === 400) {
      const relaxed = await singleGroqRequest({
        apiKey,
        model,
        messages: msgs,
        temperature,
        maxTokens,
        useJsonFormat: false,
        fastMode,
      })
      if (relaxed.ok && relaxed.content) {
        return relaxed.content
      }
    }

    // Never retry on invalid API key (401/403)
    if (attempt.status === 401 || attempt.status === 403) {
      break
    }
  }

  throw new Error(lastError)
}
