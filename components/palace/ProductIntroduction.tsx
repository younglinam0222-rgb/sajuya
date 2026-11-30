import Link from 'next/link'

const products = {
  gunghap: { title: '서로 다른 두 사람, 함께 읽는 이야기', description: '두 사람의 기질을 나란히 살펴보고 관계의 주제별 해석을 읽습니다.', steps: ['두 사람 비교', '관계별 해석', '대화의 참고점'] },
  taekil: { title: '중요한 날, 선택의 기준을 차분하게', description: '후보 날짜를 비교하고 각 날짜의 해석과 참고할 점을 펼쳐봅니다.', steps: ['일정과 목적', '후보 날짜 비교', '후보별 상세'] },
  daeun: { title: '긴 흐름 속에서 지금을 바라보다', description: '10년 단위의 흐름과 현재의 주제, 앞으로 점검할 일을 읽습니다.', steps: ['현재 흐름', '장기적인 관점', '주의와 점검'] },
  yearly: { title: '한 해의 흐름을 나만의 속도로', description: '선택한 연도의 주제별 해석과 일상에서 참고할 내용을 읽습니다.', steps: ['연간 요약', '주제별 해석', '한 해의 점검'] },
}

export default function ProductIntroduction({ product }: { product: keyof typeof products }) {
  const item = products[product]
  return <section className="product-introduction" aria-label="상품 구성 안내">
    <span className="product-introduction-label">사주보살 · 풀이 안내</span>
    <h2>{item.title}</h2>
    <p>{item.description}</p>
    <ul>{item.steps.map(step => <li key={step}>{step}</li>)}</ul>
    <Link href={`/${product}?sample=1`}>결과 디자인 미리 보기</Link>
    <small>가상 예시입니다. 실제 계산이나 결제는 발생하지 않습니다.</small>
  </section>
}
