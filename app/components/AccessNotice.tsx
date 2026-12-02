'use client'
export default function AccessNotice({ daily = false }: { daily?: boolean }) {
  return <aside className="mx-4 my-4 rounded-xl border border-amber-800/60 p-4 text-base leading-7 text-amber-100">
    <p>{daily ? '계정당 최초 1회 무료 · 저장된 결과는 언제든 다시 보기' : '현재 사주 풀이 전체 무료 · 저장된 결과는 언제든 다시 보기'}</p>
  </aside>
}
