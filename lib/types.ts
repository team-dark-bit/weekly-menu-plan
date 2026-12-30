export interface Ingredient {
  id: string
  name: string
}

export interface Protein {
  id: string
  name: string
}

export interface Dish {
  id: string
  name: string
  /** Opcional, una como máximo (RN-07). */
  proteinId: string | null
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
  /** Fecha y hora de la última copia guardada, desde cualquier dispositivo (RN-62). */
  lastBackupAt: string | null
}

/** Copia de seguridad, tal como la arma wmp_export_backup. */
export interface Backup {
  app: string
  version: number
  fecha: string
  tablas: Record<string, unknown[]>
}

/** Nivel de un producto en casa (RN-40). */
export type StockLevel = 'in' | 'low' | 'out'

export interface Category {
  id: string
  name: string
  /** Cocina es fija: tiene su propia vista en Compras (RN-38b). */
  isKitchen: boolean
}

/** Cambio de nivel hecho al marcar una línea; permite deshacerlo (RN-53c). */
export interface LevelChange {
  from: StockLevel
  to: StockLevel
}

export interface Product {
  id: string
  name: string
  categoryId: string
  level: StockLevel
  /** Ingrediente con el mismo nombre, si lo hay (RN-43c). */
  ingredientId: string | null
  /**
   * Situación en Compras durante la semana indicada (su lunes). Al terminar esa
   * semana deja de valer (RN-54b, RN-55). Sin ella, un producto que se acaba
   * está pendiente de comprar.
   */
  shopping: { status: 'done' | 'skipped'; week: string; levelChange: LevelChange | null } | null
}

/** Ingrediente marcado como «ya lo tengo» en una semana aceptada (RN-50). */
export interface WeekMark {
  weekStart: string
  ingredientId: string
  /** Platos de la semana para los que alcanza lo que se tiene (RN-60). */
  dishCount: number
  levelChange: LevelChange | null
}

export type ShoppingSection = 'kitchen' | 'home'

export interface ManualItem {
  id: string
  name: string
  section: ShoppingSection
  /** Lunes de la semana en que se marcó; null si está pendiente. */
  doneWeek: string | null
}

export interface AppData {
  ingredients: Ingredient[]
  proteins: Protein[]
  dishes: Dish[]
  /** Una semana sin plan no tiene entrada. */
  plans: Record<string, WeekPlan>
  settings: Settings
  categories: Category[]
  products: Product[]
  weekMarks: WeekMark[]
  manualItems: ManualItem[]
}

export const DAYS_IN_PLAN = 6
export const MIN_EXCLUSION_WEEKS = 1
export const MAX_EXCLUSION_WEEKS = 4
export const DEFAULT_EXCLUSION_WEEKS = 2
