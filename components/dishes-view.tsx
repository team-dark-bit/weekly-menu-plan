'use client'

import { Clock, Pencil, Plus, UtensilsCrossed } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DishFormSheet } from '@/components/dish-form-sheet'
import { IngredientsPanel } from '@/components/ingredients-panel'
import { ProteinChip } from '@/components/protein-chip'
import { ProteinsPanel } from '@/components/proteins-panel'
import { SearchField } from '@/components/search-field'
import { Segmented } from '@/components/segmented'
import { ViewHeader } from '@/components/view-header'
import { relativeDayLabel, startOfDay } from '@/lib/dates'
import { normalizeName } from '@/lib/normalize'
import { getHistory } from '@/lib/planner'
import { useApp } from '@/lib/store'
import type { Dish } from '@/lib/types'
import { cn } from '@/lib/utils'

type CatalogSection = 'platos' | 'ingredientes' | 'proteinas'

const SECTIONS: { value: CatalogSection; label: string }[] = [
  { value: 'platos', label: 'Platos' },
  { value: 'ingredientes', label: 'Ingredientes' },
  { value: 'proteinas', label: 'Proteínas' },
]

export function DishesView() {
  const { data } = useApp()
  const [section, setSection] = useState<CatalogSection>('platos')
  const [query, setQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Dish | null>(null)

  const today = startOfDay(new Date())

  const lastCooked = useMemo(() => {
    const map = new Map<string, string>()
    // El historial viene del más reciente al más antiguo.
    for (const entry of getHistory(data.plans)) {
      if (!map.has(entry.dishId)) map.set(entry.dishId, entry.date)
    }
    return map
  }, [data.plans])

  const dishes = useMemo(() => {
    const list = [...data.dishes].sort((a, b) => a.name.localeCompare(b.name, 'es'))
    const needle = normalizeName(query)
    if (!needle) return list
    return list.filter((dish) => normalizeName(dish.name).includes(needle))
  }, [data.dishes, query])

  const ingredientNames = useMemo(
    () => new Map(data.ingredients.map((item) => [item.id, item.name])),
    [data.ingredients],
  )

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (dish: Dish) => {
    setEditing(dish)
    setFormOpen(true)
  }

  const count = (total: number, one: string, many: string) => `${total} ${total === 1 ? one : many}`
  const subtitles: Record<CatalogSection, string> = {
    platos: count(data.dishes.length, 'plato', 'platos'),
    ingredientes: count(data.ingredients.length, 'ingrediente', 'ingredientes'),
    proteinas: count(data.proteins.length, 'proteína', 'proteínas'),
  }

  const renderDishes = () => (
    <>
      <div className="px-5">
        <SearchField value={query} onChange={setQuery} label="Buscar platos por nombre" />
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
                    <div className={cn('min-w-0 flex-1', !dish.isActive && 'opacity-60')}>
                      <h2 className="text-[15px] font-semibold leading-snug text-pretty">
                        {dish.name}
                      </h2>
                      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                        {dish.isActive ? null : (
                          <span className="rounded-full border border-border px-2 py-0.5 text-xs font-semibold">
                            Inactivo
                          </span>
                        )}
                        {dish.proteinId ? <ProteinChip proteinId={dish.proteinId} /> : null}
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="size-3.5" aria-hidden="true" />
                          {last
                            ? `Última vez: ${relativeDayLabel(last, today).toLowerCase()}`
                            : 'Última vez: nunca'}
                        </span>
                      </div>
                      {dish.ingredientIds.length > 0 ? (
                        <p className="mt-2 line-clamp-1 text-xs text-muted-foreground">
                          {dish.ingredientIds.map((id) => ingredientNames.get(id)).join(' · ')}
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
      />
    </>
  )

  return (
    <div>
      <ViewHeader
        eyebrow="Catálogo"
        title="Platos"
        subtitle={subtitles[section]}
      />

      <div className="px-5 pb-4">
        <Segmented
          ariaLabel="Sección del catálogo"
          options={SECTIONS}
          value={section}
          onChange={setSection}
        />
      </div>

      {section === 'platos' ? renderDishes() : null}
      {section === 'ingredientes' ? <IngredientsPanel /> : null}
      {section === 'proteinas' ? <ProteinsPanel /> : null}
    </div>
  )
}
