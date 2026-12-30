import type { SupabaseClient } from '@supabase/supabase-js'
import { createId } from './id'
import { emptyDay } from './planner'
import { supabase } from './supabase'
import {
  DAYS_IN_PLAN,
  DEFAULT_EXCLUSION_WEEKS,
  type AppData,
  type Backup,
  type Category,
  type Dish,
  type Ingredient,
  type LevelChange,
  type ManualItem,
  type PlanDay,
  type PlanStatus,
  type Product,
  type Protein,
  type ShoppingSection,
  type StockLevel,
  type WeekMark,
} from './types'

/**
 * Único punto de acceso a las tablas. La base de datos rellena user_id con la
 * sesión, y la RLS limita cada consulta a los datos del usuario.
 */

const TABLES = {
  ingredients: 'wmp_ingredients',
  proteins: 'wmp_proteins',
  dishes: 'wmp_dishes',
  dishIngredients: 'wmp_dish_ingredients',
  weekPlans: 'wmp_week_plans',
  planDays: 'wmp_plan_days',
  settings: 'wmp_user_settings',
  categories: 'wmp_categories',
  products: 'wmp_products',
  weekMarks: 'wmp_week_marks',
  manualItems: 'wmp_manual_items',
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

/**
 * Avisa cuando otro dispositivo (o este) guarda un cambio, y también al conectar o
 * reconectar, por si hubo cambios mientras tanto. Devuelve cómo dejar de escuchar.
 */
export function subscribeToChanges(onChange: () => void): () => void {
  const channel = client().channel(`menu-${createId()}`, {
    config: { postgres_changes_options: { wait: true } },
  })
  // Tabla por tabla: el proyecto de Supabase se comparte con otras apps.
  for (const table of Object.values(TABLES)) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, onChange)
  }
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') onChange()
  })
  return () => {
    void client().removeChannel(channel)
  }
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

interface LevelChangeRow {
  level_from: StockLevel | null
  level_to: StockLevel | null
}

interface CategoryRow {
  id: string
  name: string
  is_kitchen: boolean
}

interface ProductRow extends LevelChangeRow {
  id: string
  name: string
  category_id: string
  level: StockLevel
  ingredient_id: string | null
  shopping_status: 'done' | 'skipped' | null
  shopping_week: string | null
}

interface WeekMarkRow extends LevelChangeRow {
  week_start: string
  ingredient_id: string
  dish_count: number
}

interface ManualItemRow {
  id: string
  name: string
  section: ShoppingSection
  done_week: string | null
}

function toLevelChange(row: LevelChangeRow): LevelChange | null {
  return row.level_from && row.level_to ? { from: row.level_from, to: row.level_to } : null
}

function fromLevelChange(change: LevelChange | null | undefined): LevelChangeRow {
  return { level_from: change?.from ?? null, level_to: change?.to ?? null }
}

function fetchCategories(): Promise<CategoryRow[]> {
  return fetchAll<CategoryRow>(TABLES.categories, 'id, name, is_kitchen', ['created_at', 'id'])
}

/** La primera vez crea las categorías iniciales (RN-36). */
async function loadCategories(): Promise<Category[]> {
  let rows = await fetchCategories()
  if (rows.length === 0) {
    await run(
      client()
        .from(TABLES.categories)
        .upsert(
          ['Cocina', 'Limpieza', 'Cuidado personal'].map((name) => ({
            name,
            is_kitchen: name === 'Cocina',
          })),
          { onConflict: 'user_id,name_normalized', ignoreDuplicates: true },
        ),
    )
    rows = await fetchCategories()
  }
  return rows
    .map((row) => ({ id: row.id, name: row.name, isKitchen: row.is_kitchen }))
    .sort((a, b) => Number(b.isKitchen) - Number(a.isKitchen))
}

async function loadShopping(): Promise<
  Pick<AppData, 'categories' | 'products' | 'weekMarks' | 'manualItems'>
> {
  const [categories, products, weekMarks, manualItems] = await Promise.all([
    loadCategories(),
    fetchAll<ProductRow>(
      TABLES.products,
      'id, name, category_id, level, ingredient_id, shopping_status, shopping_week, level_from, level_to',
      ['id'],
    ),
    fetchAll<WeekMarkRow>(
      TABLES.weekMarks,
      'week_start, ingredient_id, dish_count, level_from, level_to',
      ['week_start', 'ingredient_id'],
    ),
    fetchAll<ManualItemRow>(TABLES.manualItems, 'id, name, section, done_week', [
      'created_at',
      'id',
    ]),
  ])
  return {
    categories,
    products: products.map((row) => ({
      id: row.id,
      name: row.name,
      categoryId: row.category_id,
      level: row.level,
      ingredientId: row.ingredient_id,
      shopping:
        row.shopping_status && row.shopping_week
          ? {
              status: row.shopping_status,
              week: row.shopping_week,
              levelChange: toLevelChange(row),
            }
          : null,
    })),
    weekMarks: weekMarks.map((row) => ({
      weekStart: row.week_start,
      ingredientId: row.ingredient_id,
      dishCount: row.dish_count,
      levelChange: toLevelChange(row),
    })),
    manualItems: manualItems.map((row) => ({
      id: row.id,
      name: row.name,
      section: row.section,
      doneWeek: row.done_week,
    })),
  }
}

