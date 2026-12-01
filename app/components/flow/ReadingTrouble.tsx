'use client'
import Link from 'next/link'
import { guideLines } from '@/lib/guide-lines'
import './flow.css'

export default function ReadingTrouble({ character, message, safe, canRetry, onRetry, onEdit }: {
  character: { id: string; name: string; img: string }; message: string; safe: string; canRetry: boolean; onRetry: () => void; onEdit: () => void
}) {
  return <main className="fl"><div className="fl-in fl-trouble">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={character.img} alt={character.name} width={768} height={768} />
    <h1 className="fl-title">{guideLines(character.id).trouble}</h1>
    <p className="fl-lead" role="alert">{message}</p>
    <p className="fl-safe">{safe}</p>
    {canRetry && <button type="button" className="fl-btn" onClick={onRetry}>같은 내용으로 다시 시도</button>}
    <button type="button" className="fl-btn" style={canRetry ? { background: '#232628', color: '#f2f1ed', borderColor: '#6b7789' } : undefined} onClick={onEdit}>입력 내용 확인하기</button>
    <Link className="fl-btn" style={{ background: 'none', color: '#f2f1ed', borderColor: '#44474a' }} href="/storage">보관함에서 완성됐는지 보기</Link>
  </div></main>
}
