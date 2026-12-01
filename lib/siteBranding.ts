export const SITE_NAME = '사주보살'
export const SUPPORT_EMAIL = 'sajuya.help@gmail.com'
export const COPYRIGHT_YEAR = 2026
export const COPYRIGHT_LINE = `© ${COPYRIGHT_YEAR} ${SITE_NAME}`
export const COPYRIGHT_LINE_WITH_EMAIL = `${COPYRIGHT_LINE} · ${SUPPORT_EMAIL}`

/** 받침에 맞는 조사를 붙인다. 예: josa('백할매', '이', '가') → '백할매가' */
export function josa(word: string, withBatchim: string, without: string) {
  const code = word.charCodeAt(word.length - 1)
  if (code < 0xac00 || code > 0xd7a3) return word + without
  const batchim = (code - 0xac00) % 28
  // '으로/로'는 ㄹ 받침 뒤에서 '로'를 쓴다.
  return word + (batchim === 0 || (batchim === 8 && withBatchim === '으로') ? without : withBatchim)
}
