import { toISODate } from './dates'
import { normalizeName } from './normalize'
import { getDayDate, isCooked } from './planner'
import type { AppData, LevelChange, Product, StockLevel, WeekPlan } from './types'

/** Reglas de Compras y Despensa: docs/v2/reglas-despensa-compras.md. */

export type ShoppingTarget =
  | { kind: 'week'; weekStart: string; ingredientId: string }
  | { kind: 'product'; id: string }
  | { kind: 'manual'; id: string }

export interface WeekLine {
  ingredientId: string
  name: string
  dishCount: number
  done: boolean
  note: string | null
}

/** Ingrediente ya marcado que ahora usan más platos de esa semana (RN-60). */
export interface Shortfall {
  weekStart: string
  ingredientId: string
  dishCount: number
}

export type ProductStatus = 'none' | 'pending' | 'done' | 'skipped'

export const LEVELS: { value: StockLevel; label: string; shortLabel: string }[] = [
  { value: 'in', label: 'Hay', shortLabel: 'Hay' },
  { value: 'low', label: 'Queda poco', shortLabel: 'Poco' },
  { value: 'out', label: 'No hay', shortLabel: 'No hay' },
]

export function levelLabel(level: StockLevel): string {
  return LEVELS.find((item) => item.value === level)?.label ?? ''
}

/** Semanas aceptadas, de la actual en adelante. */
export function getAcceptedPlans(data: AppData, currentWeek: string): WeekPlan[] {
  return Object.values(data.plans)
    .filter((plan) => plan.status === 'accepted' && plan.weekStart >= currentWeek)
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
}

/** Número de platos del plan que usan cada ingrediente. */
function countUsage(
  data: AppData,
  plan: WeekPlan,
  includes: (dayIndex: number) => boolean = () => true,
): Map<string, number> {
  const usage = new Map<string, number>()
  plan.days.forEach((day, dayIndex) => {
    if (!day.dishId || !includes(dayIndex)) return
    const dish = data.dishes.find((item) => item.id === day.dishId)
    for (const id of dish?.ingredientIds ?? []) usage.set(id, (usage.get(id) ?? 0) + 1)
  })
  return usage
}

/** Los días que cuentan para comprar: de hoy en adelante y sin cocinar (RN-51). */
export function isDayToBuy(plan: WeekPlan, dayIndex: number, today: string): boolean {
  return !isCooked(plan.days[dayIndex]) && getDayDate(plan.weekStart, dayIndex) >= today
}

