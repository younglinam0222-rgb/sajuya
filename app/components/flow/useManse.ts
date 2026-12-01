'use client'
import { useEffect, useState } from 'react'
import type { BirthPreview } from '@/lib/reading-preview'

type Preview = ReturnType<typeof import('@/lib/reading-preview')['previewBirth']>
/** 입력한 날짜를 서버 풀이와 같은 방식으로 이 기기에서 계산해 본다. */
export function useManse({ year, month, day, hour, calType, longitude }: BirthPreview) {
  const key = [year, month, day, hour, calType, longitude].join('|')
  const ready = Boolean(year && month && day)
  const [state, setState] = useState<{ key: string; preview: Preview | null; error: string }>({ key: '', preview: null, error: '' })
  useEffect(() => {
    if (!ready) return
    let live = true
    import('@/lib/reading-preview').then(module => {
      if (!live) return
      try {
        const preview = module.previewBirth({ year, month, day, hour, calType, longitude })
        const future = Date.UTC(preview.solar.year, preview.solar.month - 1, preview.solar.day) > Date.now()
        setState({ key, preview: future ? null : preview, error: future ? '아직 오지 않은 날짜예요. 다시 골라주세요.' : '' })
      } catch {
        setState({ key, preview: null, error: calType === 'lunar' ? '음력에 없는 날짜예요. 그 달이 29일까지인지, 윤달 생일은 아닌지 확인해주세요.' : '달력에 없는 날짜예요. 일을 다시 골라주세요.' })
      }
    }).catch(() => { if (live) setState({ key, preview: null, error: '' }) })
    return () => { live = false }
  }, [key, ready, year, month, day, hour, calType, longitude])
  return ready && state.key === key ? state : { key, preview: null, error: '' }
}
