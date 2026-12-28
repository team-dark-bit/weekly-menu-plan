'use client'

import { Check, Shuffle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Segmented } from '@/components/segmented'
import { Sheet } from '@/components/sheet'
import { getCandidates } from '@/lib/planner'
import { useApp } from '@/lib/store'
import { MAX_EXCLUSION_WEEKS, MIN_EXCLUSION_WEEKS } from '@/lib/types'
import { cn } from '@/lib/utils'

export interface GeneratePreferences {
  exclusionWeeks: number
  includeSaturday: boolean
}

interface GenerateSheetProps {
  open: boolean
  onClose: () => void
  weekKey: string
  /** «esta semana» o «la semana del 28 dic al 2 ene» */
  weekTitle: string
  hasPlan: boolean
  onGenerate: (preferences: GeneratePreferences) => void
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
    if (!open || !data) return
    setExclusionWeeks(data.settings.exclusionWeeks)
    setIncludeSaturday(false)
  }, [open, data])

  const availableCount = useMemo(() => {
    if (!data) return 0
    return getCandidates(data.dishes, data.history, weekKey, exclusionWeeks).length
  }, [data, weekKey, exclusionWeeks])

  if (!data) return null

  const dayCount = includeSaturday ? 6 : 5
  const noDishes = data.dishes.length === 0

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
            disabled={noDishes}
            onClick={() => onGenerate({ exclusionWeeks, includeSaturday })}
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
            Evita los platos preparados en las últimas semanas.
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

        <div className="rounded-2xl bg-secondary p-3.5">
          <p className="text-sm font-semibold">
            {availableCount === 1
              ? '1 plato disponible con estos filtros'
              : `${availableCount} platos disponibles con estos filtros`}
          </p>
          <p className="mt-0.5 text-xs text-pretty text-muted-foreground">
            {noDishes
              ? 'Tu catálogo está vacío. Añade platos en la pestaña Platos.'
              : availableCount === 0
                ? 'No queda ninguno fuera de la ventana de exclusión: se reutilizarán platos recientes.'
                : availableCount < dayCount
                  ? `Se necesitan ${dayCount} platos para ${dayCount === 6 ? 'los seis días' : 'los cinco días'}; se completará con otros platos.`
                  : `Se asignarán ${dayCount} días sin repetir plato.`}
          </p>
        </div>
      </div>
    </Sheet>
  )
}
