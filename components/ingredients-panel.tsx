'use client'

import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ConfirmSheet } from '@/components/confirm-sheet'
import { IngredientFormSheet } from '@/components/ingredient-form-sheet'
import { SearchField } from '@/components/search-field'
import { normalizeName } from '@/lib/normalize'
import { useApp } from '@/lib/store'
import type { Ingredient } from '@/lib/types'

function usageLabel(count: number): string {
  if (count === 0) return 'Sin usar'
  return count === 1 ? 'Usado en 1 plato' : `Usado en ${count} platos`
}

export function IngredientsPanel() {
  const { data, deleteIngredient } = useApp()
  const [query, setQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Ingredient | null>(null)
  const [deleting, setDeleting] = useState<Ingredient | null>(null)

  const usage = useMemo(() => {
    const counts = new Map<string, number>()
    for (const dish of data.dishes) {
      for (const id of dish.ingredientIds) counts.set(id, (counts.get(id) ?? 0) + 1)
    }
    return counts
  }, [data.dishes])

  const needle = normalizeName(query)
  const ingredients = data.ingredients
    .filter((item) => normalizeName(item.name).includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))

  const openForm = (ingredient: Ingredient | null) => {
    setEditing(ingredient)
    setFormOpen(true)
  }

  return (
    <>
      <div className="px-5">
        <SearchField value={query} onChange={setQuery} label="Buscar ingredientes por nombre" />
      </div>

      {ingredients.length === 0 ? (
        <p className="mx-5 mt-5 rounded-3xl border border-dashed border-border bg-card px-6 py-8 text-center text-[15px] font-semibold text-balance">
          {needle
            ? `No hay ingredientes que coincidan con «${query.trim()}»`
            : 'Todavía no hay ingredientes'}
        </p>
      ) : (
        <ul className="mx-5 mb-20 mt-4 divide-y divide-border rounded-2xl border border-border bg-card">
          {ingredients.map((item) => {
            const count = usage.get(item.id) ?? 0
            return (
              <li key={item.id} className="flex items-center py-1.5 pl-4 pr-1.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold leading-snug break-words">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{usageLabel(count)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => openForm(item)}
                  aria-label={`Renombrar ${item.name}`}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <Pencil className="size-[18px]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(item)}
                  disabled={count > 0}
                  aria-label={`Eliminar ${item.name}`}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition enabled:hover:bg-destructive/10 enabled:hover:text-destructive disabled:opacity-30"
                >
                  <Trash2 className="size-[18px]" aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <button
        type="button"
        onClick={() => openForm(null)}
        aria-label="Añadir ingrediente"
        className="fixed bottom-[calc(6.25rem+env(safe-area-inset-bottom))] right-[max(1.25rem,calc(50%-12.75rem))] z-30 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition active:scale-95"
      >
        <Plus className="size-6" strokeWidth={2.5} aria-hidden="true" />
      </button>

      <IngredientFormSheet
        open={formOpen}
        ingredient={editing}
        onClose={() => setFormOpen(false)}
      />
      <ConfirmSheet
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`¿Eliminar «${deleting?.name ?? ''}»?`}
        description="Ningún plato lo usa. Podrás volver a crearlo cuando quieras."
        confirmLabel="Eliminar"
        destructive
        onConfirm={() => {
          if (deleting) deleteIngredient(deleting.id)
        }}
      />
    </>
  )
}
