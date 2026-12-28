import { addDays, getWeekKey, startOfWeek, toISODate } from './dates'
import {
  DEFAULT_EXCLUSION_WEEKS,
  type AppData,
  type Dish,
  type HistoryEntry,
  type MeatType,
} from './types'

interface SeedDish {
  id: string
  name: string
  meat: MeatType
  ingredients: string[]
}

const SEED_DISHES: SeedDish[] = [
  {
    id: 'seed-pollo-limon',
    name: 'Pollo al limón con arroz',
    meat: 'pollo',
    ingredients: ['pollo', 'limón', 'arroz', 'ajo', 'aceite de oliva', 'perejil'],
  },
  {
    id: 'seed-lentejas',
    name: 'Lentejas con chorizo',
    meat: 'cerdo',
    ingredients: ['lentejas', 'chorizo', 'cebolla', 'zanahoria', 'pimiento verde', 'ajo', 'laurel'],
  },
  {
    id: 'seed-bolonesa',
    name: 'Pasta boloñesa',
    meat: 'mixto',
    ingredients: ['pasta', 'carne picada', 'tomate', 'cebolla', 'zanahoria', 'vino tinto', 'queso parmesano'],
  },
  {
    id: 'seed-merluza',
    name: 'Merluza a la plancha con verduras',
    meat: 'pescado',
    ingredients: ['merluza', 'calabacín', 'pimiento rojo', 'ajo', 'aceite de oliva'],
  },
  {
    id: 'seed-garbanzos',
    name: 'Ensalada de garbanzos',
    meat: 'ninguna',
    ingredients: ['garbanzos', 'tomate', 'pepino', 'cebolla morada', 'pimiento verde', 'aceite de oliva', 'vinagre'],
  },
  {
    id: 'seed-albondigas',
    name: 'Albóndigas en salsa',
    meat: 'res',
    ingredients: ['carne picada de res', 'huevo', 'pan rallado', 'tomate', 'cebolla', 'ajo', 'perejil'],
  },
  {
    id: 'seed-arroz-pollo',
    name: 'Arroz con pollo y verduras',
    meat: 'pollo',
    ingredients: ['arroz', 'pollo', 'pimiento', 'guisantes', 'zanahoria', 'caldo de pollo', 'azafrán'],
  },
  {
    id: 'seed-crema-calabaza',
    name: 'Crema de calabaza',
    meat: 'ninguna',
    ingredients: ['calabaza', 'cebolla', 'patata', 'caldo de verduras', 'aceite de oliva', 'nuez moscada'],
  },
]

export function createSeedData(): AppData {
  const now = new Date()
  const createdAt = now.toISOString()

  const dishes: Dish[] = SEED_DISHES.map((dish) => ({ ...dish, createdAt }))

  const lastMonday = addDays(startOfWeek(now), -7)
  const seedHistory: Array<{ dishId: string; dayIndex: number }> = [
    { dishId: 'seed-lentejas', dayIndex: 0 },
    { dishId: 'seed-pollo-limon', dayIndex: 2 },
    { dishId: 'seed-crema-calabaza', dayIndex: 4 },
  ]

  const history: HistoryEntry[] = seedHistory.flatMap(({ dishId, dayIndex }) => {
    const dish = dishes.find((item) => item.id === dishId)
    if (!dish) return []
    const date = addDays(lastMonday, dayIndex)
    return [
      {
        id: `seed-history-${dishId}`,
        dishId: dish.id,
        dishName: dish.name,
        date: toISODate(date),
        weekKey: getWeekKey(date),
        dayIndex,
      },
    ]
  })

  return {
    dishes,
    plans: {},
    history,
    settings: { exclusionWeeks: DEFAULT_EXCLUSION_WEEKS },
  }
}
