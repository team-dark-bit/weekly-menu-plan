'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { startOfWeek, toISODate } from './dates'
import { createId } from './id'
import { cleanName, normalizeName } from './normalize'
import { emptyDay, getDayDate, getPendingDays, isCooked } from './planner'
import * as repository from './repository'
import {
  DAYS_IN_PLAN,
  type AppData,
  type Dish,
  type Ingredient,
  type PlanDay,
  type WeekPlan,
} from './types'

/**
 * Estado de la app. Cada acción se ve al instante y se guarda después en Supabase,
 * en orden. Si un guardado falla, se vuelve a lo último guardado y se avisa.
 */

export interface DishInput {
  name: string
  protein: string | null
  /** Los nombres que no existan se crean como ingredientes nuevos (RN-03). */
  ingredientNames: string[]
}

interface AppContextValue {
  data: AppData
  /** Aviso del último guardado fallido. */
  saveError: string | null
  dismissSaveError: () => void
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

interface Change {
  next: AppData
  persist: () => Promise<void>
}

const UNIQUE_VIOLATION = '23505'

const AppContext = createContext<AppContextValue | null>(null)

function withPlan(data: AppData, plan: WeekPlan): AppData {
  return { ...data, plans: { ...data.plans, [plan.weekStart]: plan } }
}

function withDay(plan: WeekPlan, dayIndex: number, day: PlanDay): WeekPlan {
  return { ...plan, days: plan.days.map((item, index) => (index === dayIndex ? day : item)) }
}

/** Cambia unos días del plan y los guarda juntos. */
function changeDays(data: AppData, plan: WeekPlan, changes: repository.PlanDayChange[]): Change {
  const { weekStart } = plan
  const isNew = !data.plans[weekStart]
  const nextPlan = changes.reduce((acc, { dayIndex, day }) => withDay(acc, dayIndex, day), plan)
  return {
    next: withPlan(data, nextPlan),
    persist: async () => {
      if (isNew) await repository.ensurePlan(weekStart)
      await repository.saveDays(weekStart, changes)
    },
  }
}

/** Busca los ingredientes por nombre y prepara los que no existan. */
function resolveIngredients(ingredients: Ingredient[], names: string[]) {
  const created: Ingredient[] = []
  const ids = new Set<string>()
  for (const raw of names) {
    const name = cleanName(raw)
    if (!name) continue
    let match = [...ingredients, ...created].find(
      (item) => normalizeName(item.name) === normalizeName(name),
    )
    if (!match) {
      match = { id: createId(), name }
      created.push(match)
    }
    ids.add(match.id)
  }
  return { created, ids: [...ids] }
}

function saveErrorMessage(error: unknown): string {
  const code = (error as { code?: string } | null)?.code
  return code === UNIQUE_VIOLATION
    ? 'No se ha guardado el último cambio: ya existía en otro dispositivo.'
    : 'No se ha guardado el último cambio. Revisa la conexión y repítelo.'
}

export function AppProvider({
  children,
  fallback,
  renderError,
}: {
  children: ReactNode
  fallback: ReactNode
  renderError: (retry: () => void) => ReactNode
}) {
  const [data, setData] = useState<AppData | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  /** Lo que se ve en pantalla. */
  const currentRef = useRef<AppData | null>(null)
  /** Lo último que se sabe guardado en Supabase. */
  const savedRef = useRef<AppData | null>(null)
  const queueRef = useRef<Promise<void>>(Promise.resolve())
  const pendingRef = useRef(0)
  /** Cambia con cada acción o fallo; descarta cargas y guardados que ya no valen. */
  const versionRef = useRef(0)
  const epochRef = useRef(0)

  const show = useCallback((next: AppData) => {
    currentRef.current = next
    setData(next)
  }, [])

  const reload = useCallback(async () => {
    const version = versionRef.current
    try {
      const loaded = await repository.loadData()
      // Si se ha cambiado algo mientras cargaba, esa copia ya es antigua.
      if (version !== versionRef.current || pendingRef.current > 0) return
      savedRef.current = loaded
      show(loaded)
      setLoadFailed(false)
    } catch {
      // Con datos en pantalla se sigue con ellos; si no, se ofrece reintentar.
      if (!currentRef.current) setLoadFailed(true)
    }
  }, [show])

  useEffect(() => {
    void reload()
    // Al volver a la app puede haber cambios hechos en otro dispositivo.
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && pendingRef.current === 0) void reload()
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [reload])

  /** Aplica el cambio en pantalla y lo pone en cola; null significa «sin cambios». */
  const apply = useCallback(
    (action: (prev: AppData) => Change | null) => {
      const change = currentRef.current && action(currentRef.current)
      if (!change) return
      const epoch = epochRef.current
      versionRef.current += 1
      pendingRef.current += 1
      show(change.next)

      queueRef.current = queueRef.current.then(async () => {
        let failed = false
        try {
          // Tras un fallo se descarta lo que estaba en cola, porque partía de ese cambio.
          if (epoch === epochRef.current) {
            await change.persist()
            savedRef.current = change.next
          }
        } catch (error) {
          failed = true
          epochRef.current += 1
          versionRef.current += 1
          if (savedRef.current) show(savedRef.current)
          setSaveError(saveErrorMessage(error))
        } finally {
          pendingRef.current -= 1
        }
        // Un guardado en varios pasos puede haber quedado a medias.
        if (failed) await reload()
      })
    },
    [reload, show],
  )

  const actions = useMemo(
    () => ({
      dismissSaveError: () => setSaveError(null),

      saveDish: (id: string | null, input: DishInput) =>
        apply((prev) => {
          const existing = prev.dishes.find((item) => item.id === id)
          const { created, ids } = resolveIngredients(prev.ingredients, input.ingredientNames)
          const dish: Dish = {
            id: existing?.id ?? createId(),
            isActive: existing?.isActive ?? true,
            name: input.name,
            protein: input.protein,
            ingredientIds: ids,
          }
          return {
            next: {
              ...prev,
              ingredients: [...prev.ingredients, ...created],
              dishes: existing
                ? prev.dishes.map((item) => (item.id === dish.id ? dish : item))
                : [...prev.dishes, dish],
            },
            persist: async () => {
              await repository.insertIngredients(created)
              await repository.saveDish(dish, existing?.ingredientIds ?? [])
            },
          }
        }),

      setDishActive: (id: string, isActive: boolean) =>
        apply((prev) => {
          const currentWeek = toISODate(startOfWeek(new Date()))
          let next: AppData = {
            ...prev,
            dishes: prev.dishes.map((dish) => (dish.id === id ? { ...dish, isActive } : dish)),
          }
          if (!isActive) {
            for (const ref of getPendingDays(prev.plans, id, currentWeek)) {
              next = withPlan(next, withDay(next.plans[ref.weekStart], ref.dayIndex, emptyDay()))
            }
          }
          return {
            next,
            persist: async () => {
              if (!isActive) await repository.clearPendingDays(id, currentWeek)
              await repository.setDishActive(id, isActive)
            },
          }
        }),

      addIngredient: (name: string) =>
        apply((prev) => {
          const { created } = resolveIngredients(prev.ingredients, [name])
          if (created.length === 0) return null
          return {
            next: { ...prev, ingredients: [...prev.ingredients, ...created] },
            persist: () => repository.insertIngredients(created),
          }
        }),

      renameIngredient: (id: string, name: string) =>
        apply((prev) => ({
          next: {
            ...prev,
            ingredients: prev.ingredients.map((item) =>
              item.id === id ? { ...item, name } : item,
            ),
          },
          persist: () => repository.renameIngredient(id, name),
        })),

      deleteIngredient: (id: string) =>
        apply((prev) => {
          if (prev.dishes.some((dish) => dish.ingredientIds.includes(id))) return null
          return {
            next: { ...prev, ingredients: prev.ingredients.filter((item) => item.id !== id) },
            persist: () => repository.deleteIngredient(id),
          }
        }),

      replacePlan: (weekStart: string, dishIds: (string | null)[]) =>
        apply((prev) => {
          const plan = prev.plans[weekStart] ?? emptyPlan(weekStart)
          if (plan.status === 'accepted') return null
          return changeDays(
            prev,
            plan,
            plan.days.map((_, dayIndex) => ({
              dayIndex,
              day: { dishId: dishIds[dayIndex] ?? null, cookedDishName: null },
            })),
          )
        }),

      acceptPlan: (weekStart: string) =>
        apply((prev) => {
          const plan = prev.plans[weekStart]
          if (!plan?.days.some((day) => day.dishId)) return null
          return {
            next: withPlan(prev, { ...plan, status: 'accepted' }),
            persist: () => repository.acceptPlan(weekStart),
          }
        }),

      setDayDish: (weekStart: string, dayIndex: number, dishId: string | null) =>
        apply((prev) => {
          const plan = prev.plans[weekStart] ?? emptyPlan(weekStart)
          if (isCooked(plan.days[dayIndex])) return null
          const repeated = plan.days.some(
            (day, index) => dishId !== null && index !== dayIndex && day.dishId === dishId,
          )
          if (repeated) return null
          return changeDays(prev, plan, [{ dayIndex, day: { dishId, cookedDishName: null } }])
        }),

      moveDay: (weekStart: string, from: number, to: number) =>
        apply((prev) => {
          const plan = prev.plans[weekStart]
          if (!plan || isCooked(plan.days[from]) || isCooked(plan.days[to])) return null
          return changeDays(prev, plan, [
            { dayIndex: from, day: plan.days[to] },
            { dayIndex: to, day: plan.days[from] },
          ])
        }),

      markCooked: (weekStart: string, dayIndex: number) =>
        apply((prev) => {
          const plan = prev.plans[weekStart]
          const dish = prev.dishes.find((item) => item.id === plan?.days[dayIndex].dishId)
          const isFuture = getDayDate(weekStart, dayIndex) > toISODate(new Date())
          if (!plan || !dish || plan.status !== 'accepted' || isFuture) return null
          return changeDays(prev, plan, [
            { dayIndex, day: { dishId: dish.id, cookedDishName: dish.name } },
          ])
        }),

      unmarkCooked: (weekStart: string, dayIndex: number) =>
        apply((prev) => {
          const plan = prev.plans[weekStart]
          if (!plan) return null
          const { dishId } = plan.days[dayIndex]
          return changeDays(prev, plan, [{ dayIndex, day: { dishId, cookedDishName: null } }])
        }),

      setExclusionWeeks: (exclusionWeeks: number) =>
        apply((prev) => ({
          next: { ...prev, settings: { exclusionWeeks } },
          persist: () => repository.saveExclusionWeeks(exclusionWeeks),
        })),
    }),
    [apply],
  )

  const value = useMemo(
    () => (data ? { data, saveError, ...actions } : null),
    [data, saveError, actions],
  )

  if (value) return <AppContext.Provider value={value}>{children}</AppContext.Provider>
  if (loadFailed) {
    return renderError(() => {
      setLoadFailed(false)
      void reload()
    })
  }
  return fallback
}

function emptyPlan(weekStart: string): WeekPlan {
  return {
    weekStart,
    status: 'draft',
    days: Array.from({ length: DAYS_IN_PLAN }, emptyDay),
  }
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp debe usarse dentro de AppProvider')
  return context
}
