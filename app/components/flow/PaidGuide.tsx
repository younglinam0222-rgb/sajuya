'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { NYANG_PRICE, THREE_NYANG_PRICE } from '@/lib/pricing'
import { formatNyang } from '@/lib/nyangDisplay'
import './flow.css'

type Status = { enabled: boolean; freeAvailable: boolean; balance: number; remaining: number; profiles: unknown[] }
const won = (n: number) => `${n.toLocaleString('ko-KR')}원`

/** 실제로 돈을 쓰는 상품(1:1 대화 답변)의 내용·조건·환불을 결제 전에 보여준다. */
export default function PaidGuide({ guide = 'baekhalma' }: { guide?: string }) {
  const { status } = useSession()
  const [state, setState] = useState<Status | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (status !== 'authenticated') return
    const controller = new AbortController()
    fetch('/api/conversation', { signal: controller.signal, cache: 'no-store' })
      .then(async response => { if (!response.ok) throw Error('status'); return response.json() })
      .then((value: Partial<Status>) => {
        if (typeof value?.enabled !== 'boolean') throw Error('unexpected')
        if (!controller.signal.aborted) setState({ enabled: value.enabled, freeAvailable: value.freeAvailable === true, balance: Number(value.balance) || 0, remaining: Number(value.remaining) || 0, profiles: Array.isArray(value.profiles) ? value.profiles : [] })
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [status])
  const linked = (state?.profiles.length ?? 0) > 0
  return <section className="pg" aria-labelledby="paid-title">
    <span className="pg-tag pay">엽전을 쓰는 상품</span>
    <h2 id="paid-title">1:1 대화 답변 1회</h2>
    <p>무료 풀이를 읽고 더 묻고 싶은 것이 있을 때, 네 안내자 가운데 한 사람에게 직접 물어보는 상품이에요. 인공지능이 쓴 답변이에요.</p>
    <ul>
      <li>질문 1개(800자까지)에 대한 답 2~8문단</li>
      <li>한 줄 메모 1개와 이어서 물을 질문 2개</li>
      <li>최근 대화 3개를 기억하고, 보관함에서 다시 보기</li>
      <li>하루 10번까지</li>
    </ul>
    <div className="pg-price"><span>첫 답변(계정당 1회)</span><b>무료</b></div>
    <div className="pg-price"><span>두 번째 답변부터 1회</span><b>{formatNyang(1)}</b></div>
    <div className="pg-price"><span>엽전 {formatNyang(1)} / {formatNyang(3)}</span><b>{won(NYANG_PRICE)} / {won(THREE_NYANG_PRICE)}</b></div>
    <details><summary>답변은 이렇게 생겼어요 (미리 써 둔 예시)</summary>
      <div className="pg-sample">
        <p className="me">요즘 돈이 자꾸 새는 것 같아요.</p>
        <p><b>메모 · 새는 돈 점검하기</b></p>
        <p>네 사주엔 돈을 뜻하는 기운이 넷이고 담을 물은 둘이야. 들어올 문은 많은데 그릇이 작은 셈이지.</p>
        <p>이번 주는 나간 돈을 세 칸으로만 나눠 적어봐. 많이 나간 칸 하나만 줄이면 돼.</p>
        <p>이어서 물어보기 · 어디부터 줄일까? / 부업을 해도 될까?</p>
      </div>
    </details>
    <details><summary>이용 조건</summary><ul>
      <li>로그인하고 이용 안내에 동의해야 해요.</li>
      <li>저장된 일일운세 결과나 이전에 결제한 사주 결과가 있어야 사주를 연결할 수 있어요. <b>무료 사주 풀이 결과는 아직 연결되지 않아요.</b></li>
      <li>답변을 만들지 못하면 엽전은 쓰이지 않아요.</li>
      <li>투자 종목·매매 시점, 병의 진단, 법률 판단은 답하지 않아요.</li>
    </ul></details>
    <details><summary>환불</summary><ul>
      <li>쓰지 않은 유료 엽전은 남은 비율만큼 돌려드려요. 예: 세냥(4,900원)을 사서 한냥을 쓰고 두냥이 남으면 3,267원</li>
      <li>이미 답변을 받은 엽전은 환불이 제한될 수 있어요.</li>
      <li>환불 조항은 운영자 확인 중인 안이에요. <Link href="/terms#refund">이용약관의 환불 기준</Link>을 함께 확인해주세요.</li>
    </ul></details>
    <div style={{ marginTop: 14 }}>
      {status === 'unauthenticated' ? <><p>지금 이용할 수 있는지는 로그인하면 확인돼요.</p><Link className="fl-btn" href="/login?callbackUrl=%2Fprice">로그인하고 확인하기</Link></>
        : failed ? <p role="status">이용 상태를 확인하지 못했어요. 잠시 뒤 새로고침해주세요.</p>
        : !state ? <p role="status">이용 상태를 확인하고 있어요.</p>
        : !state.enabled ? <p role="status"><span className="pg-tag wait">준비 중</span><br />지금은 대화를 이용할 수 없어요. 엽전을 미리 충전하지 않아도 돼요.</p>
        : !linked ? <><p role="status">대화에 연결할 결과가 아직 없어요. 일일운세를 먼저 받아주세요.</p><Link className="fl-btn" href="/daily">일일운세 보기</Link></>
        : <Link className="fl-btn" href={`/chat?guide=${guide.toLowerCase()}`}>{state.freeAvailable ? '첫 답변 무료로 물어보기' : `대화하러 가기 · 보유 ${state.balance > 0 ? formatNyang(state.balance) : '엽전 없음'}`}</Link>}
    </div>
  </section>
}
