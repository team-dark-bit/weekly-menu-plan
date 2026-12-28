export const DAY_NAMES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'] as const
export const DAY_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const

export function toISODate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseISODate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  next.setDate(next.getDate() + days)
  return next
}

export function addWeeks(date: Date, weeks: number): Date {
  return addDays(date, weeks * 7)
}

/** Devuelve el lunes de la semana a la que pertenece la fecha. */
export function startOfWeek(date: Date): Date {
  const day = startOfDay(date)
  const offset = (day.getDay() + 6) % 7
  return addDays(day, -offset)
}

/** La clave de semana es la fecha ISO del lunes (yyyy-mm-dd). */
export function getWeekKey(date: Date): string {
  return toISODate(startOfWeek(date))
}

/** Devuelve las fechas de lunes a sábado de una semana. */
export function getWeekDates(weekKey: string): Date[] {
  const monday = parseISODate(weekKey)
  return Array.from({ length: 6 }, (_, index) => addDays(monday, index))
}

export function daysBetween(from: Date, to: Date): number {
  const ms = startOfDay(to).getTime() - startOfDay(from).getTime()
  return Math.round(ms / 86_400_000)
}

const dayMonthFormatter = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })
const monthFormatter = new Intl.DateTimeFormat('es-ES', { month: 'short' })
const longDateFormatter = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

function clean(text: string): string {
  return text.replace(/\./g, '').replace(/\s+/g, ' ').trim()
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function formatDayMonth(date: Date): string {
  return clean(dayMonthFormatter.format(date))
}

export function formatLongDate(date: Date): string {
  return capitalize(clean(longDateFormatter.format(date)))
}

export function formatWeekRange(weekKey: string): string {
  const dates = getWeekDates(weekKey)
  const start = dates[0]
  const end = dates[5]
  if (start.getFullYear() !== end.getFullYear()) {
    return `${formatDayMonth(start)} ${start.getFullYear()} – ${formatDayMonth(end)} ${end.getFullYear()}`
  }
  if (start.getMonth() !== end.getMonth()) {
    return `${formatDayMonth(start)} – ${formatDayMonth(end)}`
  }
  return `${start.getDate()} – ${end.getDate()} ${clean(monthFormatter.format(end))}`
}

function spansTwoMonths(start: Date, end: Date): boolean {
  return start.getMonth() !== end.getMonth() || start.getFullYear() !== end.getFullYear()
}

/** Rango compacto para botones: «22 – 27 dic» o «29 dic – 3 ene», sin año. */
export function formatWeekRangeShort(weekKey: string): string {
  const dates = getWeekDates(weekKey)
  const start = dates[0]
  const end = dates[5]
  if (spansTwoMonths(start, end)) {
    return `${formatDayMonth(start)} – ${formatDayMonth(end)}`
  }
  return `${start.getDate()} – ${end.getDate()} ${clean(monthFormatter.format(end))}`
}

/** Frase para textos: «del 22 al 27 dic» o «del 29 dic al 3 ene». */
export function formatWeekRangePhrase(weekKey: string): string {
  const dates = getWeekDates(weekKey)
  const start = dates[0]
  const end = dates[5]
  if (spansTwoMonths(start, end)) {
    return `del ${formatDayMonth(start)} al ${formatDayMonth(end)}`
  }
  return `del ${start.getDate()} al ${end.getDate()} ${clean(monthFormatter.format(end))}`
}

/** Etiqueta corta para "última vez preparado": Hoy, Ayer, Hace N días o fecha. */
export function relativeDayLabel(iso: string, today: Date): string {
  const date = parseISODate(iso)
  const diff = daysBetween(date, today)
  if (diff === 0) return 'Hoy'
  if (diff === 1) return 'Ayer'
  if (diff > 1 && diff < 7) return `Hace ${diff} días`
  const sameYear = date.getFullYear() === today.getFullYear()
  return sameYear ? formatDayMonth(date) : `${formatDayMonth(date)} ${date.getFullYear()}`
}

/** Cabecera de grupo en el historial: Hoy, Ayer o fecha larga. */
export function formatHistoryDate(iso: string, today: Date): string {
  const date = parseISODate(iso)
  const diff = daysBetween(date, today)
  if (diff === 0) return 'Hoy'
  if (diff === 1) return 'Ayer'
  const sameYear = date.getFullYear() === today.getFullYear()
  return sameYear ? formatLongDate(date) : `${formatLongDate(date)} de ${date.getFullYear()}`
}
