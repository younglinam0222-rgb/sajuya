// 로그인하러 다녀오는 동안 입력을 이 기기에만 잠시(30분) 보관한다. 서버로 보내지 않는다.
const KEEP_MS = 30 * 60 * 1000
export function saveDraft(key: string, value: unknown) {
  try { window.sessionStorage.setItem(`sajubosal:draft:${key}`, JSON.stringify({ at: Date.now(), value })) } catch { /* 보관하지 못해도 로그인은 계속한다. */ }
}
export function readDraft<T>(key: string): T | null {
  if (typeof window === 'undefined') return null
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(`sajubosal:draft:${key}`) ?? 'null')
    return saved && Date.now() - saved.at < KEEP_MS ? saved.value as T : null
  } catch { return null }
}
export function clearDraft(key: string) {
  try { window.sessionStorage.removeItem(`sajubosal:draft:${key}`) } catch { /* 무시 */ }
}
