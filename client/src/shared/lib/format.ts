import type { ISODateTime } from '@/shared/api'

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

const timeFmt = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })
const dayMonthFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' })
const fullFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** «только что», «5 мин», «2 ч», «вчера в 21:40», «12 окт» */
export function formatRelative(iso: ISODateTime, now = new Date()): string {
  const date = new Date(iso)
  const diff = now.getTime() - date.getTime()
  if (diff < MIN) return 'только что'
  if (diff < HOUR) return `${Math.floor(diff / MIN)} мин`
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY)
  if (days === 0) return `${Math.floor(diff / HOUR)} ч`
  if (days === 1) return `вчера в ${timeFmt.format(date)}`
  if (date.getFullYear() === now.getFullYear()) return dayMonthFmt.format(date)
  return fullFmt.format(date)
}

/** Время сообщения: 14:32 */
export function formatTime(iso: ISODateTime): string {
  return timeFmt.format(new Date(iso))
}

/** Короткая метка для списка чатов: 14:32 / вчера / 12 окт */
export function formatShort(iso: ISODateTime, now = new Date()): string {
  const date = new Date(iso)
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY)
  if (days === 0) return timeFmt.format(date)
  if (days === 1) return 'вчера'
  return dayMonthFmt.format(date)
}

/** Разделитель дней в чате: «Сегодня», «Вчера», «12 октября 2026» */
export function formatDay(iso: ISODateTime, now = new Date()): string {
  const date = new Date(iso)
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY)
  if (days === 0) return 'Сегодня'
  if (days === 1) return 'Вчера'
  return fullFmt.format(date)
}

export function isSameDay(a: ISODateTime, b: ISODateTime): boolean {
  return startOfDay(new Date(a)) === startOfDay(new Date(b))
}

/** 1.2 МБ, 248 КБ */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} МБ`
}

/** Инициалы: «Анна Лебедева» → «АЛ» */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] ?? '?').slice(0, 2)
  return letters.toUpperCase()
}

/** Тоны аватаров из Figma — выбираются по хэшу id, чтобы у пользователя всегда был один цвет */
export const AVATAR_TONES = [
  ['#7aa2f7', '#3d59a1'],
  ['#bb9af7', '#9d7cd8'],
  ['#7dcfff', '#2ac3de'],
  ['#9ece6a', '#73daca'],
  ['#ff9e64', '#e0af68'],
  ['#f7768e', '#bb9af7'],
  ['#73daca', '#2ac3de'],
  ['#e0af68', '#ff9e64'],
] as const

export function hashString(value: string): number {
  let h = 0
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0
  return Math.abs(h)
}

export function toneGradient(seed: string): string {
  const [a, b] = AVATAR_TONES[hashString(seed) % AVATAR_TONES.length]
  return `linear-gradient(135deg, ${a}, ${b})`
}

/** Склонение: plural(5, ['друг', 'друга', 'друзей']) */
export function plural(n: number, forms: [string, string, string]): string {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return forms[0]
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return forms[1]
  return forms[2]
}
