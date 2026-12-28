'use client'

import { ChevronRight, Database, Info, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ConfirmSheet } from '@/components/confirm-sheet'
import { Segmented } from '@/components/segmented'
import { ViewHeader } from '@/components/view-header'
import { useApp } from '@/lib/store'
import { MAX_EXCLUSION_WEEKS, MIN_EXCLUSION_WEEKS } from '@/lib/types'

const WEEK_OPTIONS = Array.from(
  { length: MAX_EXCLUSION_WEEKS - MIN_EXCLUSION_WEEKS + 1 },
  (_, index) => {
    const value = MIN_EXCLUSION_WEEKS + index
    return { value, label: `${value} sem` }
  },
)

type ConfirmAction = 'clear-history' | 'reset' | null

export function SettingsView() {
  const { data, setExclusionWeeks, clearHistory, resetData } = useApp()
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null)

  if (!data) return null

  return (
    <div>
      <ViewHeader eyebrow="Preferencias" title="Ajustes" />

      <div className="flex flex-col gap-4 px-5">
        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="text-[15px] font-semibold">Ventana de exclusión por defecto</h2>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Al generar un plan se evitarán los platos preparados en las últimas semanas
            indicadas aquí. Puedes cambiarlo en cada generación.
          </p>
          <Segmented
            ariaLabel="Semanas de exclusión por defecto"
            options={WEEK_OPTIONS}
            value={data.settings.exclusionWeeks}
            onChange={setExclusionWeeks}
            className="mt-3"
          />
        </section>

        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <h2 className="flex items-center gap-2 px-4 pb-1 pt-4 text-[15px] font-semibold">
            <Database className="size-4 text-primary" aria-hidden="true" />
            Datos
          </h2>
          <button
            type="button"
            onClick={() => setConfirmAction('clear-history')}
            disabled={data.history.length === 0}
            className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-muted disabled:opacity-50 disabled:hover:bg-transparent"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
              <Trash2 className="size-[18px]" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Vaciar historial</span>
              <span className="block text-xs text-pretty text-muted-foreground">
                Elimina todos los platos cocinados y desmarca los días.
              </span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
          <div className="mx-4 h-px bg-border" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setConfirmAction('reset')}
            className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-muted"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
              <RotateCcw className="size-[18px]" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Restablecer datos de ejemplo</span>
              <span className="block text-xs text-pretty text-muted-foreground">
                Vuelve a los 8 platos iniciales y borra planes e historial.
              </span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">
            <Info className="size-4 text-primary" aria-hidden="true" />
            Acerca de
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">
            Menú Semanal 1.0. Tus platos, planes e historial se guardan solo en este dispositivo.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">
            Para usarla como una app en el iPhone: abre esta página en Safari, toca Compartir y
            elige «Añadir a pantalla de inicio».
          </p>
        </section>
      </div>

      <ConfirmSheet
        open={confirmAction === 'clear-history'}
        onClose={() => setConfirmAction(null)}
        title="¿Vaciar el historial?"
        description="Se eliminarán todos los platos cocinados y se desmarcarán los días cocinados en los planes. Los platos y los planes se conservan."
        confirmLabel="Vaciar historial"
        destructive
        onConfirm={clearHistory}
      />

      <ConfirmSheet
        open={confirmAction === 'reset'}
        onClose={() => setConfirmAction(null)}
        title="¿Restablecer los datos de ejemplo?"
        description="Se borrarán tus platos, planes e historial y se recuperarán los 8 platos de ejemplo. Esta acción no se puede deshacer."
        confirmLabel="Restablecer"
        destructive
        onConfirm={resetData}
      />
    </div>
  )
}
