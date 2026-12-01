'use client'
import { useState } from 'react'
import Link from 'next/link'
import { signIn } from 'next-auth/react'
import { contentNoticeHref } from '@/lib/safeNextPath'
import './login-choices.css'

const PROVIDERS = [
  { id: 'kakao', label: '카카오로 시작하기', style: { background: '#fee500', color: '#3c1e1e' } },
  { id: 'google', label: '구글로 시작하기', style: { background: '#fff', color: '#333' } },
  { id: 'naver', label: '네이버로 시작하기', style: { background: '#03c75a', color: '#0b2a17' } },
] as const

/** next를 주지 않으면 지금 보고 있는 주소로 돌아온다. */
export default function LoginChoices({ next, onStart }: { next?: string; onStart?: () => void }) {
  const [agreed, setAgreed] = useState(false)
  const start = (provider: string) => {
    onStart?.()
    void signIn(provider, { callbackUrl: contentNoticeHref(next ?? window.location.pathname + window.location.search) })
  }
  return <div className="login-choices">
    <label className="login-agree">
      <input type="checkbox" checked={agreed} onChange={event => setAgreed(event.target.checked)} />
      <span><Link href="/terms" target="_blank" className="underline underline-offset-4">이용약관</Link>과 <Link href="/privacy" target="_blank" className="underline underline-offset-4">개인정보처리방침</Link>에 동의합니다 (필수)</span>
    </label>
    <div className="login-buttons">{PROVIDERS.map(provider =>
      <button key={provider.id} type="button" disabled={!agreed} onClick={() => start(provider.id)} style={agreed ? provider.style : undefined}>{provider.label}</button>)}</div>
    {!agreed && <p className="login-hint">동의에 표시하면 로그인할 수 있어요.</p>}
  </div>
}
