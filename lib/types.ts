export type MeatType = 'ninguna' | 'pollo' | 'res' | 'cerdo' | 'pescado' | 'mixto'

export const MEAT_TYPES: MeatType[] = ['ninguna', 'pollo', 'res', 'cerdo', 'pescado', 'mixto']

export const MEAT_LABELS: Record<MeatType, string> = {
  ninguna: 'Sin carne',
  pollo: 'Pollo',
  res: 'Res',
  cerdo: 'Cerdo',
  pescado: 'Pescado',
  mixto: 'Mixto',
}

export interface Dish {
  id: string
  name: string
  meat: MeatType
  ingredients: string[]
  createdAt: string
}

export interface HistoryEntry {
  id: string
  dishId: string
  dishName: string
  /** Fecha local en formato yyyy-mm-dd */
  date: string
  weekKey: string
  dayIndex: number
}

export interface WeekPlan {
  weekKey: string
  /** Índice 0 = lunes … 5 = sábado. Cada posición guarda un id de plato o null. */
  days: (string | null)[]
  cooked: boolean[]
}

export interface Settings {
  exclusionWeeks: number
}

export interface AppData {
  dishes: Dish[]
  plans: Record<string, WeekPlan>
  history: HistoryEntry[]
  settings: Settings
}

export const DAYS_IN_PLAN = 6
export const MIN_EXCLUSION_WEEKS = 1
export const MAX_EXCLUSION_WEEKS = 4
export const DEFAULT_EXCLUSION_WEEKS = 2
