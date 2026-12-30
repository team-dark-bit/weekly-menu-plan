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
import { exportDemoBackup, isDemo, loadDemoData, saveDemoData } from './demo'
import { createId } from './id'
import { cleanName, normalizeName } from './normalize'
import { emptyDay, getDayDate, getPendingDays, isCooked } from './planner'
import * as repository from './repository'
import * as shopping from './shopping'
import type { Shortfall, ShoppingTarget } from './shopping'
import {
  DAYS_IN_PLAN,
  type AppData,
  type Backup,
  type Dish,
  type PlanDay,
  type Product,
  type ShoppingSection,
  type StockLevel,
  type WeekPlan,
} from './types'

/**
 * Estado de la app. Cada acción se ve al instante y se guarda después en Supabase,
 * en orden. Si un guardado falla, se vuelve a lo último guardado y se avisa.
 */

export interface DishInput {
  name: string
  /** Si no existe, se crea (RN-64). */
  protein: string | null
  /** Los nombres que no existan se crean como ingredientes nuevos (RN-03). */
  ingredientNames: string[]
}

export interface ProductInput {
  name: string
  categoryId: string
  level: StockLevel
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
  addProtein: (name: string) => void
  renameProtein: (id: string, name: string) => void
  deleteProtein: (id: string) => void
  replacePlan: (weekStart: string, dishIds: (string | null)[]) => void
  acceptPlan: (weekStart: string) => void
  setDayDish: (weekStart: string, dayIndex: number, dishId: string | null) => void
  moveDay: (weekStart: string, from: number, to: number) => void
  markCooked: (weekStart: string, dayIndex: number) => void
  unmarkCooked: (weekStart: string, dayIndex: number) => void
  setExclusionWeeks: (weeks: number) => void
  /** Copia de todo lo guardado; falla si no hay conexión. */
  exportBackup: () => Promise<Backup>
  markBackupSaved: (at: string) => void
  /** Ingredientes ya marcados que ahora usan más platos (RN-60). */
  shortfalls: Shortfall[]
  /** Los que vuelven a la lista se desmarcan; del resto se confirma que alcanza. */
  resolveShortfalls: (backToList: Shortfall[]) => void
  dismissShortfalls: () => void
  saveCategory: (id: string | null, name: string) => void
  deleteCategory: (id: string) => void
  saveProduct: (id: string, input: ProductInput) => void
  deleteProduct: (id: string) => void
  setProductLevel: (id: string, level: StockLevel) => void
  addToShopping: (productId: string) => void
  skipShopping: (productId: string) => void
  addManualItem: (section: ShoppingSection, name: string) => void
  deleteManualItem: (id: string) => void
  checkItem: (target: ShoppingTarget) => void
  uncheckItem: (target: ShoppingTarget) => void
  /** Nivel elegido justo después de marcar (RN-53a). */
  setLevelOnCheck: (target: ShoppingTarget, level: StockLevel) => void
}

interface Change {
  next: AppData
  persist: () => Promise<void>
}

const UNIQUE_VIOLATION = '23505'

/** Un mismo guardado puede tocar varias filas: se espera un poco y se carga una vez. */
const REMOTE_CHANGE_DELAY_MS = 300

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

