import Image from 'next/image'
import type { ReactNode } from 'react'

const portraits = {
  gumiho: { name: '구미호 선생', src: '/characters/portraits-v2/gumiho-silk.webp' },
  sinryeong: { name: '무등산 신령님', src: '/characters/portraits-v2/sinryeong.webp' },
  doryeong: { name: '근본도령', src: '/characters/portraits-v2/doryeong.webp' },
} as const

export default function ResultEditorial({ character, eyebrow, title, description, children }: {
  character: keyof typeof portraits
  eyebrow: string
  title: string
  description: string
  children?: ReactNode
}) {
  const portrait = portraits[character]
  return <>
    <header className="editorial-cover">
      <Image src={portrait.src} alt={`${portrait.name} AI 가상 캐릭터`} fill sizes="(max-width: 600px) 55vw, 300px" />
      <div className="editorial-cover-copy">
        <span>{eyebrow} · AI 명리 해석</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </header>
    {children}
  </>
}
