'use client'

import { Info, LogOut } from 'lucide-react'
import { Segmented } from '@/components/segmented'
import { ViewHeader } from '@/components/view-header'
import { signOut } from '@/lib/auth'
import { useApp } from '@/lib/store'
import { MAX_EXCLUSION_WEEKS, MIN_EXCLUSION_WEEKS } from '@/lib/types'

const WEEK_OPTIONS = Array.from(
  { length: MAX_EXCLUSION_WEEKS - MIN_EXCLUSION_WEEKS + 1 },
  (_, index) => {
    const value = MIN_EXCLUSION_WEEKS + index
    return { value, label: `${value} sem` }
  },
)

export function SettingsView() {
  const { data, setExclusionWeeks } = useApp()

  return (
    <div>
      <ViewHeader eyebrow="Preferencias" title="Ajustes" />

      <div className="flex flex-col gap-4 px-5">
        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="text-[15px] font-semibold">Ventana de exclusión por defecto</h2>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Al generar un plan se evitarán los platos cocinados o planificados en las semanas
            anteriores que indiques aquí. Puedes cambiarlo en cada generación.
          </p>
          <Segmented
            ariaLabel="Semanas de exclusión por defecto"
            options={WEEK_OPTIONS}
            value={data.settings.exclusionWeeks}
            onChange={setExclusionWeeks}
            className="mt-3"
          />
        </section>

        <button
          type="button"
          onClick={signOut}
          className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 text-left text-[15px] font-semibold transition hover:bg-muted"
        >
          <LogOut className="size-[18px] text-primary" aria-hidden="true" />
          Cerrar sesión
        </button>

        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">
            <Info className="size-4 text-primary" aria-hidden="true" />
            Acerca de
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">
            Menú Semanal 2.0. Tus platos y planes se guardan en tu cuenta, así que los verás en cualquier
            dispositivo donde entres.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">
            Para usarla como una app en el iPhone: abre esta página en Safari, toca Compartir y
            elige «Añadir a pantalla de inicio».
          </p>
        </section>
      </div>

    </div>
  )
}
