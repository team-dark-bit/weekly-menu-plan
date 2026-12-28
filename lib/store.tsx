'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { startOfWeek, toISODate } from './dates'
import { createMockData } from './mock-data'
import { cleanName, normalizeName } from './normalize'
import { emptyDay, getDayDate, getPendingDays, isCooked } from './planner'
import {
  DAYS_IN_PLAN,
  type AppData,
  type Dish,
  type Ingredient,
  type PlanDay,
  type WeekPlan,
} from './types'

/**
 * Store en memoria con datos de muestra: al recargar se vuelve al inicio.
 * Las acciones se corresponden con las operaciones que hará Supabase.
 */

export interface DishInput {
  name: string
  protein: string | null
  /** Los nombres que no existan se crean como ingredientes nuevos (RN-03). */
  ingredientNames: string[]
}

interface AppContextValue {
  data: AppData
  signedIn: boolean
  signIn: () => void
  signOut: () => void
  saveDish: (id: string | null, input: DishInput) => void
  setDishActive: (id: string, isActive: boolean) => void
  addIngredient: (name: string) => void
  renameIngredient: (id: string, name: string) => void
  deleteIngredient: (id: string) => void
  replacePlan: (weekStart: string, dishIds: (string | null)[]) => void
  acceptPlan: (weekStart: string) => void
  setDayDish: (weekStart: string, dayIndex: number, dishId: string | null) => void
  moveDay: (weekStart: string, from: number, to: number) => void
  markCooked: (weekStart: string, dayIndex: number) => void
  unmarkCooked: (weekStart: string, dayIndex: number) => void
  setExclusionWeeks: (weeks: number) => void
}

const AppContext = createContext<AppContextValue | null>(null)

let nextId = 0

/** Id de muestra: crypto.randomUUID no existe al abrir la app por http desde el móvil. */
function createId(): string {
  nextId += 1
  return `new-${nextId}`
}

function withPlan(data: AppData, plan: WeekPlan): AppData {
  return { ...data, plans: { ...data.plans, [plan.weekStart]: plan } }
}

function withDay(plan: WeekPlan, dayIndex: number, day: PlanDay): WeekPlan {
  return { ...plan, days: plan.days.map((item, index) => (index === dayIndex ? day : item)) }
}

function resolveIngredients(ingredients: Ingredient[], names: string[]) {
  const all = [...ingredients]
  const ids = new Set<string>()
  for (const raw of names) {
    const name = cleanName(raw)
    if (!name) continue
    let match = all.find((item) => normalizeName(item.name) === normalizeName(name))
    if (!match) {
      match = { id: createId(), name }
      all.push(match)
    }
    ids.add(match.id)
  }
  return { ingredients: all, ids: [...ids] }
}

