'use client'

import { Check, Shuffle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Segmented } from '@/components/segmented'
import { Sheet } from '@/components/sheet'
import { getWeekKey } from '@/lib/dates'
import {
  generatePlan,
  getCandidates,
  getExcludedDishIds,
  getNeededDays,
  missingDishesMessage,
} from '@/lib/planner'
import { useApp } from '@/lib/store'
import { MAX_EXCLUSION_WEEKS, MIN_EXCLUSION_WEEKS } from '@/lib/types'
import { cn } from '@/lib/utils'

interface GenerateSheetProps {
  open: boolean
  onClose: () => void
  weekKey: string
  /** «esta semana» o «la semana del 28 dic al 2 ene» */
  weekTitle: string
  hasPlan: boolean
  onGenerate: (dishIds: (string | null)[]) => void
}

const WEEK_OPTIONS = Array.from(
  { length: MAX_EXCLUSION_WEEKS - MIN_EXCLUSION_WEEKS + 1 },
  (_, index) => {
    const value = MIN_EXCLUSION_WEEKS + index
    return { value, label: `${value} sem` }
  },
)

export function GenerateSheet({
  open,
  onClose,
  weekKey,
  weekTitle,
  hasPlan,
  onGenerate,
}: GenerateSheetProps) {
  const { data } = useApp()
  const [exclusionWeeks, setExclusionWeeks] = useState(2)
  const [includeSaturday, setIncludeSaturday] = useState(false)

  useEffect(() => {
    if (!open) return
    setExclusionWeeks(data.settings.exclusionWeeks)
    setIncludeSaturday(false)
  }, [open, data.settings.exclusionWeeks])

  const excluded = getExcludedDishIds(
    data.plans,
    weekKey,
    exclusionWeeks,
    getWeekKey(new Date()),
  )
  const candidates = getCandidates(data.dishes, excluded)
  const needed = getNeededDays(includeSaturday)
  const enough = candidates.length >= needed

  const handleGenerate = () => {
    const result = generatePlan(candidates, includeSaturday)
    if (!result.ok) return
    onGenerate(result.dishIds)
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Generar plan"
      description={`Almuerzos de ${weekTitle}.`}
      footer={
        <div className="flex flex-col gap-2.5">
          {hasPlan ? (
            <p className="text-center text-xs text-muted-foreground">
              Se reemplazará el plan actual de {weekTitle}.
            </p>
          ) : null}
          <button
            type="button"
            disabled={!enough}
            onClick={handleGenerate}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground transition active:scale-[0.99] disabled:opacity-50"
          >
            <Shuffle className="size-[18px]" aria-hidden="true" />
            {hasPlan ? 'Generar de nuevo' : 'Generar plan'}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <section>
          <h3 className="text-sm font-semibold">Ventana de exclusión</h3>
          <p className="mt-0.5 text-xs text-pretty text-muted-foreground">
            Evita los platos cocinados o planificados en las semanas anteriores.
          </p>
          <Segmented
            ariaLabel="Semanas de exclusión"
            options={WEEK_OPTIONS}
            value={exclusionWeeks}
            onChange={setExclusionWeeks}
            className="mt-3"
          />
        </section>

        <section>
          <button
            type="button"
            role="checkbox"
            aria-checked={includeSaturday}
            onClick={() => setIncludeSaturday((value) => !value)}
            className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-left transition hover:bg-muted"
          >
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-lg border transition',
                includeSaturday
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-input bg-card',
              )}
              aria-hidden="true"
            >
              {includeSaturday ? <Check className="size-4" strokeWidth={3} /> : null}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold">Incluir sábado</span>
              <span className="block text-xs text-muted-foreground">
                Añade un sexto día al plan.
              </span>
            </span>
          </button>
        </section>

        <div
          role="status"
          className={cn('rounded-2xl p-3.5', enough ? 'bg-secondary' : 'bg-destructive/10')}
        >
          <p className={cn('text-sm font-semibold text-pretty', !enough && 'text-destructive')}>
            {enough
              ? `${candidates.length} platos disponibles para ${needed} días`
              : missingDishesMessage(candidates.length, needed)}
          </p>
          {enough ? null : (
            <p className="mt-0.5 text-xs text-pretty text-muted-foreground">
              Reduce la ventana de exclusión o añade más platos.
            </p>
          )}
        </div>
      </div>
    </Sheet>
  )
}
