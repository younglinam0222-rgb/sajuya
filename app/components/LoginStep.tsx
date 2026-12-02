'use client'
import { useEffect, useRef } from 'react'
import LoginChoices from './LoginChoices'
import { josa } from '@/lib/siteBranding'

/** 입력을 마친 뒤 나오는 로그인 단계 */
export default function LoginStep({ name, what, next, onBack }: { name: string; what: string; next: string; onBack: () => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus() }, [])
  return <main className="palace-page min-h-screen bg-[#141a24] px-5 pb-16 pt-10 text-white">
    <div className="mx-auto max-w-md">
      <p className="text-base text-[#e0bd82]">마지막 한 단계</p>
      <h1 ref={title} tabIndex={-1} className="mb-3 mt-1 text-2xl font-bold outline-none">{name}님의 {josa(what, '을', '를')} 받아볼까요?</h1>
      <p className="mb-6 text-base leading-7 text-[#c4cdd8]">로그인하면 {josa(what, '을', '를')} 만들고 보관함에 저장해요. 방금 적은 내용은 이 기기에만 30분 동안 보관했다가 다시 채워드려요.</p>
      <LoginChoices next={next} />
      <button type="button" onClick={onBack} className="mt-5 min-h-11 w-full text-base text-[#c4cdd8] underline underline-offset-4">입력 내용 고치기</button>
    </div>
  </main>
}
