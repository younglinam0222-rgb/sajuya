export function birthYearOptions(now = new Date()) {
  const year = Number(new Intl.DateTimeFormat('en-US', {timeZone: 'Asia/Seoul', year: 'numeric'}).format(now))
  const newest = year - 14
  return Array.from({length: newest - 1900 + 1}, (_, index) => newest - index)
}
