'use client'
import { Suspense } from 'react'
import LoginChoices from '@/app/components/LoginChoices'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { safeNextPath } from '@/lib/safeNextPath'

export default function LoginPage() {
  return <Suspense fallback={<div className="min-h-screen bg-[#111314]" />}><LoginPageContent /></Suspense>
}

function LoginPageContent() {
  const params = useSearchParams()
  const code = params.get('error')
  const authError = !code ? '' : code === 'AccessDenied'
    ? '계정 연결을 완료하지 못했어요. 잠시 후 다시 시도하거나 고객센터에 알려주세요.'
    : '소셜 로그인에 실패했어요. 제공업체 설정과 연결 상태를 확인한 뒤 다시 시도해주세요.'
  const next = safeNextPath(params.get('callbackUrl'), '/')
  return (
    <div className="palace-page palace-login bg-[#111314] min-h-screen text-white max-w-[430px] mx-auto flex flex-col">
      <div className="bg-[#1f2224] px-4 py-3 flex items-center gap-3 border-b border-[#3e4144]">
        <Link href="/" className="text-lg">←</Link>
        <span className="font-semibold text-[#b7a88e]">로그인</span>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 pb-20">
        <div className="[font-family:var(--palace-serif)] mb-6 text-3xl tracking-[.12em] text-[#b7a88e]">사주보살</div>
        <h1 className="[font-family:var(--palace-serif)] text-2xl font-medium mb-3">로그인하고 사주 저장하기</h1>
        <div className="text-base text-[#c4cdd8] text-center mb-8 leading-relaxed">
          사주 풀이 12편과 질문 답변을 받고,<br/>보관함에서 언제든 다시 볼 수 있어요.
        </div>

        <div className="w-full space-y-3">
          {authError && <p role="alert" className="rounded-lg border border-red-400/60 p-3 text-sm text-red-200">{authError}</p>}
          <LoginChoices next={next} />
        </div>
      </div>
    </div>
  )
}
