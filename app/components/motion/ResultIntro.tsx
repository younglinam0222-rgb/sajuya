'use client'
import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Dust from './Dust'
import './motion.css'

const key = (id: string) => `sajubosal:intro:${id}`
/** 처음 여는 결과이고, 움직임을 줄이는 설정이 아닐 때만 보여준다. */
export function shouldPlayIntro(id?: string) {
  if (!id || typeof window === 'undefined') return false
  try {
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !window.localStorage.getItem(key(id))
  } catch { return false }
}

export default function ResultIntro({ id, char, name, title, line, onClose }: {
  id: string; char: string; name: string; title: string; line: string; onClose: () => void
}) {
  const skip = useRef<HTMLButtonElement>(null)
  const close = useRef(onClose)
  const [typed, setTyped] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const long = line.length > 70
  useEffect(() => { close.current = onClose }, [onClose])
  useEffect(() => {
    try { window.localStorage.setItem(key(id), '1') } catch { /* 저장하지 못해도 결과는 볼 수 있다. */ }
    const page = document.documentElement, before = page.style.overflow
    page.style.overflow = 'hidden'
    skip.current?.focus({ preventScroll: true })
    const started = performance.now(), speak = 2600
    const type = setInterval(() => setTyped(Math.max(0, Math.floor((performance.now() - started - speak) / 60))), 60)
    const total = speak + (long ? 1200 : line.length * 60) + 1900
    const leave = setTimeout(() => setLeaving(true), total)
    const done = setTimeout(() => close.current(), total + 700)
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current() }
    document.addEventListener('keydown', escape)
    return () => { clearInterval(type); clearTimeout(leave); clearTimeout(done); document.removeEventListener('keydown', escape); page.style.overflow = before }
  }, [id, line, long])

  return <div className={`mo-intro${leaving ? ' is-leaving' : ''}`} role="dialog" aria-modal="true" aria-label={`${title} 여는 장면`} onClick={onClose}>
    <div className="mo-intro-glow" aria-hidden="true" />
    <div className="mo-intro-person" aria-hidden="true"><Image src={`/characters/portraits-v2/${char}.webp`} alt="" width={768} height={768} priority /></div>
    <Dust active />
    <div className="mo-intro-copy">
      <p>{name}의 해석</p><strong>{title}</strong><i aria-hidden="true" />
      <div className={long ? 'mo-fade' : undefined}><span className="mo-sr">{line}</span><span aria-hidden="true">{long ? line : line.slice(0, typed)}</span></div>
    </div>
    <button ref={skip} type="button" onClick={event => { event.stopPropagation(); onClose() }}>바로 보기</button>
  </div>
}
