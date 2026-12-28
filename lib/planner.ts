import { addDays, parseISODate, toISODate } from './dates'
import { DAYS_IN_PLAN, type Dish, type HistoryEntry } from './types'

export interface GenerateOptions {
  dishes: Dish[]
  history: HistoryEntry[]
  weekKey: string
  exclusionWeeks: number
  includeSaturday: boolean
}

export interface GenerateResult {
  days: (string | null)[]
  /** Platos fuera de la ventana de exclusión antes de generar. */
  availableCount: number
  /** No había suficientes platos fuera de la ventana de exclusión. */
  reusedExcluded: boolean
  /** Hay menos platos que días, así que algún plato se repite. */
  repeatedInWeek: boolean
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/**
 * Platos preparados dentro de la ventana de exclusión: desde N semanas antes
 * del lunes de la semana planificada hasta el final de esa misma semana.
 */
export function getExcludedDishIds(
  history: HistoryEntry[],
  weekKey: string,
  exclusionWeeks: number,
): Set<string> {
  const monday = parseISODate(weekKey)
  const from = toISODate(addDays(monday, -7 * exclusionWeeks))
  const to = toISODate(addDays(monday, DAYS_IN_PLAN - 1))
  const excluded = new Set<string>()
  for (const entry of history) {
    if (entry.date >= from && entry.date <= to) excluded.add(entry.dishId)
  }
  return excluded
}

export function getCandidates(
  dishes: Dish[],
  history: HistoryEntry[],
  weekKey: string,
  exclusionWeeks: number,
): Dish[] {
  const excluded = getExcludedDishIds(history, weekKey, exclusionWeeks)
  return dishes.filter((dish) => !excluded.has(dish.id))
}

export function generatePlan(options: GenerateOptions): GenerateResult {
  const { dishes, history, weekKey, exclusionWeeks, includeSaturday } = options
  const excluded = getExcludedDishIds(history, weekKey, exclusionWeeks)

  const pool = dishes.filter((dish) => !excluded.has(dish.id))
  const excludedDishes = dishes.filter((dish) => excluded.has(dish.id))

  const dayCount = includeSaturday ? DAYS_IN_PLAN : DAYS_IN_PLAN - 1
  const days: (string | null)[] = Array.from({ length: DAYS_IN_PLAN }, () => null)

  const queue = [...shuffle(pool), ...shuffle(excludedDishes)]
  const repeatPool = shuffle(dishes)

  let reusedExcluded = false
  let repeatedInWeek = false

  for (let index = 0; index < dayCount; index += 1) {
    let dish: Dish | undefined = queue[index]

    if (!dish && repeatPool.length > 0) {
      repeatedInWeek = true
      const previousId = index > 0 ? days[index - 1] : null
      dish = repeatPool.find((item) => item.id !== previousId) ?? repeatPool[0]
    }

    if (!dish) continue

    if (excluded.has(dish.id)) reusedExcluded = true
    days[index] = dish.id
  }

  return {
    days,
    availableCount: pool.length,
    reusedExcluded,
    repeatedInWeek,
  }
}