/** Lista de una semana aceptada: lo pendiente sigue al plan y lo marcado se conserva (RN-49). */
export function getWeekLines(data: AppData, plan: WeekPlan, today: string): WeekLine[] {
  const total = countUsage(data, plan)
  const remaining = countUsage(data, plan, (index) => isDayToBuy(plan, index, today))
  const marks = new Map(
    data.weekMarks
      .filter((mark) => mark.weekStart === plan.weekStart)
      .map((mark) => [mark.ingredientId, mark]),
  )
  return data.ingredients
    .filter((item) => remaining.has(item.id) || marks.has(item.id))
    .map((item) => {
      const mark = marks.get(item.id)
      const totalCount = total.get(item.id) ?? 0
      let note: string | null = null
      if (mark && totalCount === 0) note = 'Ya no está en el plan'
      else if (mark && totalCount > mark.dishCount) note = `Ahora en ${totalCount} platos`
      return {
        ingredientId: item.id,
        name: item.name,
        dishCount: remaining.get(item.id) ?? totalCount,
        done: Boolean(mark),
        note,
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
}

/** Ingredientes que ya salen en alguna semana: sus productos no se repiten (RN-58). */
export function getCoveredIngredients(
  data: AppData,
  currentWeek: string,
  today: string,
): Set<string> {
  return new Set(
    getAcceptedPlans(data, currentWeek).flatMap((plan) =>
      getWeekLines(data, plan, today).map((line) => line.ingredientId),
    ),
  )
}

export function getProductStatus(product: Product, currentWeek: string): ProductStatus {
  if (product.shopping?.week === currentWeek) return product.shopping.status
  return product.level === 'in' ? 'none' : 'pending'
}

/** Dónde está en Compras un producto que se acaba; null si no está (RN-59). */
export function getShoppingPlace(
  data: AppData,
  product: Product,
  currentWeek: string,
  today: string,
): string | null {
  if (product.level === 'in') return null
  const lines = getAcceptedPlans(data, currentWeek).flatMap((plan) =>
    getWeekLines(data, plan, today).filter((line) => line.ingredientId === product.ingredientId),
  )
  if (lines.some((line) => !line.done)) return 'Ya está en Compras: lo pide un plan aceptado'
  if (lines.length > 0) return 'Listo en Compras'
  const status = getProductStatus(product, currentWeek)
  if (status === 'pending') return 'Ya está en Compras'
  return status === 'done' ? 'Listo en Compras' : null
}

/** Al bajar el nivel se pregunta, salvo que el producto ya esté en Compras (RN-59). */
export function shouldAskToBuy(
  data: AppData,
  product: Product,
  level: StockLevel,
  currentWeek: string,
  today = toISODate(new Date()),
): boolean {
  if (level === 'in' || level === product.level) return false
  const status = getProductStatus(product, currentWeek)
  if (status === 'pending' || status === 'done') return false
  return !(
    product.ingredientId && getCoveredIngredients(data, currentWeek, today).has(product.ingredientId)
  )
}

/** Un producto apartado que vuelve a haber deja de estar apartado. */
export function applyLevel(product: Product, level: StockLevel): Product {
  const clearSkip = level === 'in' && product.shopping?.status === 'skipped'
  return { ...product, level, shopping: clearSkip ? null : product.shopping }
}

/** Enlaza los productos sueltos con el ingrediente del mismo nombre (RN-43c). */
export function linkProducts(data: AppData): AppData {
  const taken = new Set(data.products.map((item) => item.ingredientId))
  let changed = false
  const products = data.products.map((product) => {
    if (product.ingredientId) return product
    const match = data.ingredients.find(
      (item) => !taken.has(item.id) && normalizeName(item.name) === normalizeName(product.name),
    )
    if (!match) return product
    changed = true
    taken.add(match.id)
    return { ...product, ingredientId: match.id }
  })
  return changed ? { ...data, products } : data
}

/** Producto de la despensa al que corresponde una línea, si lo hay. */
export function getTargetProduct(data: AppData, target: ShoppingTarget): Product | undefined {
  if (target.kind === 'week') {
    return data.products.find((item) => item.ingredientId === target.ingredientId)
  }
  return target.kind === 'product' ? data.products.find((item) => item.id === target.id) : undefined
}

function isMark(mark: { weekStart: string; ingredientId: string }, other: typeof mark): boolean {
  return mark.weekStart === other.weekStart && mark.ingredientId === other.ingredientId
}

export function checkItem(data: AppData, target: ShoppingTarget, currentWeek: string): AppData {
  if (target.kind === 'manual') {
    return {
      ...data,
      manualItems: data.manualItems.map((item) =>
        item.id === target.id ? { ...item, doneWeek: currentWeek } : item,
      ),
    }
  }
  if (target.kind === 'product') {
    return {
      ...data,
      products: data.products.map((item) =>
        item.id === target.id
          ? { ...item, shopping: { status: 'done', week: currentWeek, levelChange: null } }
          : item,
      ),
    }
  }
  const { weekStart, ingredientId } = target
  const plan = data.plans[weekStart]
  if (!plan || data.weekMarks.some((mark) => isMark(mark, target))) return data
  const dishCount = countUsage(data, plan).get(ingredientId) ?? 0
  return {
    ...data,
    weekMarks: [...data.weekMarks, { weekStart, ingredientId, dishCount, levelChange: null }],
  }
}

/** Al desmarcar se recupera el nivel anterior si nadie lo ha cambiado después (RN-53c). */
export function uncheckItem(data: AppData, target: ShoppingTarget): AppData {
  if (target.kind === 'manual') {
    return {
      ...data,
      manualItems: data.manualItems.map((item) =>
        item.id === target.id ? { ...item, doneWeek: null } : item,
      ),
    }
  }
  const product = getTargetProduct(data, target)
  const change =
    target.kind === 'week'
      ? data.weekMarks.find((mark) => isMark(mark, target))?.levelChange
      : product?.shopping?.levelChange
  const restored = product && change && product.level === change.to ? change.from : product?.level
  return {
    ...data,
    weekMarks:
      target.kind === 'week'
        ? data.weekMarks.filter((mark) => !isMark(mark, target))
        : data.weekMarks,
    products: data.products.map((item) =>
      item.id === product?.id
        ? {
            ...item,
            level: restored ?? item.level,
            shopping: target.kind === 'product' ? null : item.shopping,
          }
        : item,
    ),
  }
}

export function setLevelOnCheck(
  data: AppData,
  target: ShoppingTarget,
  level: StockLevel,
): AppData {
  const product = getTargetProduct(data, target)
  if (!product || product.level === level) return data
  const levelChange: LevelChange = { from: product.level, to: level }
  return {
    ...data,
    weekMarks: data.weekMarks.map((mark) =>
      target.kind === 'week' && isMark(mark, target) ? { ...mark, levelChange } : mark,
    ),
    products: data.products.map((item) => {
      if (item.id !== product.id) return item
      const next = applyLevel(item, level)
      return target.kind === 'product' && next.shopping
        ? { ...next, shopping: { ...next.shopping, levelChange } }
        : next
    }),
  }
}

/** Compara antes y después de un cambio; mover platos no altera el número (RN-49f, RN-60d). */
export function findShortfalls(before: AppData, after: AppData, currentWeek: string): Shortfall[] {
  if (before.plans === after.plans && before.dishes === after.dishes) return []
  return getAcceptedPlans(after, currentWeek).flatMap((plan) => {
    const previous = before.plans[plan.weekStart]
    const usedBefore = previous ? countUsage(before, previous) : new Map<string, number>()
    const usedAfter = countUsage(after, plan)
    return after.weekMarks.flatMap(({ weekStart, ingredientId, dishCount: enoughFor }) => {
      if (weekStart !== plan.weekStart) return []
      const dishCount = usedAfter.get(ingredientId) ?? 0
      const grew = dishCount > (usedBefore.get(ingredientId) ?? 0)
      return grew && dishCount > enoughFor ? [{ weekStart, ingredientId, dishCount }] : []
    })
  })
}

export function resolveShortfalls(
  data: AppData,
  shortfalls: Shortfall[],
  backToList: Shortfall[],
): AppData {
  return {
    ...data,
    weekMarks: data.weekMarks
      .filter((mark) => !backToList.some((item) => isMark(mark, item)))
      .map((mark) => {
        const match = shortfalls.find((item) => isMark(mark, item))
        return match ? { ...mark, dishCount: match.dishCount } : mark
      }),
  }
}

export interface DishEditImpact {
  weekStart: string
  entering: string[]
  leaving: string[]
}

/** Semanas aceptadas que cambian al guardar un plato con otros ingredientes (RN-49g). */
export function getDishEditImpact(
  data: AppData,
  dishId: string,
  ingredientNames: string[],
  currentWeek: string,
  today: string,
): DishEditImpact[] {
  const dish = data.dishes.find((item) => item.id === dishId)
  if (!dish) return []
  const nextNames = new Set(ingredientNames.map(normalizeName))
  const current = data.ingredients.filter((item) => dish.ingredientIds.includes(item.id))
  const currentNames = new Set(current.map((item) => normalizeName(item.name)))
  const added = ingredientNames.filter((name) => !currentNames.has(normalizeName(name)))
  const removed = current.filter((item) => !nextNames.has(normalizeName(item.name)))
  if (added.length === 0 && removed.length === 0) return []

  return getAcceptedPlans(data, currentWeek)
    .filter((plan) =>
      plan.days.some((day, index) => day.dishId === dishId && isDayToBuy(plan, index, today)),
    )
    .map((plan) => {
      const lines = getWeekLines(data, plan, today)
      const inList = new Set(lines.map((line) => normalizeName(line.name)))
      return {
        weekStart: plan.weekStart,
        entering: added.filter((name) => !inList.has(normalizeName(name))),
        leaving: removed
          .filter((item) =>
            lines.some(
              (line) => line.ingredientId === item.id && !line.done && line.dishCount === 1,
            ),
          )
          .map((item) => item.name),
      }
    })
}
