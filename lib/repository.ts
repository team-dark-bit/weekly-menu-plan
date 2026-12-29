import type { SupabaseClient } from '@supabase/supabase-js'
import { emptyDay } from './planner'
import { supabase } from './supabase'
import {
  DAYS_IN_PLAN,
  DEFAULT_EXCLUSION_WEEKS,
  type AppData,
  type Dish,
  type Ingredient,
  type PlanDay,
  type PlanStatus,
} from './types'

/**
 * Único punto de acceso a las tablas. La base de datos rellena user_id con la
 * sesión, y la RLS limita cada consulta a los datos del usuario.
 */

const TABLES = {
  ingredients: 'wmp_ingredients',
  dishes: 'wmp_dishes',
  dishIngredients: 'wmp_dish_ingredients',
  weekPlans: 'wmp_week_plans',
  planDays: 'wmp_plan_days',
  settings: 'wmp_user_settings',
} as const

/** Menor que el máximo de filas por respuesta de la API (1000 por defecto). */
const PAGE_SIZE = 500

export interface PlanDayChange {
  dayIndex: number
  day: PlanDay
}

function client(): SupabaseClient {
  if (!supabase) throw new Error('Falta configurar Supabase en .env.local')
  return supabase
}

async function run(request: PromiseLike<{ error: unknown }>): Promise<void> {
  const { error } = await request
  if (error) throw error
}

/** Lee todas las filas por páginas; el orden debe ser único para no saltarse ninguna. */
async function fetchAll<Row>(table: string, columns: string, orderBy: string[]): Promise<Row[]> {
  const rows: Row[] = []
  for (;;) {
    let query = client().from(table).select(columns)
    for (const column of orderBy) query = query.order(column)
    const { data, error } = await query.range(rows.length, rows.length + PAGE_SIZE - 1)
    if (error) throw error
    rows.push(...(data as Row[]))
    if (data.length < PAGE_SIZE) return rows
  }
}

export async function loadData(): Promise<AppData> {
  const [ingredients, dishes, links, weeks, days, settings] = await Promise.all([
    fetchAll<Ingredient>(TABLES.ingredients, 'id, name', ['id']),
    fetchAll<{ id: string; name: string; protein: string | null; is_active: boolean }>(
      TABLES.dishes,
      'id, name, protein, is_active',
      ['id'],
    ),
    fetchAll<{ dish_id: string; ingredient_id: string }>(
      TABLES.dishIngredients,
      'dish_id, ingredient_id',
      ['dish_id', 'ingredient_id'],
    ),
    fetchAll<{ week_start: string; status: PlanStatus }>(TABLES.weekPlans, 'week_start, status', [
      'week_start',
    ]),
    fetchAll<{
      week_start: string
      day_index: number
      dish_id: string | null
      cooked_dish_name: string | null
    }>(TABLES.planDays, 'week_start, day_index, dish_id, cooked_dish_name', [
      'week_start',
      'day_index',
    ]),
    client().from(TABLES.settings).select('exclusion_weeks').maybeSingle(),
  ])
  if (settings.error) throw settings.error

  const ingredientIds = new Map<string, string[]>()
  for (const link of links) {
    const ids = ingredientIds.get(link.dish_id) ?? []
    ids.push(link.ingredient_id)
    ingredientIds.set(link.dish_id, ids)
  }

  const plans: AppData['plans'] = {}
  for (const week of weeks) {
    plans[week.week_start] = {
      weekStart: week.week_start,
      status: week.status,
      days: Array.from({ length: DAYS_IN_PLAN }, emptyDay),
    }
  }
  for (const day of days) {
    const plan = plans[day.week_start]
    if (!plan) continue
    plan.days[day.day_index] = { dishId: day.dish_id, cookedDishName: day.cooked_dish_name }
  }

  return {
    ingredients,
    dishes: dishes.map((dish) => ({
      id: dish.id,
      name: dish.name,
      protein: dish.protein,
      ingredientIds: ingredientIds.get(dish.id) ?? [],
      isActive: dish.is_active,
    })),
    plans,
    settings: { exclusionWeeks: settings.data?.exclusion_weeks ?? DEFAULT_EXCLUSION_WEEKS },
    // Compras todavía no tiene tablas: solo funciona en el modo de prueba.
    categories: [],
    products: [],
    weekMarks: [],
    manualItems: [],
  }
}

export async function insertIngredients(ingredients: Ingredient[]): Promise<void> {
  if (ingredients.length === 0) return
  await run(client().from(TABLES.ingredients).insert(ingredients))
}

export async function renameIngredient(id: string, name: string): Promise<void> {
  await run(client().from(TABLES.ingredients).update({ name }).eq('id', id))
}

export async function deleteIngredient(id: string): Promise<void> {
  await run(client().from(TABLES.ingredients).delete().eq('id', id))
}

/** Crea o actualiza el plato y ajusta sus ingredientes, que ya deben existir. */
export async function saveDish(dish: Dish, previousIngredientIds: string[]): Promise<void> {
  await run(
    client()
      .from(TABLES.dishes)
      .upsert({ id: dish.id, name: dish.name, protein: dish.protein, is_active: dish.isActive }),
  )
  const added = dish.ingredientIds.filter((id) => !previousIngredientIds.includes(id))
  const removed = previousIngredientIds.filter((id) => !dish.ingredientIds.includes(id))
  if (added.length > 0) {
    await run(
      client()
        .from(TABLES.dishIngredients)
        .insert(added.map((id) => ({ dish_id: dish.id, ingredient_id: id }))),
    )
  }
  if (removed.length > 0) {
    await run(
      client()
        .from(TABLES.dishIngredients)
        .delete()
        .eq('dish_id', dish.id)
        .in('ingredient_id', removed),
    )
  }
}

export async function setDishActive(id: string, isActive: boolean): Promise<void> {
  await run(client().from(TABLES.dishes).update({ is_active: isActive }).eq('id', id))
}

/** Quita el plato de los días no cocinados desde esa semana (RN-11). */
export async function clearPendingDays(dishId: string, fromWeek: string): Promise<void> {
  await run(
    client()
      .from(TABLES.planDays)
      .update({ dish_id: null })
      .eq('dish_id', dishId)
      .gte('week_start', fromWeek)
      .is('cooked_dish_name', null),
  )
}

/** Crea la semana en borrador si todavía no existe. */
export async function ensurePlan(weekStart: string): Promise<void> {
  await run(
    client()
      .from(TABLES.weekPlans)
      .upsert(
        { week_start: weekStart },
        { onConflict: 'user_id,week_start', ignoreDuplicates: true },
      ),
  )
}

export async function acceptPlan(weekStart: string): Promise<void> {
  await run(
    client().from(TABLES.weekPlans).update({ status: 'accepted' }).eq('week_start', weekStart),
  )
}

/** Guarda varios días en una sola operación: o se guardan todos o ninguno. */
export async function saveDays(weekStart: string, changes: PlanDayChange[]): Promise<void> {
  await run(
    client()
      .from(TABLES.planDays)
      .upsert(
        changes.map(({ dayIndex, day }) => ({
          week_start: weekStart,
          day_index: dayIndex,
          dish_id: day.dishId,
          cooked_dish_name: day.cookedDishName,
        })),
        { onConflict: 'user_id,week_start,day_index' },
      ),
  )
}

export async function saveExclusionWeeks(exclusionWeeks: number): Promise<void> {
  await run(
    client()
      .from(TABLES.settings)
      .upsert({ exclusion_weeks: exclusionWeeks }, { onConflict: 'user_id' }),
  )
}
