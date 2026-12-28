'use client'

import { Sheet } from '@/components/sheet'
import { DAY_NAMES } from '@/lib/dates'
import { isCooked } from '@/lib/planner'
import { useApp } from '@/lib/store'

interface MoveSheetProps {
  weekKey: string
  /** Día de origen, o null si el panel está cerrado. */
  dayIndex: number | null
  onClose: () => void
}

export function MoveSheet({ weekKey, dayIndex, onClose }: MoveSheetProps) {
  const { data, moveDay } = useApp()
  const plan = data.plans[weekKey]
  if (dayIndex === null || !plan) return null

  const dishName = (id: string | null) => data.dishes.find((dish) => dish.id === id)?.name

  return (
    <Sheet
      open
      onClose={onClose}
      title={`Mover «${dishName(plan.days[dayIndex].dishId) ?? ''}»`}
      description={`Está en el ${DAY_NAMES[dayIndex].toLowerCase()}. Elige el día de destino.`}
    >
      <ul className="flex flex-col gap-2">
        {plan.days.map((day, index) => {
          if (index === dayIndex) return null
          const cooked = isCooked(day)
          const target = dishName(day.dishId)
          return (
            <li key={DAY_NAMES[index]}>
              <button
                type="button"
                disabled={cooked}
                onClick={() => {
                  moveDay(weekKey, dayIndex, index)
                  onClose()
                }}
                className="min-h-14 w-full rounded-2xl border border-border bg-card px-4 py-2.5 text-left transition enabled:hover:bg-muted disabled:opacity-50"
              >
                <span className="block text-[15px] font-semibold">{DAY_NAMES[index]}</span>
                <span className="block text-xs text-pretty text-muted-foreground">
                  {cooked
                    ? 'Ya cocinado, no se puede mover'
                    : target
                      ? `Se intercambia con «${target}»`
                      : 'Libre'}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
