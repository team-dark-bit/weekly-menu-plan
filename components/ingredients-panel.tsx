'use client'

import { CatalogPanel, type CatalogTexts } from '@/components/catalog-panel'
import { useApp } from '@/lib/store'

const TEXTS: CatalogTexts = {
  searchLabel: 'Buscar ingredientes por nombre',
  noMatches: 'No hay ingredientes que coincidan con',
  empty: 'Todavía no hay ingredientes',
  addLabel: 'Añadir ingrediente',
  createTitle: 'Nuevo ingrediente',
  renameTitle: 'Renombrar ingrediente',
  nameRequired: 'Escribe un nombre para el ingrediente.',
  placeholder: 'p. ej. cebolla',
  used: 'Usado',
  deleteNote: 'Ningún plato lo usa. Podrás volver a crearlo cuando quieras.',
}

export function IngredientsPanel() {
  const { data, addIngredient, renameIngredient, deleteIngredient } = useApp()
  const usage = new Map<string, number>()
  for (const id of data.dishes.flatMap((dish) => dish.ingredientIds)) {
    usage.set(id, (usage.get(id) ?? 0) + 1)
  }

  return (
    <CatalogPanel
      items={data.ingredients}
      usage={usage}
      texts={TEXTS}
      onSave={(id, name) => (id ? renameIngredient(id, name) : addIngredient(name))}
      onDelete={deleteIngredient}
    />
  )
}