export async function loadData(): Promise<AppData> {
  const [ingredients, proteins, dishes, links, weeks, days, settings, shopping] = await Promise.all([
    fetchAll<Ingredient>(TABLES.ingredients, 'id, name', ['id']),
    fetchAll<Protein>(TABLES.proteins, 'id, name', ['id']),
    fetchAll<{ id: string; name: string; protein_id: string | null; is_active: boolean }>(
      TABLES.dishes,
      'id, name, protein_id, is_active',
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
    client().from(TABLES.settings).select('exclusion_weeks, last_backup_at').maybeSingle(),
    loadShopping(),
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
    proteins,
    dishes: dishes.map((dish) => ({
      id: dish.id,
      name: dish.name,
      proteinId: dish.protein_id,
      ingredientIds: ingredientIds.get(dish.id) ?? [],
      isActive: dish.is_active,
    })),
    plans,
    settings: {
      exclusionWeeks: settings.data?.exclusion_weeks ?? DEFAULT_EXCLUSION_WEEKS,
      lastBackupAt: settings.data?.last_backup_at ?? null,
    },
    ...shopping,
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

export async function insertProteins(proteins: Protein[]): Promise<void> {
  if (proteins.length === 0) return
  await run(client().from(TABLES.proteins).insert(proteins))
}

export async function renameProtein(id: string, name: string): Promise<void> {
  await run(client().from(TABLES.proteins).update({ name }).eq('id', id))
}

export async function deleteProtein(id: string): Promise<void> {
  await run(client().from(TABLES.proteins).delete().eq('id', id))
}

/** Crea o actualiza el plato y ajusta sus ingredientes. Estos y la proteína ya deben existir. */
export async function saveDish(dish: Dish, previousIngredientIds: string[]): Promise<void> {
  await run(
    client()
      .from(TABLES.dishes)
      .upsert({
        id: dish.id,
        name: dish.name,
        protein_id: dish.proteinId,
        is_active: dish.isActive,
      }),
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

export async function exportBackup(): Promise<Backup> {
  const { data, error } = await client().rpc('wmp_export_backup')
  if (error) throw error
  return data as Backup
}

export async function saveLastBackup(lastBackupAt: string): Promise<void> {
  await run(
    client()
      .from(TABLES.settings)
      .upsert({ last_backup_at: lastBackupAt }, { onConflict: 'user_id' }),
  )
}

/** Elementos nuevos o distintos, y los que ya no están. */
function diff<Item>(before: Item[], after: Item[], keyOf: (item: Item) => string) {
  const previous = new Map(before.map((item) => [keyOf(item), JSON.stringify(item)]))
  const keys = new Set(after.map(keyOf))
  return {
    changed: after.filter((item) => previous.get(keyOf(item)) !== JSON.stringify(item)),
    removed: before.filter((item) => !keys.has(keyOf(item))),
  }
}

async function upsertRows(table: string, rows: object[], onConflict = 'id'): Promise<void> {
  if (rows.length > 0) await run(client().from(table).upsert(rows, { onConflict }))
}

async function deleteRows(table: string, items: { id: string }[]): Promise<void> {
  if (items.length === 0) return
  await run(
    client()
      .from(table)
      .delete()
      .in(
        'id',
        items.map((item) => item.id),
      ),
  )
}

/** Guarda solo lo que ha cambiado de Compras y Despensa entre los dos estados. */
export async function saveShoppingChanges(before: AppData, after: AppData): Promise<void> {
  const byId = (item: { id: string }) => item.id
  const categories = diff<Category>(before.categories, after.categories, byId)
  const products = diff<Product>(before.products, after.products, byId)
  const manualItems = diff<ManualItem>(before.manualItems, after.manualItems, byId)
  const weekMarks = diff<WeekMark>(
    before.weekMarks,
    after.weekMarks,
    (mark) => `${mark.weekStart}/${mark.ingredientId}`,
  )

  await upsertRows(
    TABLES.categories,
    categories.changed.map(({ id, name, isKitchen }) => ({ id, name, is_kitchen: isKitchen })),
  )
  await deleteRows(TABLES.products, products.removed)
  await upsertRows(
    TABLES.products,
    products.changed.map((item) => ({
      id: item.id,
      name: item.name,
      category_id: item.categoryId,
      level: item.level,
      ingredient_id: item.ingredientId,
      shopping_status: item.shopping?.status ?? null,
      shopping_week: item.shopping?.week ?? null,
      ...fromLevelChange(item.shopping?.levelChange),
    })),
  )
  await deleteRows(TABLES.categories, categories.removed)
  for (const mark of weekMarks.removed) {
    await run(
      client()
        .from(TABLES.weekMarks)
        .delete()
        .eq('week_start', mark.weekStart)
        .eq('ingredient_id', mark.ingredientId),
    )
  }
  await upsertRows(
    TABLES.weekMarks,
    weekMarks.changed.map((mark) => ({
      week_start: mark.weekStart,
      ingredient_id: mark.ingredientId,
      dish_count: mark.dishCount,
      ...fromLevelChange(mark.levelChange),
    })),
    'user_id,week_start,ingredient_id',
  )
  await deleteRows(TABLES.manualItems, manualItems.removed)
  await upsertRows(
    TABLES.manualItems,
    manualItems.changed.map(({ id, name, section, doneWeek }) => ({
      id,
      name,
      section,
      done_week: doneWeek,
    })),
  )
}
