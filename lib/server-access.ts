import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { createServerSupabase } from './supabase'
import { isAllowedMutationOrigin } from './mutation-origin'

export class AccessError extends Error {
  constructor(public status: number, message: string, public code?: 'GENERATION_PENDING' | 'PRODUCT_UNAVAILABLE') { super(message) }
}
export async function requireUser(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  if (!token?.sub) throw new AccessError(401, '로그인이 필요합니다.')
  if (req.method !== 'GET') {
    // NEXTAUTH_URL controls OAuth callbacks, while NextRequest can normalize
    // the URL host. Compare the browser origin with the received Host header.
    if (!isAllowedMutationOrigin(req))
      throw new AccessError(403, '허용되지 않은 요청입니다.')
  }
  return token.sub
}
/** DB 오류는 함수 이름과 오류 코드만 남긴다. 고객 입력과 메시지 원문은 기록하지 않는다. */
export class DatabaseError extends Error {
  constructor(public operation: string, public dbCode: string) { super(`Database operation failed: ${operation}`) }
}
export function failure(error: unknown) {
  const expected = error instanceof AccessError
  const errorId = randomUUID().slice(0, 8)
  if (!expected || error.status >= 500) console.error(JSON.stringify({
    tag: '사주보살:error', errorId,
    kind: error instanceof DatabaseError ? 'database' : expected ? 'unavailable' : 'internal',
    ...(error instanceof DatabaseError ? { operation: error.operation, dbCode: error.dbCode } : { name: error instanceof Error ? error.name : 'unknown' }),
  }))
  return NextResponse.json({ ...(!expected || error.status >= 500 ? { errorId } : {}), error: error instanceof AccessError ? error.message : '처리하지 못했습니다. 잠시 후 다시 시도해주세요.',
    ...(error instanceof AccessError && error.code ? { code: error.code } : {}) },
    { status: error instanceof AccessError ? error.status : 503, headers: { 'Cache-Control': 'private, no-store' } })
}
export async function rpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await createServerSupabase().rpc(name, args)
  if (error) throw new DatabaseError(name, String(error.code ?? 'unknown'))
  return data
}
