'use client'

import { Check } from 'lucide-react'
import { useMemo } from 'react'
import { MeatChip } from '@/components/meat-chip'
import { Sheet } from '@/components/sheet'
import { DAY_NAMES } from '@/lib/dates'
import { getExcludedDishIds } from '@/lib/planner'
import { useApp } from '@/lib/store'
import { cn } from '@/lib/utils'

interface ReplaceSheetProps {
  open: boolean
  onClose: () => void
  weekKey: string
  dayIndex: number | null
  onSelect: (dishId: string) => void
}

export function ReplaceSheet({ open, onClose, weekKey, dayIndex, onSelect }: ReplaceSheetProps) {
  const { data } = useApp()

  const { candidates, excluded, currentId } = useMemo(() => {
    if (!data || dayIndex === null) {
      return { candidates: [], excluded: new Set<string>(), currentId: null as string | null }
    }
    const plan = data.plans[weekKey]
    const usedElsewhere = new Set(
      (plan?.days ?? []).filter((id, index): id is string => Boolean(id) && index !== dayIndex),
    )
    const excludedIds = getExcludedDishIds(data.history, weekKey, data.settings.exclusionWeeks)
    const list = data.dishes
      .filter((dish) => !usedElsewhere.has(dish.id))
      .sort((a, b) => {
        const aRecent = excludedIds.has(a.id) ? 1 : 0
        const bRecent = excludedIds.has(b.id) ? 1 : 0
        if (aRecent !== bRecent) return aRecent - bRecent
        return a.name.localeCompare(b.name, 'es')
      })
    return {
      candidates: list,
      excluded: excludedIds,
      currentId: plan?.days[dayIndex] ?? null,
    }
  }, [data, weekKey, dayIndex])

  if (!data || dayIndex === null) return null

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Elegir plato"
      description={`Almuerzo del ${DAY_NAMES[dayIndex].toLowerCase()}.`}
    >
      {candidates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border px-5 py-8 text-center">
          <p className="text-[15px] font-semibold text-balance">No hay otros platos disponibles</p>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Todos tus platos ya están asignados en otros días. Añade más en la pestaña Platos.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {candidates.map((dish) => {
            const active = dish.id === currentId
            return (
              <li key={dish.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(dish.id)
                    onClose()
                  }}
                  className={cn(
                    'flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition',
                    active
                      ? 'border-primary bg-accent'
                      : 'border-border bg-card hover:bg-muted',
                  )}
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold leading-snug text-pretty">
                      {dish.name}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-2">
                      <MeatChip meat={dish.meat} />
                      {excluded.has(dish.id) ? (
                        <span className="text-xs text-muted-foreground">Reciente</span>
                      ) : null}
                    </span>
                  </span>
                  {active ? (
                    <Check className="size-5 shrink-0 text-primary" aria-hidden="true" />
                  ) : null}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Sheet>
  )
}
