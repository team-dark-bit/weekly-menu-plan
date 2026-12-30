import { addWeeks, startOfWeek, toISODate } from './dates'
import { createId } from './id'
import { emptyDay } from './planner'
import { linkProducts } from './shopping'
import {
  DAYS_IN_PLAN,
  DEFAULT_EXCLUSION_WEEKS,
  type AppData,
  type Backup,
  type PlanStatus,
  type Product,
  type StockLevel,
  type WeekPlan,
} from './types'

/**
 * Modo de prueba (`pnpm demo`): sin login y con datos solo en este navegador.
 * Nunca lee ni escribe en Supabase.
 */
export const isDemo = process.env.NEXT_PUBLIC_DEMO === '1'

/** Cambia cuando cambia la forma de los datos: los de prueba anteriores se descartan. */
const STORAGE_KEY = 'menu-semanal:demo:2'

const DISHES: [name: string, protein: string | null, ingredients: string[]][] = [
  ['Ají de gallina', 'Pollo', ['Pollo', 'Ají amarillo', 'Leche', 'Pan', 'Cebolla', 'Arroz']],
  ['Arroz con pollo', 'Pollo', ['Pollo', 'Arroz', 'Culantro', 'Arveja', 'Cebolla']],
  ['Ceviche', 'Pescado', ['Pescado', 'Limón', 'Cebolla', 'Camote']],
  ['Escabeche de pescado', 'Pescado', ['Pescado', 'Cebolla', 'Ají amarillo', 'Arroz']],
  ['Lentejas', null, ['Lentejas', 'Zanahoria', 'Cebolla', 'Arroz']],
  ['Lomo saltado', 'Res', ['Carne de res', 'Tomate', 'Cebolla', 'Papa', 'Arroz']],
  ['Pollo al horno', 'Pollo', ['Pollo', 'Papa', 'Limón', 'Ajo']],
  ['Tallarines verdes', null, ['Fideos', 'Albahaca', 'Espinaca', 'Leche', 'Queso fresco']],
  ['Tortilla de verduras', 'Huevo', ['Huevo', 'Zanahoria', 'Espinaca', 'Cebolla']],
  ['Seco de res', 'Res', ['Carne de res', 'Culantro', 'Arveja', 'Papa', 'Arroz']],
]

const PRODUCTS: [category: string, name: string, level: StockLevel][] = [
  ['Cocina', 'Arroz', 'low'],
  ['Cocina', 'Aceite', 'low'],
  ['Cocina', 'Ajo', 'in'],
  ['Cocina', 'Café', 'out'],
  ['Cocina', 'Leche', 'in'],
  ['Cocina', 'Sal', 'in'],
  ['Limpieza', 'Detergente', 'low'],
  ['Limpieza', 'Lejía', 'in'],
  ['Limpieza', 'Esponjas', 'out'],
  ['Cuidado personal', 'Champú', 'in'],
  ['Cuidado personal', 'Pasta dental', 'low'],
]

function buildDemoData(): AppData {
  const names = [...new Set(DISHES.flatMap(([, , ingredients]) => ingredients))]
  const ingredients = names.map((name) => ({ id: createId(), name }))
  const proteins = [...new Set(DISHES.flatMap(([, protein]) => protein ?? []))].map((name) => ({
    id: createId(),
    name,
  }))
  const dishes = DISHES.map(([name, protein, used]) => ({
    id: createId(),
    name,
    proteinId: proteins.find((item) => item.name === protein)?.id ?? null,
    ingredientIds: ingredients.filter((item) => used.includes(item.name)).map((item) => item.id),
    isActive: true,
  }))
  const categories = ['Cocina', 'Limpieza', 'Cuidado personal'].map((name) => ({
    id: createId(),
    name,
    isKitchen: name === 'Cocina',
  }))
  const products: Product[] = PRODUCTS.map(([category, name, level]) => ({
    id: createId(),
    name,
    categoryId: categories.find((item) => item.name === category)?.id ?? categories[0].id,
    level,
    ingredientId: null,
    shopping: null,
  }))

  const monday = startOfWeek(new Date())
  const plan = (offset: number, status: PlanStatus, dishNames: string[]): WeekPlan => ({
    weekStart: toISODate(addWeeks(monday, offset)),
    status,
    days: Array.from({ length: DAYS_IN_PLAN }, (_, index) => ({
      ...emptyDay(),
      dishId: dishes.find((dish) => dish.name === dishNames[index])?.id ?? null,
    })),
  })
  const plans = [
    plan(0, 'accepted', [
      'Ají de gallina',
      'Lentejas',
      'Ceviche',
      'Lomo saltado',
      'Tallarines verdes',
      'Pollo al horno',
    ]),
    plan(1, 'accepted', ['Arroz con pollo', 'Tortilla de verduras', 'Seco de res']),
  ]

  return linkProducts({
    ingredients,
    proteins,
    dishes,
    plans: Object.fromEntries(plans.map((item) => [item.weekStart, item])),
    settings: { exclusionWeeks: DEFAULT_EXCLUSION_WEEKS, lastBackupAt: null },
    categories,
    products,
    weekMarks: [],
    manualItems: [
      { id: createId(), name: 'Bolsas para congelar', section: 'kitchen', doneWeek: null },
      { id: createId(), name: 'Pilas AA', section: 'home', doneWeek: null },
    ],
  })
}

export async function loadDemoData(): Promise<AppData> {
  const stored = window.localStorage.getItem(STORAGE_KEY)
  if (stored) return JSON.parse(stored) as AppData
  const data = buildDemoData()
  await saveDemoData(data)
  return data
}

export async function saveDemoData(data: AppData): Promise<void> {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

/** Solo sirve para probar la descarga: con la versión 0, el script de restaurar la rechaza. */
export async function exportDemoBackup(): Promise<Backup> {
  const { ingredients, dishes, products } = await loadDemoData()
  return {
    app: 'menu-semanal',
    version: 0,
    fecha: new Date().toISOString(),
    tablas: { ingredients, dishes, products },
  }
}

export function resetDemoData(): void {
  window.localStorage.removeItem(STORAGE_KEY)
  window.location.reload()
}
