'use client'

import { CalendarPlus, Check, Shuffle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ConfirmSheet } from '@/components/confirm-sheet'
import { GenerateSheet } from '@/components/generate-sheet'
import { MoveSheet } from '@/components/move-sheet'
import { ProteinChip } from '@/components/protein-chip'
import { ReplaceSheet } from '@/components/replace-sheet'
import { ViewHeader } from '@/components/view-header'
import { WeekSelector } from '@/components/week-selector'
import {
  DAY_SHORT,
  addWeeks,
  formatWeekRange,
  formatWeekRangePhrase,
  getWeekDates,
  getWeekKey,
  startOfDay,
  startOfWeek,
  toISODate,
} from '@/lib/dates'
import { isCooked } from '@/lib/planner'
import { useApp } from '@/lib/store'
import { cn } from '@/lib/utils'

const WEEK_OFFSETS = [0, 1, 2, 3] as const

export function WeekView() {
  const { data, replacePlan, acceptPlan, setDayDish, markCooked, unmarkCooked } = useApp()
  const [weekOffset, setWeekOffset] = useState<(typeof WEEK_OFFSETS)[number]>(0)
  const [generateOpen, setGenerateOpen] = useState(false)
  const [pickerDay, setPickerDay] = useState<number | null>(null)
  const [movingDay, setMovingDay] = useState<number | null>(null)
  const [acceptOpen, setAcceptOpen] = useState(false)
  /** Semana sin plan que se está rellenando a mano. */
  const [manualWeek, setManualWeek] = useState<string | null>(null)

  const today = startOfDay(new Date())
  const todayIso = toISODate(today)
  const monday = startOfWeek(today)

  const weekOptions = WEEK_OFFSETS.map((offset) => {
    const key = getWeekKey(addWeeks(monday, offset))
    return { value: offset, label: offset === 0 ? 'Esta semana' : formatWeekRange(key) }
  })

  const weekKey = getWeekKey(addWeeks(monday, weekOffset))
  const weekDates = useMemo(() => getWeekDates(weekKey), [weekKey])
  const weekPhrase = formatWeekRangePhrase(weekKey)
  const weekTitle = weekOffset === 0 ? 'esta semana' : `la semana ${weekPhrase}`

  const dishById = useMemo(
    () => new Map(data.dishes.map((dish) => [dish.id, dish])),
    [data.dishes],
  )

  const plan = data.plans[weekKey]
  const accepted = plan?.status === 'accepted'
  const assignedCount = plan?.days.filter((day) => day.dishId).length ?? 0
  const emptyWeekdays = plan?.days.slice(0, 5).filter((day) => !day.dishId).length ?? 0

  return (
    <div>
      <ViewHeader
        eyebrow="Planificador"
        title="Semana"
        subtitle={
          <>
            {formatWeekRange(weekKey)}
            <span
              className={cn(
                'ml-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold',
                accepted
                  ? 'bg-primary text-primary-foreground'
                  : plan
                    ? 'bg-accent text-accent-foreground'
                    : 'bg-secondary text-muted-foreground',
              )}
            >
              {accepted ? 'Aceptado' : plan ? 'Borrador' : 'Sin plan'}
            </span>
          </>
        }
      />

      <div className="px-5">
        <WeekSelector
          options={weekOptions}
          value={weekOffset}
          onChange={(value) => {
            setWeekOffset(value as (typeof WEEK_OFFSETS)[number])
            setManualWeek(null)
          }}
        />
      </div>

      {!plan && manualWeek !== weekKey ? (
        <div className="mx-5 mt-5 flex flex-col items-center rounded-3xl border border-dashed border-border bg-card px-6 py-10 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
            <CalendarPlus className="size-7" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-balance">
            {weekOffset === 0
              ? 'Esta semana está sin planificar'
              : `La semana ${weekPhrase} está sin planificar`}
          </h2>
          <p className="mt-1.5 max-w-xs text-sm text-pretty text-muted-foreground">
            Genera un plan aleatorio según tus preferencias o asigna platos a mano en cada día.
          </p>
          <button
            type="button"
            onClick={() => setGenerateOpen(true)}
            disabled={data.dishes.length === 0}
            className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-[15px] font-semibold text-primary-foreground transition active:scale-[0.99] disabled:opacity-50"
          >
            <Shuffle className="size-[18px]" aria-hidden="true" />
            Generar aleatorio
          </button>
          <button
            type="button"
            onClick={() => setManualWeek(weekKey)}
            disabled={data.dishes.length === 0}
            className="mt-2 min-h-12 w-full rounded-2xl border border-border bg-card px-5 text-[15px] font-semibold transition hover:bg-muted disabled:opacity-50"
          >
            Asignar a mano
          </button>
          {data.dishes.length === 0 ? (
            <p className="mt-3 text-xs text-pretty text-muted-foreground">
              Añade platos en la pestaña Platos para poder generar un plan.
            </p>
          ) : null}
        </div>
      ) : (
        <>
          <ul className="mt-5 flex flex-col gap-3 px-5">
            {weekDates.map((date, index) => {
              const day = plan?.days[index]
              const dish = day?.dishId ? dishById.get(day.dishId) : undefined
              const cooked = day ? isCooked(day) : false
              // Un día cocinado conserva el nombre que tenía el plato (RN-27).
              const name = day?.cookedDishName ?? dish?.name
              const canToggleCooked = accepted && toISODate(date) <= todayIso
              const isToday = toISODate(date) === todayIso
              const isSaturday = index === 5

              return (
                <li
                  key={date.toISOString()}
                  className={cn(
                    'rounded-2xl border bg-card p-4 transition-colors',
                    isToday ? 'border-primary/40 ring-1 ring-primary/15' : 'border-border',
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        'flex size-12 shrink-0 flex-col items-center justify-center rounded-xl',
                        isToday
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-secondary-foreground',
                      )}
                    >
                      <span className="text-[10px] font-bold uppercase leading-none tracking-wide">
                        {DAY_SHORT[index]}
                      </span>
                      <span className="mt-0.5 text-base font-bold leading-none">
                        {date.getDate()}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      {name ? (
                        <>
                          <p className="text-[15px] font-semibold leading-snug text-pretty">
                            {name}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                            {dish?.proteinId ? <ProteinChip proteinId={dish.proteinId} /> : null}
                            {isToday ? (
                              <span className="text-xs font-semibold text-primary">Hoy</span>
                            ) : null}
                            {cooked ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                                <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                                Cocinado
                              </span>
                            ) : null}
                          </div>
                        </>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          {isSaturday ? 'Sábado libre' : 'Sin plato asignado'}
                        </p>
                      )}
                    </div>

                    {name && canToggleCooked ? (
                      <button
                        type="button"
                        onClick={() =>
                          cooked ? unmarkCooked(weekKey, index) : markCooked(weekKey, index)
                        }
                        aria-pressed={cooked}
                        aria-label={
                          cooked
                            ? `Desmarcar ${name} como cocinado`
                            : `Marcar ${name} como cocinado`
                        }
                        className={cn(
                          'flex size-11 shrink-0 items-center justify-center rounded-full border transition',
                          cooked
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-primary',
                        )}
                      >
                        <Check
                          className="size-5"
                          strokeWidth={cooked ? 3 : 2}
                          aria-hidden="true"
                        />
                      </button>
                    ) : null}
                  </div>

                  {dish && !cooked ? (
                    <div className="mt-1.5 flex items-center gap-1 pl-15">
                      <button
                        type="button"
                        onClick={() => setPickerDay(index)}
                        className="-ml-2 min-h-11 rounded-lg px-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
                      >
                        Cambiar
                      </button>
                      <span className="text-border" aria-hidden="true">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() => setMovingDay(index)}
                        className="min-h-11 rounded-lg px-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
                      >
                        Mover
                      </button>
                      <span className="text-border" aria-hidden="true">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() => setDayDish(weekKey, index, null)}
                        className="min-h-11 rounded-lg px-2 text-sm font-medium text-muted-foreground transition hover:text-destructive"
                      >
                        Quitar
                      </button>
                    </div>
                  ) : null}

                  {!dish ? (
                    <div className="mt-1.5 pl-15">
                      <button
                        type="button"
                        onClick={() => setPickerDay(index)}
                        className="-ml-2 min-h-11 rounded-lg px-2 text-sm font-semibold text-primary transition hover:bg-accent"
                      >
                        Asignar plato
                      </button>
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>

          {accepted ? null : (
            <div className="mt-4 flex flex-col gap-2 px-5 pb-4">
              <button
                type="button"
                onClick={() => setAcceptOpen(true)}
                disabled={assignedCount === 0}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-[15px] font-semibold text-primary-foreground transition active:scale-[0.99] disabled:opacity-50"
              >
                <Check className="size-[18px]" aria-hidden="true" />
                Aceptar plan
              </button>
              {assignedCount === 0 ? (
                <p className="text-center text-xs text-muted-foreground">
                  Asigna al menos un plato para poder aceptarlo.
                </p>
              ) : null}
              <button
                type="button"
                onClick={() => setGenerateOpen(true)}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-border bg-card px-5 text-[15px] font-semibold text-foreground transition hover:bg-muted"
              >
                <Shuffle className="size-[18px]" aria-hidden="true" />
                {plan ? 'Volver a generar' : 'Generar aleatorio'}
              </button>
            </div>
          )}
        </>
      )}

      <GenerateSheet
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        weekKey={weekKey}
        weekTitle={weekTitle}
        hasPlan={Boolean(plan)}
        onGenerate={(dishIds) => replacePlan(weekKey, dishIds)}
      />

      <MoveSheet weekKey={weekKey} dayIndex={movingDay} onClose={() => setMovingDay(null)} />

      <ConfirmSheet
        open={acceptOpen}
        onClose={() => setAcceptOpen(false)}
        title="¿Aceptar el plan?"
        description={`${
          emptyWeekdays === 0
            ? ''
            : emptyWeekdays === 1
              ? 'Queda 1 día sin plato. '
              : `Quedan ${emptyWeekdays} días sin plato. `
        }Ya no podrás volver a generarlo ni devolverlo a borrador, pero sí cambiar cada día y marcar lo cocinado.`}
        confirmLabel="Aceptar plan"
        onConfirm={() => acceptPlan(weekKey)}
      />

      <ReplaceSheet
        open={pickerDay !== null}
        onClose={() => setPickerDay(null)}
        weekKey={weekKey}
        dayIndex={pickerDay}
        onSelect={(dishId) => {
          if (pickerDay !== null) setDayDish(weekKey, pickerDay, dishId)
        }}
      />
    </div>
  )
}
