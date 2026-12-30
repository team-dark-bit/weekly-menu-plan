'use client'

import { CalendarRange, ChevronDown, History as HistoryIcon, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ConfirmSheet } from '@/components/confirm-sheet'
import { ProteinChip } from '@/components/protein-chip'
import { ViewHeader } from '@/components/view-header'
import { formatHistoryDate, getWeekKey, startOfDay } from '@/lib/dates'
import { getHistory } from '@/lib/planner'
import { useApp } from '@/lib/store'
import type { HistoryEntry } from '@/lib/types'
import { cn } from '@/lib/utils'

export function HistoryView() {
  const { data, unmarkCooked } = useApp()
  const [filterOpen, setFilterOpen] = useState(false)
  const [deleting, setDeleting] = useState<HistoryEntry | null>(null)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const today = startOfDay(new Date())

  const dishById = useMemo(
    () => new Map(data.dishes.map((dish) => [dish.id, dish])),
    [data.dishes],
  )

  const history = useMemo(() => getHistory(data.plans), [data.plans])

  const filtered = useMemo(() => {
    return history.filter(
      (entry) => (!from || entry.date >= from) && (!to || entry.date <= to),
    )
  }, [history, from, to])

  const groups = useMemo(() => {
    const map = new Map<string, HistoryEntry[]>()
    for (const entry of filtered) {
      const list = map.get(entry.date) ?? []
      list.push(entry)
      map.set(entry.date, list)
    }
    return Array.from(map.entries())
  }, [filtered])

  const total = history.length
  const hasFilter = Boolean(from || to)

  return (
    <div>
      <ViewHeader
        eyebrow="Registro"
        title="Historial"
        subtitle={
          total === 0
            ? 'Aún no hay platos cocinados'
            : total === 1
              ? '1 plato cocinado'
              : `${total} platos cocinados`
        }
      />

      <div className="px-5">
        <div className="rounded-2xl border border-border bg-card px-4">
          <button
            type="button"
            onClick={() => setFilterOpen((value) => !value)}
            aria-expanded={filterOpen}
            aria-controls="history-filter"
            className="flex min-h-12 w-full items-center gap-2 text-left text-sm font-semibold"
          >
            <CalendarRange className="size-4 text-primary" aria-hidden="true" />
            <span className="flex-1">Filtrar por fechas</span>
            {hasFilter ? <span className="text-xs text-primary">Activo</span> : null}
            <ChevronDown
              className={cn('size-4 transition-transform', filterOpen && 'rotate-180')}
              aria-hidden="true"
            />
          </button>
          <div
            id="history-filter"
            className={cn('flex-col gap-3 pb-4 pt-1', filterOpen ? 'flex' : 'hidden')}
          >
            <div className="min-w-0">
              <label htmlFor="history-from" className="block text-xs font-medium text-muted-foreground">
                Desde
              </label>
              <input
                id="history-from"
                type="date"
                value={from}
                max={to || undefined}
                onChange={(event) => {
                  const value = event.target.value
                  setFrom(value)
                  if (value && to && value > to) setTo(value)
                }}
                className="mt-1 min-h-11 w-full min-w-0 max-w-full rounded-xl border border-input bg-card px-3 text-base outline-none transition focus:border-primary focus:ring-3 focus:ring-primary/15"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="history-to" className="block text-xs font-medium text-muted-foreground">
                Hasta
              </label>
              <input
                id="history-to"
                type="date"
                value={to}
                min={from || undefined}
                onChange={(event) => {
                  const value = event.target.value
                  setTo(value)
                  if (value && from && value < from) setFrom(value)
                }}
                className="mt-1 min-h-11 w-full min-w-0 max-w-full rounded-xl border border-input bg-card px-3 text-base outline-none transition focus:border-primary focus:ring-3 focus:ring-primary/15"
              />
            </div>
          </div>
          {hasFilter && filterOpen ? (
            <button
              type="button"
              onClick={() => {
                setFrom('')
                setTo('')
              }}
              className="mb-2 min-h-11 rounded-lg px-2 -ml-2 text-sm font-semibold text-primary transition hover:bg-accent"
            >
              Limpiar filtros
            </button>
          ) : null}
        </div>
      </div>

      {total === 0 ? (
        <div className="mx-5 mt-5 flex flex-col items-center rounded-3xl border border-dashed border-border bg-card px-6 py-10 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
            <HistoryIcon className="size-7" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-balance">Todavía no has cocinado nada</h2>
          <p className="mt-1.5 max-w-xs text-sm text-pretty text-muted-foreground">
            Cuando marques un plato como cocinado en la pestaña Semana, aparecerá aquí con su
            fecha.
          </p>
        </div>
      ) : groups.length === 0 ? (
        <div className="mx-5 mt-5 rounded-3xl border border-dashed border-border bg-card px-6 py-8 text-center">
          <p className="text-[15px] font-semibold text-balance">
            No hay platos cocinados en ese rango de fechas
          </p>
          <button
            type="button"
            onClick={() => {
              setFrom('')
              setTo('')
            }}
            className="mt-4 min-h-11 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition hover:bg-muted"
          >
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="mt-5 flex flex-col gap-5 px-5">
          {groups.map(([date, entries]) => (
            <section key={date} aria-label={formatHistoryDate(date, today)}>
              <h2 className="px-1 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                {formatHistoryDate(date, today)}
              </h2>
              <ul className="mt-2 flex flex-col gap-2">
                {entries.map((entry) => {
                  const dish = dishById.get(entry.dishId)
                  return (
                    <li
                      key={entry.date}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card py-3 pl-4 pr-1.5"
                    >
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold leading-snug text-pretty">
                          {entry.dishName}
                        </p>
                        {dish?.proteinId ? (
                          <div className="mt-1">
                            <ProteinChip proteinId={dish.proteinId} />
                          </div>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleting(entry)}
                        aria-label={`Eliminar ${entry.dishName} del historial`}
                        className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-[18px]" aria-hidden="true" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <ConfirmSheet
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`¿Quitar «${deleting?.dishName ?? ''}» del historial?`}
        description={
          deleting && deleting.weekStart < getWeekKey(today)
            ? 'El día quedará como no cocinado. Es de una semana pasada, así que no podrás volver a marcarlo.'
            : 'El día quedará como no cocinado. Podrás volver a marcarlo desde Semana.'
        }
        confirmLabel="Quitar del historial"
        destructive
        onConfirm={() => {
          if (deleting) unmarkCooked(deleting.weekStart, deleting.dayIndex)
        }}
      />
    </div>
  )
}
