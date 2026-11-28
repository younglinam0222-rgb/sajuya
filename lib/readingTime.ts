/** The generation instant is captured once per request, before any parallel AI calls. */
export function readingTimeContext(askedAt: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(askedAt)
  const get = (key: string) => Number(parts.find(part => part.type === key)?.value)
  const year = get('year'), month = get('month'), day = get('day')
  const quarter = Math.ceil(month / 3)
  const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  const time = `${String(get('hour')).padStart(2, '0')}:${String(get('minute')).padStart(2, '0')}`
  return { year, month, day, quarter, date, time, label: `${date} ${time} KST` }
}

export function temporalInstructions(context: ReturnType<typeof readingTimeContext>) {
  const { year, quarter, label } = context
  const elapsed = Array.from({ length: quarter - 1 }, (_, index) => `${year}년 ${index + 1}분기`).join('·') || '없음'
  return `[질문 기준 시각] ${label}\n이미 지난 분기: ${elapsed}. 이 기간은 회고할 때만 과거형으로 언급한다.\n현재 진행 중: ${year}년 ${quarter}분기의 남은 기간. 다음 분기와 ${year + 1}년은 확정 예언이 아닌 조건부 전망으로 구분한다.\n질문 기준일보다 앞선 연도·분기를 앞으로 일어날 일처럼 말하지 않는다. “올해 하반기부터”처럼 이미 시작된 기간을 새로 시작할 시기로 표현하지 않는다.\n입력받지 않은 직업·혼인·가족의 사실과 타인의 속마음을 만들어내지 않는다.`
}

/** Conservative guard: only rejects an explicit future assertion tied to an elapsed period. */
export function hasElapsedPeriodFutureClaim(text: string, context: ReturnType<typeof readingTimeContext>) {
  const sentences = text.split(/[.!?。\n]+/)
  return sentences.some(sentence => {
    const pattern = /(20\d{2})년\s*(상반기|하반기|[1-4]분기)/g
    for (const match of sentence.matchAll(pattern)) {
      const year = Number(match[1])
      const period = match[2]
      const endMonth = period === '상반기' ? 6 : period === '하반기' ? 12 : Number(period[0]) * 3
      const startMonth = period === '상반기' ? 1 : period === '하반기' ? 7 : (Number(period[0]) - 1) * 3 + 1
      const elapsed = year < context.year || (year === context.year && endMonth < context.month)
      const alreadyStarted = year < context.year || (year === context.year && startMonth < context.month)
      if (!elapsed && !alreadyStarted) continue
      const suffix = sentence.slice((match.index ?? 0) + match[0].length, (match.index ?? 0) + match[0].length + 100)
      if (/이미|지난|과거|당시|돌아보|겪었|했었/.test(sentence.slice(Math.max(0, (match.index ?? 0) - 15), (match.index ?? 0) + match[0].length))) continue
      if (alreadyStarted && /부터.{0,55}(?:올\s*것|열릴|생길|시작될|찾아올|들어올|좋아질|가능|운이)/.test(suffix)) return true
      if (elapsed && /(?:부터|에는|쯤|경에).{0,55}(?:올\s*것|열릴|생길|시작될|찾아올|들어올|좋아질|주의해야\s*할|조심해야\s*할)|(?:올\s*것|열릴|생길|시작될|찾아올|들어올|좋아질)/.test(suffix)) return true
    }
    return false
  })
}