export function AppProvider({
  children,
  fallback,
}: {
  children: ReactNode
  fallback: ReactNode
}) {
  const [data, setData] = useState<AppData | null>(null)
  const [signedIn, setSignedIn] = useState(true)

  // Se crea en el cliente porque depende de la fecha de hoy.
  useEffect(() => setData(createMockData()), [])

  const update = useCallback((change: (prev: AppData) => AppData) => {
    setData((prev) => (prev ? change(prev) : prev))
  }, [])

  const actions = useMemo(
    () => ({
      signIn: () => setSignedIn(true),
      signOut: () => setSignedIn(false),

      saveDish: (id: string | null, input: DishInput) =>
        update((prev) => {
          const { ingredients, ids } = resolveIngredients(prev.ingredients, input.ingredientNames)
          const fields = { name: input.name, protein: input.protein, ingredientIds: ids }
          const dishes: Dish[] = id
            ? prev.dishes.map((dish) => (dish.id === id ? { ...dish, ...fields } : dish))
            : [...prev.dishes, { id: createId(), isActive: true, ...fields }]
          return { ...prev, ingredients, dishes }
        }),

      setDishActive: (id: string, isActive: boolean) =>
        update((prev) => {
          let next: AppData = {
            ...prev,
            dishes: prev.dishes.map((dish) => (dish.id === id ? { ...dish, isActive } : dish)),
          }
          if (isActive) return next
          const currentWeek = toISODate(startOfWeek(new Date()))
          for (const ref of getPendingDays(prev.plans, id, currentWeek)) {
            next = withPlan(next, withDay(next.plans[ref.weekStart], ref.dayIndex, emptyDay()))
          }
          return next
        }),

      addIngredient: (name: string) =>
        update((prev) => ({
          ...prev,
          ingredients: resolveIngredients(prev.ingredients, [name]).ingredients,
        })),

      renameIngredient: (id: string, name: string) =>
        update((prev) => ({
          ...prev,
          ingredients: prev.ingredients.map((item) => (item.id === id ? { ...item, name } : item)),
        })),

      deleteIngredient: (id: string) =>
        update((prev) => {
          if (prev.dishes.some((dish) => dish.ingredientIds.includes(id))) return prev
          return { ...prev, ingredients: prev.ingredients.filter((item) => item.id !== id) }
        }),

      replacePlan: (weekStart: string, dishIds: (string | null)[]) =>
        update((prev) => {
          if (prev.plans[weekStart]?.status === 'accepted') return prev
          const days = Array.from({ length: DAYS_IN_PLAN }, (_, index) => ({
            dishId: dishIds[index] ?? null,
            cookedDishName: null,
          }))
          return withPlan(prev, { weekStart, status: 'draft', days })
        }),

      acceptPlan: (weekStart: string) =>
        update((prev) => {
          const plan = prev.plans[weekStart]
          if (!plan?.days.some((day) => day.dishId)) return prev
          return withPlan(prev, { ...plan, status: 'accepted' })
        }),

      setDayDish: (weekStart: string, dayIndex: number, dishId: string | null) =>
        update((prev) => {
          const plan: WeekPlan = prev.plans[weekStart] ?? {
            weekStart,
            status: 'draft',
            days: Array.from({ length: DAYS_IN_PLAN }, emptyDay),
          }
          if (isCooked(plan.days[dayIndex])) return prev
          const repeated = plan.days.some(
            (day, index) => dishId !== null && index !== dayIndex && day.dishId === dishId,
          )
          if (repeated) return prev
          return withPlan(prev, withDay(plan, dayIndex, { dishId, cookedDishName: null }))
        }),

      moveDay: (weekStart: string, from: number, to: number) =>
        update((prev) => {
          const plan = prev.plans[weekStart]
          if (!plan || isCooked(plan.days[from]) || isCooked(plan.days[to])) return prev
          return withPlan(prev, withDay(withDay(plan, from, plan.days[to]), to, plan.days[from]))
        }),

      markCooked: (weekStart: string, dayIndex: number) =>
        update((prev) => {
          const plan = prev.plans[weekStart]
          const dish = prev.dishes.find((item) => item.id === plan?.days[dayIndex].dishId)
          const isFuture = getDayDate(weekStart, dayIndex) > toISODate(new Date())
          if (!plan || !dish || plan.status !== 'accepted' || isFuture) return prev
          return withPlan(
            prev,
            withDay(plan, dayIndex, { dishId: dish.id, cookedDishName: dish.name }),
          )
        }),

      unmarkCooked: (weekStart: string, dayIndex: number) =>
        update((prev) => {
          const plan = prev.plans[weekStart]
          if (!plan) return prev
          const { dishId } = plan.days[dayIndex]
          return withPlan(prev, withDay(plan, dayIndex, { dishId, cookedDishName: null }))
        }),

      setExclusionWeeks: (exclusionWeeks: number) =>
        update((prev) => ({ ...prev, settings: { exclusionWeeks } })),
    }),
    [update],
  )

  const value = useMemo(
    () => (data ? { data, signedIn, ...actions } : null),
    [data, signedIn, actions],
  )

  if (!value) return fallback
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp debe usarse dentro de AppProvider')
  return context
}
