import Link from 'next/link'
import { CHAR_IMG, MENUS } from './data'
import './menu-showcase.css'

function Mountain() {
  return <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="ms-sky1" x2="0" y2="1"><stop stopColor="#262a2d" /><stop offset="1" stopColor="#45413d" /></linearGradient><radialGradient id="ms-moon1"><stop stopColor="#f7f1e6" /><stop offset=".55" stopColor="#dfd0b7" /><stop offset="1" stopColor="#dfd0b700" /></radialGradient></defs>
    <path fill="url(#ms-sky1)" d="M0 0h320v180H0z" /><circle className="ms-pulse" cx="232" cy="58" r="46" fill="url(#ms-moon1)" />
    <path fill="#3d3c38" d="M0 118 46 84l34 24 48-46 44 40 40-28 52 42 56-32v78H0z" /><path className="ms-drift" fill="#d9cbb222" d="M-60 116q60-16 120 0t120 0 120 0 120 0v22H-60z" />
    <path fill="#32312d" d="M0 142 58 108l46 30 62-36 54 34 48-22 52 30v36H0z" /><path fill="#202326" d="M0 164 70 138l60 22 70-20 60 18 60-14v36H0z" />
    <path fill="none" stroke="#d4c5a9" strokeOpacity=".55" strokeDasharray="3 6" d="M24 152C78 118 112 142 154 116S236 106 296 92" />
    {[[24, 152], [92, 131], [154, 116], [226, 109], [296, 92]].map(([x, y], i) => <circle key={x} className="ms-node" style={{ animationDelay: `${i * .7}s` }} cx={x} cy={y} r="4.5" fill="#e3d6be" />)}
  </svg>
}
function Moons() {
  const phases = [-.9, -.6, -.3, 0, .3, .6, .9]
  return <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="ms-sky2" x2="1" y2="1"><stop stopColor="#222629" /><stop offset="1" stopColor="#3a3734" /></linearGradient><radialGradient id="ms-halo"><stop stopColor="#e3d6be99" /><stop offset="1" stopColor="#e3d6be00" /></radialGradient></defs>
    <path fill="url(#ms-sky2)" d="M0 0h320v180H0z" />
    <g stroke="#d4c5a9" strokeOpacity=".16">{[0, 1, 2, 3, 4, 5, 6].map(i => <path key={i} d={`M${40 + i * 40} 112v52`} />)}{[0, 1, 2].map(i => <path key={i} d={`M28 ${118 + i * 20}h264`} />)}</g>
    <circle className="ms-pulse" cx="160" cy="62" r="44" fill="url(#ms-halo)" />
    {phases.map((p, i) => { const x = 160 + (i - 3) * 34, y = 62 + Math.abs(i - 3) ** 2 * 3.2, r = i === 3 ? 20 : 10
      return <g key={i}><circle cx={x} cy={y} r={r} fill="#e3d7c2" /><circle cx={x + p * r * 1.25} cy={y} r={p === 0 ? 0 : r} fill="#2e2c29" /><circle cx={x} cy={y} r={r} fill="none" stroke="#d4c5a9" strokeOpacity=".7" /></g> })}
    {[[80, 138], [200, 118], [160, 138], [240, 138]].map(([x, y], i) => <circle key={i} className="ms-node" style={{ animationDelay: `${i * .9}s` }} cx={x} cy={y} r={i === 2 ? 7 : 4} fill={i === 2 ? '#e3d6be' : '#c9828f'} />)}
  </svg>
}
function YearRing() {
  return <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="ms-sky3" x2="1" y2="1"><stop stopColor="#373330" /><stop offset="1" stopColor="#232629" /></linearGradient></defs>
    <path fill="url(#ms-sky3)" d="M0 0h320v180H0z" />
    <g className="ms-spin" style={{ transformOrigin: '160px 92px' }}>
      <circle cx="160" cy="92" r="68" fill="none" stroke="#d4c5a9" strokeOpacity=".5" /><circle cx="160" cy="92" r="54" fill="none" stroke="#d4c5a9" strokeOpacity=".25" strokeDasharray="2 5" />
      {Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, c = ['#8db69a', '#e08d7c', '#cebc9c', '#8fb0d6'][Math.floor(i / 3)]
        return <circle key={i} cx={(160 + Math.cos(a) * 68).toFixed(1)} cy={(92 + Math.sin(a) * 68).toFixed(1)} r={i % 3 ? 4 : 7} fill={c} /> })}
    </g>
    <path className="ms-spin back" style={{ transformOrigin: '160px 92px' }} fill="#e3d6be" d="m160 34 5 58-5 10-5-10z" /><circle cx="160" cy="92" r="30" fill="#1e2123" stroke="#d4c5a9" /><text x="160" y="98" textAnchor="middle" fill="#ede5d6" fontSize="16" fontFamily="var(--palace-serif)">열두 달</text>
  </svg>
}
export function Sunrise() {
  return <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="ms-sky4" x2="0" y2="1"><stop stopColor="#303538" /><stop offset=".6" stopColor="#8a4a4c" /><stop offset="1" stopColor="#baa47f" /></linearGradient><radialGradient id="ms-sun"><stop stopColor="#f8f3e9" /><stop offset=".5" stopColor="#e5d7bd" /><stop offset="1" stopColor="#d3bd9600" /></radialGradient></defs>
    <path fill="url(#ms-sky4)" d="M0 0h320v180H0z" />
    <g className="ms-spin slow" style={{ transformOrigin: '160px 118px' }} stroke="#f1e6d4" strokeOpacity=".28" strokeWidth="2">{Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12; return <path key={i} d={`M${(160 + Math.cos(a) * 62).toFixed(1)} ${(118 + Math.sin(a) * 62).toFixed(1)}L${(160 + Math.cos(a) * (i % 2 ? 84 : 104)).toFixed(1)} ${(118 + Math.sin(a) * (i % 2 ? 84 : 104)).toFixed(1)}`} /> })}</g>
    <circle className="ms-pulse" cx="160" cy="118" r="62" fill="url(#ms-sun)" />
    <path fill="#3b3835" d="M0 136 52 116l50 20 60-22 56 22 48-16 54 18v42H0z" /><path className="ms-drift" fill="#2a2826" d="M-60 148q40-12 80 0t80 0 80 0 80 0 80 0 80 0v40H-60z" /><path fill="#232220" d="M0 162q40-10 80 0t80 0 80 0 80 0v20H0z" />
    <path className="ms-bird" fill="none" stroke="#252422" strokeWidth="2.4" strokeLinecap="round" d="M70 54q8-9 15 0 8-9 15 0M112 38q6-7 11 0 6-7 11 0" />
  </svg>
}
const ART: Record<string, () => React.ReactNode> = { '/daeun': Mountain, '/taekil': Moons, '/yearly': YearRing }
const LINES: Record<string, string> = { '/daeun': '10년마다 바뀌는 큰 흐름', '/taekil': '중요한 날을 고르는 기준', '/yearly': '열두 달의 흐름' }

