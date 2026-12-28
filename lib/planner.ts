import { addDays, addWeeks, parseISODate, toISODate } from './dates'
import {
  DAYS_IN_PLAN,
  type Dish,
  type HistoryEntry,
  type PlanDay,
  type WeekPlan,
} from './types'

type Plans = Record<string, WeekPlan>

export interface PlanDayRef {
  weekStart: string
  dayIndex: number
}

export type GenerateResult =
  | { ok: true; dishIds: (string | null)[] }
  | { ok: false; available: number; needed: number }

export function emptyDay(): PlanDay {
  return { dishId: null, cookedDishName: null }
}

export function isCooked(day: PlanDay): boolean {
  return day.cookedDishName !== null
}

export function getDayDate(weekStart: string, dayIndex: number): string {
  return toISODate(addDays(parseISODate(weekStart), dayIndex))
}

/** Días cocinados, del más reciente al más antiguo (RN-28). */
export function getHistory(plans: Plans): HistoryEntry[] {
  const entries: HistoryEntry[] = []
  for (const plan of Object.values(plans)) {
    plan.days.forEach((day, dayIndex) => {
      if (!day.dishId || day.cookedDishName === null) return
      entries.push({
        weekStart: plan.weekStart,
        dayIndex,
        date: getDayDate(plan.weekStart, dayIndex),
        dishId: day.dishId,
        dishName: day.cookedDishName,
      })
    })
  }
  return entries.sort((a, b) => b.date.localeCompare(a.date))
}

/**
 * Platos dentro de la ventana de exclusión (RN-22): los cocinados desde N semanas
 * antes y los asignados en otras semanas que siguen vigentes (la actual o futuras).
 */
export function getExcludedDishIds(
  plans: Plans,
  weekStart: string,
  exclusionWeeks: number,
  currentWeekStart: string,
): Set<string> {
  const from = toISODate(addWeeks(parseISODate(weekStart), -exclusionWeeks))
  const excluded = new Set<string>()
  for (const plan of Object.values(plans)) {
    if (plan.weekStart < from || plan.weekStart > weekStart) continue
    const countsPlanned = plan.weekStart !== weekStart && plan.weekStart >= currentWeekStart
    for (const day of plan.days) {
      if (day.dishId && (countsPlanned || isCooked(day))) excluded.add(day.dishId)
    }
  }
  return excluded
}

export function getCandidates(dishes: Dish[], excluded: Set<string>): Dish[] {
  return dishes.filter((dish) => dish.isActive && !excluded.has(dish.id))
}

export function getNeededDays(includeSaturday: boolean): number {
  return includeSaturday ? DAYS_IN_PLAN : DAYS_IN_PLAN - 1
}

export function missingDishesMessage(available: number, needed: number): string {
  const missing = needed - available
  const lead = missing === 1 ? 'Falta 1 plato' : `Faltan ${missing} platos`
  return `${lead}: tienes ${available} disponibles y necesitas ${needed}.`
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/** Elige platos al azar sin repetir; si no alcanzan, no genera nada (RN-23). */
export function generatePlan(candidates: Dish[], includeSaturday: boolean): GenerateResult {
  const needed = getNeededDays(includeSaturday)
  if (candidates.length < needed) return { ok: false, available: candidates.length, needed }
  const picked = shuffle(candidates).slice(0, needed)
  return {
    ok: true,
    dishIds: Array.from({ length: DAYS_IN_PLAN }, (_, index) => picked[index]?.id ?? null),
  }
}

/** Días no cocinados de la semana actual o siguientes con ese plato (RN-11). */
export function getPendingDays(
  plans: Plans,
  dishId: string,
  currentWeekStart: string,
): PlanDayRef[] {
  return Object.values(plans)
    .filter((plan) => plan.weekStart >= currentWeekStart)
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
    .flatMap((plan) =>
      plan.days.flatMap((day, dayIndex) =>
        day.dishId === dishId && !isCooked(day) ? [{ weekStart: plan.weekStart, dayIndex }] : [],
      ),
    )
}
