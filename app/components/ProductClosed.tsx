import Link from 'next/link'

export default function ProductClosed({ character, text }: { character: string; text: string }) {
  return <section className="rounded-xl border border-[#505457] bg-[#1f2224] p-5">
    <h2 className="mb-2 text-xl font-bold">지금은 이렇게 볼 수 있어요</h2>
    <p className="mb-4 text-base leading-7 text-[#c4cdd8]">{text}</p>
    <Link href={`/saju?character=${character}`} className="flex min-h-12 items-center justify-center rounded-xl bg-[#ebe9e6] px-4 text-base font-bold text-[#212426]">무료 사주 풀이 보기</Link>
  </section>
}
