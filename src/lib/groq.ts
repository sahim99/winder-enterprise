export const GROQ_TEXT_MODEL = 'llama-3.3-70b-versatile'
export const GROQ_VISION_MODEL = 'meta-llama/llama-4-scout-17b-16e-instruct'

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

export async function callGroqChat(options: {
  messages: GroqChatMessage[]
  model?: string
  temperature?: number
  maxTokens?: number
  jsonMode?: boolean
}): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY?.trim()
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured')
  }

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(28000),
    body: JSON.stringify({
      model: options.model || GROQ_TEXT_MODEL,
      messages: options.messages,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens ?? 1800,
      ...(options.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Groq API error (${res.status}): ${errText.slice(0, 240)}`)
  }

  const data = await res.json()
  const content = data?.choices?.[0]?.message?.content
  if (typeof content !== 'string') {
    throw new Error('Unexpected empty response from Groq')
  }
  return content
}
