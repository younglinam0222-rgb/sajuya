import { NextRequest, NextResponse } from 'next/server'
import { AccessError, failure, requireUser } from './server-access'
import { createServerSupabase } from './supabase'
import { PRODUCT_OPEN } from './product-status'

/** 대운·연도별·궁합·택일의 무료 1회 사용 여부와 가장 최근 결과. 로그인 전에는 아무것도 조회하지 않는다. */
export async function productStatus(req: NextRequest, product: keyof typeof PRODUCT_OPEN) {
  try {
    let user: string
    try { user = await requireUser(req) } catch (error) {
      if (error instanceof AccessError && error.status === 401) return NextResponse.json({ open: PRODUCT_OPEN[product], trialUsed: false, latest: null }, { headers: { 'Cache-Control': 'private, no-store' } })
      throw error
    }
    const db = createServerSupabase()
    const [trial, latest] = await Promise.all([
      db.from('product_trials').select('used_at').eq('user_id', user).eq('product', product).maybeSingle(),
      db.from('readings').select('share_id,created_at').eq('user_id', user).eq('product', product).eq('access_verified', true).order('created_at', { ascending: false }).limit(1),
    ])
    if (latest.error) throw latest.error
    // 표가 아직 없으면(운영 DB 적용 전) 준비 중으로 본다.
    const ready = !trial.error
    return NextResponse.json({ open: PRODUCT_OPEN[product] && ready, trialUsed: !!trial.data, latest: latest.data?.[0]?.share_id ?? null }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) { return failure(error) }
}
