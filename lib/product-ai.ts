import Anthropic from '@anthropic-ai/sdk'
import { recordUsage } from './generation-guard'
import { endsCompletely } from './reading-quality'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! })

/** JSON 한 덩어리를 받고, 빠진 칸이나 끊긴 문장이 있으면 한 번 더 받는다. */
export async function askJson(product: string, system: string, prompt: string, required: string[], signal: AbortSignal) {
  let last: unknown
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await client.messages.create({
        model: 'claude-sonnet-4-6', max_tokens: attempt === 1 ? 2400 : 3200, system,
        messages: [{ role: 'user', content: prompt }],
      }, { signal, maxRetries: 0 })
      await recordUsage(response.model, response.usage)
      if (response.stop_reason === 'max_tokens') throw new Error('truncated')
      const block = response.content.find(item => item.type === 'text')
      const text = (block?.type === 'text' ? block.text : '').replace(/```json|```/g, '').trim()
      const value = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
      for (const key of required) if (typeof value[key] !== 'string' || !value[key].trim() || !endsCompletely(value[key])) throw new Error('incomplete ' + key)
      return value as Record<string, unknown>
    } catch (error) {
      last = error
      const status = (error as { status?: number }).status
      if (signal.aborted || (status && status < 500 && status !== 429)) break
      console.error(JSON.stringify({ tag: '사주보살:' + product, attempt, reason: error instanceof Error ? error.message.slice(0, 40) : 'unknown', status }))
    }
  }
  throw last instanceof Error ? last : new Error(product + ' failed')
}

/** 서버가 검증한 결과를 기존 저장 형식(SSE)으로 돌려준다. */
export function wireResponse(manse: unknown, result: unknown) {
  const body = `data: ${JSON.stringify({ type: 'manse', data: manse })}\n\ndata: ${JSON.stringify({ text: JSON.stringify(result) })}\n\ndata: [DONE]\n\n`
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } })
}