export default function MenuShowcase() {
  return <>
    <div className="ms-main">
      <Link href="/saju" className="ms-card ms-saju">
        <span className="ms-aura" aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="ms-person" src={CHAR_IMG.baekhalma} alt="" loading="lazy" width={768} height={768} />
        <span className="ms-pillars" aria-hidden="true">{['연', '월', '일', '시'].map((label, i) => <i key={label} style={{ animationDelay: `${i * .55}s` }}>{label}</i>)}</span>
        <span className="ms-copy"><em className="ms-status on">현재 무료</em><strong>사주 풀이</strong><b>나를 이해하는 종합 사주 이야기</b>
          <small>핵심 3가지 · 주제별 12편 · 질문 답변</small><span className="ms-go">사주 풀이 시작하기</span></span>
      </Link>
      <Link href="/gunghap" className="ms-card ms-gunghap">
        <span className="ms-aura" aria-hidden="true" />
        <span className="ms-pair" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ms-person a" src={CHAR_IMG.doRyeong} alt="" loading="lazy" width={768} height={768} /><img className="ms-person b" src={CHAR_IMG.gumiho} alt="" loading="lazy" width={768} height={768} />
          <svg className="ms-heart" viewBox="0 0 300 280"><path className="fill" d="M150 262C70 206 18 154 18 92 18 46 52 16 90 16c28 0 48 14 60 40 12-26 32-40 60-40 38 0 72 30 72 76 0 62-52 114-132 170Z" />
            <path className="l" pathLength={1} d="M150 262C70 206 18 154 18 92 18 46 52 16 90 16c28 0 48 14 60 40" /><path className="r" pathLength={1} d="M150 262C230 206 282 154 282 92 282 46 248 16 210 16c-28 0-48 14-60 40" /><circle className="dot" cx="150" cy="56" r="5" /></svg>
        </span>
        <span className="ms-copy"><em className="ms-status">준비 중</em><strong>궁합 해설</strong><b>두 사람의 차이와 관계를 이해하는 시간</b>
          <small>계산 검증이 끝나면 공개해요</small><span className="ms-go line">준비 현황 보기</span></span>
      </Link>
    </div>
    <h3 className="sg-group">준비하고 있는 풀이</h3>
    <div className="ms-more">{MENUS.filter(menu => !menu.paid && menu.href !== '/daily').map(menu => { const Art = ART[menu.href]
      return <Link key={menu.href} href={menu.href} className="ms-mini"><span className="ms-art">{Art && <Art />}</span>
        <span className="ms-mini-copy"><strong>{menu.label}</strong><b>{LINES[menu.href] ?? menu.desc}</b><em className="ms-status">{menu.badge}</em></span></Link> })}</div>
  </>
}
