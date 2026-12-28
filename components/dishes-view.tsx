'use client'

import { Clock, Pencil, Plus, Search, UtensilsCrossed, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DishFormSheet } from '@/components/dish-form-sheet'
import { MeatChip } from '@/components/meat-chip'
import { ViewHeader } from '@/components/view-header'
import { relativeDayLabel, startOfDay } from '@/lib/dates'
import { useApp } from '@/lib/store'
import type { Dish } from '@/lib/types'

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function DishesView() {
  const { data, addDish, updateDish, deleteDish } = useApp()
  const [query, setQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Dish | null>(null)

  const today = startOfDay(new Date())

  const lastCooked = useMemo(() => {
    const map = new Map<string, string>()
    for (const entry of data?.history ?? []) {
      const current = map.get(entry.dishId)
      if (!current || entry.date > current) map.set(entry.dishId, entry.date)
    }
    return map
  }, [data?.history])

  const dishes = useMemo(() => {
    const list = [...(data?.dishes ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'es'))
    const needle = normalize(query.trim())
    if (!needle) return list
    return list.filter((dish) => normalize(dish.name).includes(needle))
  }, [data?.dishes, query])

  if (!data) return null

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (dish: Dish) => {
    setEditing(dish)
    setFormOpen(true)
  }

  return (
    <div>
      <ViewHeader
        eyebrow="Catálogo"
        title="Platos"
        subtitle={
          data.dishes.length === 1
            ? '1 plato guardado'
            : `${data.dishes.length} platos guardados`
        }
      />

      <div className="px-5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por nombre"
            aria-label="Buscar platos por nombre"
            autoComplete="off"
            enterKeyHint="search"
            className="min-h-12 w-full rounded-2xl border border-input bg-card pl-11 pr-11 text-base outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-3 focus:ring-primary/15 [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-1 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <X className="size-[18px]" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {data.dishes.length === 0 ? (
        <div className="mx-5 mt-5 flex flex-col items-center rounded-3xl border border-dashed border-border bg-card px-6 py-10 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
            <UtensilsCrossed className="size-7" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-balance">Tu catálogo está vacío</h2>
          <p className="mt-1.5 max-w-xs text-sm text-pretty text-muted-foreground">
            Añade los platos que sueles cocinar para poder planificar la semana.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-[15px] font-semibold text-primary-foreground transition active:scale-[0.99]"
          >
            <Plus className="size-[18px]" aria-hidden="true" />
            Añadir plato
          </button>
        </div>
      ) : dishes.length === 0 ? (
        <div className="mx-5 mt-5 rounded-3xl border border-dashed border-border bg-card px-6 py-8 text-center">
          <p className="text-[15px] font-semibold text-balance">
            No hay platos que coincidan con «{query.trim()}»
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Prueba con otro nombre.</p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="mt-4 min-h-11 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition hover:bg-muted"
          >
            Limpiar búsqueda
          </button>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-3 px-5 pb-20">
          {dishes.map((dish) => {
            const last = lastCooked.get(dish.id)
            return (
              <li key={dish.id}>
                <article className="rounded-2xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[15px] font-semibold leading-snug text-pretty">
                        {dish.name}
                      </h2>
                      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                        {dish.meat !== 'ninguna' ? <MeatChip meat={dish.meat} /> : null}
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="size-3.5" aria-hidden="true" />
                          {last
                            ? `Última vez: ${relativeDayLabel(last, today).toLowerCase()}`
                            : 'Nunca preparado'}
                        </span>
                      </div>
                      {dish.ingredients.length > 0 ? (
                        <p className="mt-2 line-clamp-1 text-xs text-muted-foreground">
                          {dish.ingredients.join(' · ')}
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => openEdit(dish)}
                      aria-label={`Editar ${dish.name}`}
                      className="-mr-1.5 -mt-1.5 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
                    >
                      <Pencil className="size-[18px]" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
      )}

      <button
        type="button"
        onClick={openCreate}
        aria-label="Añadir plato"
        className="fixed bottom-[calc(6.25rem+env(safe-area-inset-bottom))] right-[max(1.25rem,calc(50%-12.75rem))] z-30 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition active:scale-95"
      >
        <Plus className="size-6" strokeWidth={2.5} aria-hidden="true" />
      </button>

      <DishFormSheet
        open={formOpen}
        dish={editing}
        onClose={() => setFormOpen(false)}
        onSave={(input) => {
          if (editing) updateDish(editing.id, input)
          else addDish(input)
        }}
        onDelete={() => {
          if (editing) deleteDish(editing.id)
        }}
      />
    </div>
  )
}
