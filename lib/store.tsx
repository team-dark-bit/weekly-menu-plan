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
import { getWeekDates, startOfDay, toISODate } from './dates'
import { createSeedData } from './seed'
import {
  DAYS_IN_PLAN,
  DEFAULT_EXCLUSION_WEEKS,
  MAX_EXCLUSION_WEEKS,
  MEAT_TYPES,
  MIN_EXCLUSION_WEEKS,
  type AppData,
  type Dish,
  type HistoryEntry,
  type MeatType,
  type WeekPlan,
} from './types'

const STORAGE_KEY = 'menu-semanal:v1'

export interface DishInput {
  name: string
  meat: MeatType
  ingredients: string[]
}

interface AppContextValue {
  data: AppData | null
  addDish: (input: DishInput) => void
  updateDish: (id: string, input: DishInput) => void
  deleteDish: (id: string) => void
  setPlan: (weekKey: string, days: (string | null)[]) => void
  setDayDish: (weekKey: string, dayIndex: number, dishId: string | null) => void
  markCooked: (weekKey: string, dayIndex: number) => void
  unmarkCooked: (weekKey: string, dayIndex: number) => void
  deleteHistoryEntry: (id: string) => void
  clearHistory: () => void
  setExclusionWeeks: (weeks: number) => void
  resetData: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function clampWeeks(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_EXCLUSION_WEEKS
  return Math.min(MAX_EXCLUSION_WEEKS, Math.max(MIN_EXCLUSION_WEEKS, Math.round(value)))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sanitizeDish(raw: unknown): Dish | null {
  if (!isRecord(raw)) return null
  const { id, name, meat, ingredients, createdAt } = raw
  if (typeof id !== 'string' || typeof name !== 'string' || !name.trim()) return null
  return {
    id,
    name,
    meat: MEAT_TYPES.includes(meat as MeatType) ? (meat as MeatType) : 'ninguna',
    ingredients: Array.isArray(ingredients)
      ? ingredients.filter((item): item is string => typeof item === 'string')
      : [],
    createdAt: typeof createdAt === 'string' ? createdAt : new Date().toISOString(),
  }
}

function sanitizePlan(weekKey: string, raw: unknown): WeekPlan | null {
  if (!isRecord(raw)) return null
  const daysRaw = Array.isArray(raw.days) ? raw.days : []
  const cookedRaw = Array.isArray(raw.cooked) ? raw.cooked : []
  return {
    weekKey,
    days: Array.from({ length: DAYS_IN_PLAN }, (_, index) =>
      typeof daysRaw[index] === 'string' ? (daysRaw[index] as string) : null,
    ),
    cooked: Array.from({ length: DAYS_IN_PLAN }, (_, index) => cookedRaw[index] === true),
  }
}

function sanitizeHistoryEntry(raw: unknown): HistoryEntry | null {
  if (!isRecord(raw)) return null
  const { id, dishId, dishName, date, weekKey, dayIndex } = raw
  if (
    typeof id !== 'string' ||
    typeof dishId !== 'string' ||
    typeof dishName !== 'string' ||
    typeof date !== 'string' ||
    typeof weekKey !== 'string' ||
    typeof dayIndex !== 'number'
  ) {
    return null
  }
  return { id, dishId, dishName, date, weekKey, dayIndex }
}

function sanitize(raw: unknown): AppData | null {
  if (!isRecord(raw)) return null
  if (!Array.isArray(raw.dishes) || !Array.isArray(raw.history) || !isRecord(raw.plans)) {
    return null
  }

  const dishes = raw.dishes.map(sanitizeDish).filter((dish): dish is Dish => dish !== null)
  const history = raw.history
    .map(sanitizeHistoryEntry)
    .filter((entry): entry is HistoryEntry => entry !== null)

  const plans: Record<string, WeekPlan> = {}
  for (const [weekKey, planRaw] of Object.entries(raw.plans)) {
    const plan = sanitizePlan(weekKey, planRaw)
    if (plan) plans[weekKey] = plan
  }

  const settingsRaw = isRecord(raw.settings) ? raw.settings : {}
  const weeks =
    typeof settingsRaw.exclusionWeeks === 'number'
      ? settingsRaw.exclusionWeeks
      : DEFAULT_EXCLUSION_WEEKS

  return { dishes, plans, history, settings: { exclusionWeeks: clampWeeks(weeks) } }
}

function emptyPlan(weekKey: string): WeekPlan {
  return {
    weekKey,
    days: Array.from({ length: DAYS_IN_PLAN }, () => null),
    cooked: Array.from({ length: DAYS_IN_PLAN }, () => false),
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null)

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = sanitize(JSON.parse(stored))
        if (parsed) {
          setData(parsed)
          return
        }
      }
    } catch {
      // Datos corruptos o almacenamiento no disponible: se regeneran los de ejemplo.
    }
    setData(createSeedData())
  }, [])

  useEffect(() => {
    if (!data) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // Sin espacio o almacenamiento bloqueado: la app sigue funcionando en memoria.
    }
  }, [data])

  const addDish = useCallback((input: DishInput) => {
    setData((prev) => {
      if (!prev) return prev
      const dish: Dish = {
        id: createId(),
        name: input.name,
        meat: input.meat,
        ingredients: input.ingredients,
        createdAt: new Date().toISOString(),
      }
      return { ...prev, dishes: [...prev.dishes, dish] }
    })
  }, [])

  const updateDish = useCallback((id: string, input: DishInput) => {
    setData((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        dishes: prev.dishes.map((dish) =>
          dish.id === id
            ? { ...dish, name: input.name, meat: input.meat, ingredients: input.ingredients }
            : dish,
        ),
      }
    })
  }, [])

  const deleteDish = useCallback((id: string) => {
    setData((prev) => {
      if (!prev) return prev
      const plans: Record<string, WeekPlan> = {}
      for (const [weekKey, plan] of Object.entries(prev.plans)) {
        const days = plan.days.map((dishId) => (dishId === id ? null : dishId))
        const cooked = plan.cooked.map((value, index) => (days[index] ? value : false))
        plans[weekKey] = { ...plan, days, cooked }
      }
      return { ...prev, dishes: prev.dishes.filter((dish) => dish.id !== id), plans }
    })
  }, [])

  const setPlan = useCallback((weekKey: string, days: (string | null)[]) => {
    setData((prev) => {
      if (!prev) return prev
      const plan: WeekPlan = {
        weekKey,
        days: Array.from({ length: DAYS_IN_PLAN }, (_, index) => days[index] ?? null),
        cooked: Array.from({ length: DAYS_IN_PLAN }, () => false),
      }
      return { ...prev, plans: { ...prev.plans, [weekKey]: plan } }
    })
  }, [])

  const setDayDish = useCallback((weekKey: string, dayIndex: number, dishId: string | null) => {
    setData((prev) => {
      if (!prev) return prev
      const plan = prev.plans[weekKey] ?? emptyPlan(weekKey)
      const days = [...plan.days]
      const cooked = [...plan.cooked]
      days[dayIndex] = dishId
      cooked[dayIndex] = false
      return { ...prev, plans: { ...prev.plans, [weekKey]: { ...plan, days, cooked } } }
    })
  }, [])

  const markCooked = useCallback((weekKey: string, dayIndex: number) => {
    setData((prev) => {
      if (!prev) return prev
      const plan = prev.plans[weekKey]
      const dishId = plan?.days[dayIndex]
      if (!plan || !dishId || plan.cooked[dayIndex]) return prev
      const dish = prev.dishes.find((item) => item.id === dishId)
      if (!dish) return prev

      const plannedDate = getWeekDates(weekKey)[dayIndex]
      const today = startOfDay(new Date())
      const date = plannedDate.getTime() > today.getTime() ? today : plannedDate

      const entry: HistoryEntry = {
        id: createId(),
        dishId: dish.id,
        dishName: dish.name,
        date: toISODate(date),
        weekKey,
        dayIndex,
      }
      const cooked = [...plan.cooked]
      cooked[dayIndex] = true

      return {
        ...prev,
        plans: { ...prev.plans, [weekKey]: { ...plan, cooked } },
        history: [...prev.history, entry],
      }
    })
  }, [])

  const unmarkCooked = useCallback((weekKey: string, dayIndex: number) => {
    setData((prev) => {
      if (!prev) return prev
      const plan = prev.plans[weekKey]
      if (!plan) return prev
      const cooked = [...plan.cooked]
      cooked[dayIndex] = false
      return {
        ...prev,
        plans: { ...prev.plans, [weekKey]: { ...plan, cooked } },
        history: prev.history.filter(
          (entry) => !(entry.weekKey === weekKey && entry.dayIndex === dayIndex),
        ),
      }
    })
  }, [])

  const deleteHistoryEntry = useCallback((id: string) => {
    setData((prev) => {
      if (!prev) return prev
      const target = prev.history.find((entry) => entry.id === id)
      if (!target) return prev
      const plans = { ...prev.plans }
      const plan = plans[target.weekKey]
      if (plan) {
        const cooked = [...plan.cooked]
        cooked[target.dayIndex] = false
        plans[target.weekKey] = { ...plan, cooked }
      }
      return { ...prev, plans, history: prev.history.filter((entry) => entry.id !== id) }
    })
  }, [])

  const clearHistory = useCallback(() => {
    setData((prev) => {
      if (!prev) return prev
      const plans: Record<string, WeekPlan> = {}
      for (const [weekKey, plan] of Object.entries(prev.plans)) {
        plans[weekKey] = { ...plan, cooked: plan.cooked.map(() => false) }
      }
      return { ...prev, plans, history: [] }
    })
  }, [])

  const setExclusionWeeks = useCallback((weeks: number) => {
    setData((prev) => {
      if (!prev) return prev
      return { ...prev, settings: { ...prev.settings, exclusionWeeks: clampWeeks(weeks) } }
    })
  }, [])

  const resetData = useCallback(() => {
    setData(createSeedData())
  }, [])

  const value = useMemo<AppContextValue>(
    () => ({
      data,
      addDish,
      updateDish,
      deleteDish,
      setPlan,
      setDayDish,
      markCooked,
      unmarkCooked,
      deleteHistoryEntry,
      clearHistory,
      setExclusionWeeks,
      resetData,
    }),
    [
      data,
      addDish,
      updateDish,
      deleteDish,
      setPlan,
      setDayDish,
      markCooked,
      unmarkCooked,
      deleteHistoryEntry,
      clearHistory,
      setExclusionWeeks,
      resetData,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp debe usarse dentro de AppProvider')
  return context
}
