export interface Ingredient {
  id: string
  name: string
}

export interface Dish {
  id: string
  name: string
  /** Texto libre opcional (RN-07). */
  protein: string | null
  ingredientIds: string[]
  isActive: boolean
}

export interface PlanDay {
  dishId: string | null
  /** Copia del nombre al cocinarlo (RN-27). Si tiene valor, el día está cocinado. */
  cookedDishName: string | null
}

export type PlanStatus = 'draft' | 'accepted'

export interface WeekPlan {
  /** Fecha del lunes en formato yyyy-mm-dd (RN-13). */
  weekStart: string
  status: PlanStatus
  /** Índice 0 = lunes … 5 = sábado. */
  days: PlanDay[]
}

/** Día cocinado: se deriva de los planes, no se guarda aparte (RN-28). */
export interface HistoryEntry {
  weekStart: string
  dayIndex: number
  date: string
  dishId: string
  dishName: string
}

export interface Settings {
  exclusionWeeks: number
}

export interface AppData {
  ingredients: Ingredient[]
  dishes: Dish[]
  /** Una semana sin plan no tiene entrada. */
  plans: Record<string, WeekPlan>
  settings: Settings
}

export const DAYS_IN_PLAN = 6
export const MIN_EXCLUSION_WEEKS = 1
export const MAX_EXCLUSION_WEEKS = 4
export const DEFAULT_EXCLUSION_WEEKS = 2
