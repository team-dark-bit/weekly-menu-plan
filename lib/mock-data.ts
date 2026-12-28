import { addWeeks, startOfWeek, toISODate } from './dates'
import { cleanName, normalizeName } from './normalize'
import { DEFAULT_EXCLUSION_WEEKS, type AppData, type Dish, type PlanStatus } from './types'

/**
 * Datos de muestra para revisar las pantallas. TEMPORAL: se elimina al conectar Supabase.
 * [nombre, proteína, ingredientes]
 */
const DISHES: [string, string | null, string[]][] = [
  ['Pollo al limón con arroz', 'Pollo', ['pollo', 'limón', 'arroz', 'ajo']],
  ['Lentejas con chorizo', 'Cerdo', ['lentejas', 'chorizo', 'cebolla', 'zanahoria', 'ajo']],
  ['Pasta boloñesa', 'Res', ['pasta', 'carne picada', 'tomate', 'cebolla']],
  ['Merluza con verduras', 'Pescado', ['merluza', 'calabacín', 'pimiento', 'ajo']],
  ['Ensalada de garbanzos', null, ['garbanzos', 'tomate', 'pepino', 'cebolla']],
  ['Albóndigas en salsa', 'Res', ['carne picada', 'huevo', 'tomate', 'cebolla']],
  ['Arroz con pollo', 'Pollo', ['arroz', 'pollo', 'pimiento', 'guisantes', 'zanahoria']],
  ['Tortilla de patatas', 'Huevo', ['huevo', 'patata', 'cebolla']],
  ['Lomo saltado', 'Res', ['lomo de res', 'cebolla', 'tomate', 'patata', 'arroz']],
  ['Crema de calabaza', null, ['calabaza', 'cebolla', 'patata']],
  ['Ají de gallina', 'Pollo', ['pollo', 'ají amarillo', 'pan', 'leche', 'arroz']],
  ['Atún encebollado', 'Pescado', ['atún', 'cebolla', 'tomate']],
  ['Chuletas con puré', 'Cerdo', ['chuletas de cerdo', 'patata', 'leche']],
  ['Pescado al horno', 'Pescado', ['pescado blanco', 'patata', 'limón']],
  ['Quinua con verduras', null, []],
  ['Hígado encebollado', 'Res', ['hígado', 'cebolla']],
]

const INACTIVE_DISH = 15
const UNUSED_INGREDIENTS = ['aceitunas', 'laurel']

export function createMockData(): AppData {
  const ingredientIds = new Map<string, string>()
  const ingredients: AppData['ingredients'] = []
  const addIngredient = (name: string): string => {
    const key = normalizeName(name)
    const existing = ingredientIds.get(key)
    if (existing) return existing
    const id = `ing-${ingredients.length}`
    ingredients.push({ id, name: cleanName(name) })
    ingredientIds.set(key, id)
    return id
  }

  const dishes: Dish[] = DISHES.map(([name, protein, names], index) => ({
    id: `dish-${index}`,
    name,
    protein,
    ingredientIds: names.map(addIngredient),
    isActive: index !== INACTIVE_DISH,
  }))
  UNUSED_INGREDIENTS.forEach(addIngredient)

  const monday = startOfWeek(new Date())
  const plans: AppData['plans'] = {}
  const addPlan = (
    offset: number,
    status: PlanStatus,
    cooked: boolean,
    picks: (number | null)[],
  ) => {
    const weekStart = toISODate(addWeeks(monday, offset))
    plans[weekStart] = {
      weekStart,
      status,
      days: picks.map((pick) => ({
        dishId: pick === null ? null : dishes[pick].id,
        cookedDishName: pick !== null && cooked ? dishes[pick].name : null,
      })),
    }
  }

  addPlan(-2, 'accepted', true, [5, 6, 7, 8, 15, null])
  addPlan(-1, 'accepted', true, [10, 11, 12, 13, 14, null])
  addPlan(0, 'accepted', false, [0, 1, 2, 3, 4, null])
  addPlan(1, 'draft', false, [5, 6, 7, 8, null, 9])

  return { ingredients, dishes, plans, settings: { exclusionWeeks: DEFAULT_EXCLUSION_WEEKS } }
}
