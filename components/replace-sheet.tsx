'use client'

import { Check } from 'lucide-react'
import { ProteinChip } from '@/components/protein-chip'
import { Sheet } from '@/components/sheet'
import { DAY_NAMES, getWeekKey } from '@/lib/dates'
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

  if (dayIndex === null) return null

  const currentWeek = getWeekKey(new Date())
  const plan = data.plans[weekKey]
  const currentId = plan?.days[dayIndex].dishId ?? null
  const usedElsewhere = new Set(
    plan?.days.filter((_, index) => index !== dayIndex).map((day) => day.dishId),
  )
  const excluded = getExcludedDishIds(
    data.plans,
    weekKey,
    data.settings.exclusionWeeks,
    currentWeek,
  )
  const candidates = data.dishes
    .filter((dish) => dish.isActive && !usedElsewhere.has(dish.id))
    .sort(
      (a, b) =>
        Number(excluded.has(a.id)) - Number(excluded.has(b.id)) ||
        a.name.localeCompare(b.name, 'es'),
    )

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
            Todos tus platos activos ya están en otros días. Añade más en la pestaña Platos.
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
                      {dish.proteinId ? <ProteinChip proteinId={dish.proteinId} /> : null}
                      {excluded.has(dish.id) ? (
                        <span className="text-xs text-muted-foreground">Reciente o ya planificado</span>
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