/** Busca ingredientes o proteínas por nombre y prepara los que no existan. */
function resolveNames(items: { id: string; name: string }[], names: string[]) {
  const created: { id: string; name: string }[] = []
  const ids = new Set<string>()
  for (const raw of names) {
    const name = cleanName(raw)
    if (!name) continue
    let match = [...items, ...created].find(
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

/** Cambio de Compras o Despensa: guarda las diferencias. */
function shoppingChange(prev: AppData, next: AppData): Change {
  return { next, persist: () => repository.saveShoppingChanges(prev, next) }
}

function withProduct(data: AppData, id: string, update: (product: Product) => Product): AppData {
  return {
    ...data,
    products: data.products.map((item) => (item.id === id ? update(item) : item)),
  }
}

function currentWeekStart(): string {
  return toISODate(startOfWeek(new Date()))
}

/** Cambia el nivel a mano. Si hay que preguntar, queda apartado hasta que se responda. */
function changeLevel(data: AppData, product: Product, level: StockLevel): Product {
  const week = currentWeekStart()
  const next = shopping.applyLevel(product, level)
  return shopping.shouldAskToBuy(data, product, level, week)
    ? { ...next, shopping: { status: 'skipped', week, levelChange: null } }
    : next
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
  const [shortfalls, setShortfalls] = useState<Shortfall[]>([])

  /** Lo que se ve en pantalla. */
  const currentRef = useRef<AppData | null>(null)
  /** Lo último que se sabe guardado en Supabase. */
  const savedRef = useRef<AppData | null>(null)
  const queueRef = useRef<Promise<void>>(Promise.resolve())
  const pendingRef = useRef(0)
  /** Cambia con cada acción o fallo; descarta cargas y guardados que ya no valen. */
  const versionRef = useRef(0)
  const epochRef = useRef(0)
  /** Solo cuenta la última carga pedida: una anterior puede llegar después y ser más vieja. */
  const loadRef = useRef(0)
  /** Hay cambios por cargar que esperan a que termine la cola de guardado. */
  const staleRef = useRef(false)

  const show = useCallback((next: AppData) => {
    currentRef.current = next
    setData(next)
  }, [])

  const reload = useCallback(async function load(): Promise<void> {
    if (pendingRef.current > 0) {
      staleRef.current = true
      return
    }
    staleRef.current = false
    const version = versionRef.current
    const id = ++loadRef.current
    try {
      const loaded = await (isDemo ? loadDemoData() : repository.loadData())
      if (id !== loadRef.current) return
      // Si se ha cambiado algo mientras cargaba, esa copia ya es antigua.
      if (version !== versionRef.current) return load()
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
    // Al volver a la app o recuperar la conexión puede haber cambios de otro dispositivo.
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    const handleOnline = () => void reload()
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('online', handleOnline)

    // Con la app abierta, cada cambio guardado en otro dispositivo llega como aviso.
    let timer: ReturnType<typeof setTimeout> | undefined
    const unsubscribe = isDemo
      ? undefined
      : repository.subscribeToChanges(() => {
          clearTimeout(timer)
          timer = setTimeout(() => void reload(), REMOTE_CHANGE_DELAY_MS)
        })
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('online', handleOnline)
      clearTimeout(timer)
      unsubscribe?.()
    }
  }, [reload])

  /** Aplica el cambio en pantalla y lo pone en cola; null significa «sin cambios». */
  const apply = useCallback(
    (action: (prev: AppData) => Change | null) => {
      const before = currentRef.current
      const change = before && action(before)
      if (!change) return
      const found = shopping.findShortfalls(before, change.next, currentWeekStart())
      if (found.length > 0) setShortfalls(found)
      const epoch = epochRef.current
      versionRef.current += 1
      pendingRef.current += 1
      show(change.next)

      queueRef.current = queueRef.current.then(async () => {
        let failed = false
        try {
          // Tras un fallo se descarta lo que estaba en cola, porque partía de ese cambio.
          if (epoch === epochRef.current) {
            await (isDemo ? saveDemoData(change.next) : change.persist())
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
        if (failed || staleRef.current) void reload()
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
          const { created, ids } = resolveNames(prev.ingredients, input.ingredientNames)
          const protein = resolveNames(prev.proteins, input.protein ? [input.protein] : [])
          const dish: Dish = {
            id: existing?.id ?? createId(),
            isActive: existing?.isActive ?? true,
            name: input.name,
            proteinId: protein.ids[0] ?? null,
            ingredientIds: ids,
          }
          const next = shopping.linkProducts({
            ...prev,
            ingredients: [...prev.ingredients, ...created],
            proteins: [...prev.proteins, ...protein.created],
            dishes: existing
              ? prev.dishes.map((item) => (item.id === dish.id ? dish : item))
              : [...prev.dishes, dish],
          })
          return {
            next,
            persist: async () => {
              await repository.insertIngredients(created)
              await repository.insertProteins(protein.created)
              await repository.saveDish(dish, existing?.ingredientIds ?? [])
              await repository.saveShoppingChanges(prev, next)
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
          const { created } = resolveNames(prev.ingredients, [name])
          if (created.length === 0) return null
          const next = shopping.linkProducts({
            ...prev,
            ingredients: [...prev.ingredients, ...created],
          })
          return {
            next,
            persist: async () => {
              await repository.insertIngredients(created)
              await repository.saveShoppingChanges(prev, next)
            },
          }
        }),

      renameIngredient: (id: string, name: string) =>
        apply((prev) => {
          const next = shopping.linkProducts({
            ...prev,
            ingredients: prev.ingredients.map((item) =>
              item.id === id ? { ...item, name } : item,
            ),
          })
          return {
            next,
            persist: async () => {
              await repository.renameIngredient(id, name)
              await repository.saveShoppingChanges(prev, next)
            },
          }
        }),

      deleteIngredient: (id: string) =>
        apply((prev) => {
          if (prev.dishes.some((dish) => dish.ingredientIds.includes(id))) return null
          return {
            next: {
              ...prev,
              ingredients: prev.ingredients.filter((item) => item.id !== id),
              products: prev.products.map((item) =>
                item.ingredientId === id ? { ...item, ingredientId: null } : item,
              ),
              weekMarks: prev.weekMarks.filter((mark) => mark.ingredientId !== id),
            },
            persist: () => repository.deleteIngredient(id),
          }
        }),

      addProtein: (name: string) =>
        apply((prev) => {
          const { created } = resolveNames(prev.proteins, [name])
          if (created.length === 0) return null
          return {
            next: { ...prev, proteins: [...prev.proteins, ...created] },
            persist: () => repository.insertProteins(created),
          }
        }),

      renameProtein: (id: string, name: string) =>
        apply((prev) => ({
          next: {
            ...prev,
            proteins: prev.proteins.map((item) => (item.id === id ? { ...item, name } : item)),
          },
          persist: () => repository.renameProtein(id, name),
        })),

      deleteProtein: (id: string) =>
        apply((prev) => {
          if (prev.dishes.some((dish) => dish.proteinId === id)) return null
          return {
            next: { ...prev, proteins: prev.proteins.filter((item) => item.id !== id) },
            persist: () => repository.deleteProtein(id),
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
          next: { ...prev, settings: { ...prev.settings, exclusionWeeks } },
          persist: () => repository.saveExclusionWeeks(exclusionWeeks),
        })),

      exportBackup: async () => {
        // Primero termina de guardarse lo que esté en cola, para que entre en la copia.
        await queueRef.current
        return isDemo ? exportDemoBackup() : repository.exportBackup()
      },

      markBackupSaved: (at: string) =>
        apply((prev) => ({
          next: { ...prev, settings: { ...prev.settings, lastBackupAt: at } },
          persist: () => repository.saveLastBackup(at),
        })),

      dismissShortfalls: () => setShortfalls([]),

      saveCategory: (id: string | null, name: string) =>
        apply((prev) => {
          if (prev.categories.some((item) => item.id === id && item.isKitchen)) return null
          return shoppingChange(prev, {
            ...prev,
            categories: id
              ? prev.categories.map((item) => (item.id === id ? { ...item, name } : item))
              : [...prev.categories, { id: createId(), name, isKitchen: false }],
          })
        }),

      deleteCategory: (id: string) =>
        apply((prev) => {
          const category = prev.categories.find((item) => item.id === id)
          if (!category || category.isKitchen) return null
          if (prev.products.some((item) => item.categoryId === id)) return null
          return shoppingChange(prev, {
            ...prev,
            categories: prev.categories.filter((item) => item.id !== id),
          })
        }),

      saveProduct: (id: string, input: ProductInput) =>
        apply((prev) => {
          const { name, categoryId, level } = input
          const existing = prev.products.find((item) => item.id === id)
          const base: Product = existing
            ? { ...existing, name, categoryId }
            : { id, name, categoryId, level: 'in', ingredientId: null, shopping: null }
          const linked = shopping.linkProducts({
            ...prev,
            products: existing
              ? prev.products.map((item) => (item.id === id ? base : item))
              : [...prev.products, base],
          })
          return shoppingChange(prev, 
            withProduct(linked, id, (product) => changeLevel(linked, product, level)),
          )
        }),

      deleteProduct: (id: string) =>
        apply((prev) =>
          shoppingChange(prev, { ...prev, products: prev.products.filter((item) => item.id !== id) }),
        ),

      setProductLevel: (id: string, level: StockLevel) =>
        apply((prev) =>
          shoppingChange(prev, withProduct(prev, id, (product) => changeLevel(prev, product, level))),
        ),

      addToShopping: (productId: string) =>
        apply((prev) =>
          shoppingChange(prev, withProduct(prev, productId, (item) => ({ ...item, shopping: null }))),
        ),

      skipShopping: (productId: string) =>
        apply((prev) =>
          shoppingChange(prev, 
            withProduct(prev, productId, (item) => ({
              ...item,
              shopping: { status: 'skipped', week: currentWeekStart(), levelChange: null },
            })),
          ),
        ),

      addManualItem: (section: ShoppingSection, name: string) =>
        apply((prev) =>
          shoppingChange(prev, {
            ...prev,
            manualItems: [...prev.manualItems, { id: createId(), name, section, doneWeek: null }],
          }),
        ),

      deleteManualItem: (id: string) =>
        apply((prev) =>
          shoppingChange(prev, {
            ...prev,
            manualItems: prev.manualItems.filter((item) => item.id !== id),
          }),
        ),

      checkItem: (target: ShoppingTarget) =>
        apply((prev) => shoppingChange(prev, shopping.checkItem(prev, target, currentWeekStart()))),

      uncheckItem: (target: ShoppingTarget) =>
        apply((prev) => shoppingChange(prev, shopping.uncheckItem(prev, target))),

      setLevelOnCheck: (target: ShoppingTarget, level: StockLevel) =>
        apply((prev) => shoppingChange(prev, shopping.setLevelOnCheck(prev, target, level))),
    }),
    [apply],
  )

  const resolveShortfalls = useCallback(
    (backToList: Shortfall[]) => {
      apply((prev) =>
        shoppingChange(prev, shopping.resolveShortfalls(prev, shortfalls, backToList)),
      )
      setShortfalls([])
    },
    [apply, shortfalls],
  )

  const value = useMemo(
    () => (data ? { data, saveError, shortfalls, resolveShortfalls, ...actions } : null),
    [data, saveError, shortfalls, resolveShortfalls, actions],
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
