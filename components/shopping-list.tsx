'use client'

import { CalendarCheck, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Accordion } from '@/components/accordion'
import { ConfirmSheet } from '@/components/confirm-sheet'
import { SearchField } from '@/components/search-field'
import { Sheet } from '@/components/sheet'
import { ShoppingLine } from '@/components/shopping-line'
import { formatWeekRange, getWeekKey, toISODate } from '@/lib/dates'
import { cleanName, normalizeName } from '@/lib/normalize'
import {
  LEVELS,
  getAcceptedPlans,
  getCoveredIngredients,
  getProductStatus,
  getTargetProduct,
  getWeekLines,
  levelLabel,
  type ShoppingTarget,
} from '@/lib/shopping'
import { useApp } from '@/lib/store'
import type { ShoppingSection } from '@/lib/types'

interface Line {
  key: string
  target: ShoppingTarget
  name: string
  detail?: string
  note?: string | null
  done: boolean
}

interface Group {
  key: string
  title: string
  lines: Line[]
}

function dishCountLabel(count: number): string | undefined {
  if (count === 0) return undefined
  return count === 1 ? 'En 1 plato' : `En ${count} platos`
}

/** Vistas Cocina y Hogar de Compras (RN-46). */
export function ShoppingList({ section }: { section: ShoppingSection }) {
  const {
    data,
    checkItem,
    uncheckItem,
    setLevelOnCheck,
    skipShopping,
    addManualItem,
    deleteManualItem,
  } = useApp()
  const [unchecking, setUnchecking] = useState<Line | null>(null)
  const [leveling, setLeveling] = useState<ShoppingTarget | null>(null)
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')

  const today = toISODate(new Date())
  const currentWeek = getWeekKey(new Date())
  const isKitchen = section === 'kitchen'

  const weekGroups: Group[] = isKitchen
    ? getAcceptedPlans(data, currentWeek).map((plan) => ({
        key: plan.weekStart,
        title: `${plan.weekStart === currentWeek ? 'Esta semana' : 'Semana'} · ${formatWeekRange(plan.weekStart)}`,
        lines: getWeekLines(data, plan, today).map((line) => ({
          key: line.ingredientId,
          target: { kind: 'week', weekStart: plan.weekStart, ingredientId: line.ingredientId },
          name: line.name,
          detail: dishCountLabel(line.dishCount),
          note: line.note,
          done: line.done,
        })),
      }))
    : []

  const covered = getCoveredIngredients(data, currentWeek, today)
  const productGroups: Group[] = data.categories
    .filter((category) => category.isKitchen === isKitchen)
    .map((category) => ({
      key: category.id,
      title: isKitchen ? 'Se está acabando' : category.name,
      lines: data.products
        .filter((item) => item.categoryId === category.id)
        .filter((item) => !item.ingredientId || !covered.has(item.ingredientId))
        .flatMap((item): Line[] => {
          const status = getProductStatus(item, currentWeek)
          if (status !== 'pending' && status !== 'done') return []
          return [
            {
              key: item.id,
              target: { kind: 'product', id: item.id },
              name: item.name,
              detail: levelLabel(item.level),
              done: status === 'done',
            },
          ]
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'es')),
    }))
    .filter((group) => group.lines.length > 0)

  const manualLines: Line[] = data.manualItems
    .filter(
      (item) =>
        item.section === section && (item.doneWeek === null || item.doneWeek === currentWeek),
    )
    .map((item) => ({
      key: item.id,
      target: { kind: 'manual', id: item.id },
      name: item.name,
      done: item.doneWeek !== null,
    }))

  const pendingNames = new Set(
    [...weekGroups.flatMap((group) => group.lines), ...productGroups.flatMap((g) => g.lines), ...manualLines]
      .filter((line) => !line.done)
      .map((line) => normalizeName(line.name)),
  )
  const alreadyListed = pendingNames.has(normalizeName(draft))

  const needle = normalizeName(query)
  const searching = needle !== ''
  const matches = (lines: Line[]) =>
    lines.filter((line) => normalizeName(line.name).includes(needle))
  // Al buscar solo quedan las secciones con resultados.
  const isShown = (lines: Line[]) => !searching || matches(lines).length > 0
  const nothingFound =
    searching &&
    ![...weekGroups, ...productGroups].some((group) => isShown(group.lines)) &&
    !isShown(manualLines)

  const handleToggle = (line: Line) => {
    if (line.done) {
      setUnchecking(line)
      return
    }
    checkItem(line.target)
    const product = getTargetProduct(data, line.target)
    if (product && product.level !== 'in') setLeveling(line.target)
  }

  const handleAdd = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = cleanName(draft)
    if (!name || alreadyListed) return
    addManualItem(section, name)
    setDraft('')
  }

  const renderAction = (line: Line): ReactNode => {
    const { target } = line
    if (target.kind === 'manual') {
      return (
        <button
          type="button"
          onClick={() => deleteManualItem(target.id)}
          aria-label={`Eliminar ${line.name}`}
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-[18px]" aria-hidden="true" />
        </button>
      )
    }
    if (target.kind === 'product' && !line.done) {
      return (
        <button
          type="button"
          onClick={() => skipShopping(target.id)}
          aria-label={`Ahora no: ${line.name}`}
          className="min-h-11 shrink-0 rounded-lg px-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
        >
          Ahora no
        </button>
      )
    }
    return null
  }

  const renderLines = (allLines: Line[]) => {
    const lines = matches(allLines)
    const pending = lines.filter((line) => !line.done)
    const done = lines.filter((line) => line.done)
    const renderLine = (line: Line) => (
      <ShoppingLine
        key={line.key}
        name={line.name}
        detail={line.detail}
        note={line.note}
        done={line.done}
        onToggle={() => handleToggle(line)}
        action={renderAction(line)}
      />
    )
    return (
      <>
        {pending.length > 0 ? <ul>{pending.map(renderLine)}</ul> : null}
        {done.length > 0 ? (
          <>
            <p className="px-5 pb-1 pt-3 text-xs font-semibold text-muted-foreground">
              Listo ({done.length})
            </p>
            <ul>{done.map(renderLine)}</ul>
          </>
        ) : null}
      </>
    )
  }

  const progress = (lines: Line[]) =>
    lines.length > 0 ? `${lines.filter((line) => line.done).length} de ${lines.length}` : undefined

  const levelingProduct = leveling ? getTargetProduct(data, leveling) : undefined
  const uncheckingProduct = unchecking ? getTargetProduct(data, unchecking.target) : undefined

  return (
    <>
      <div className="px-5 pb-4">
        <SearchField value={query} onChange={setQuery} label="Buscar en la lista por nombre" />
      </div>

      {nothingFound ? (
        <p className="mx-5 rounded-3xl border border-dashed border-border bg-card px-6 py-8 text-center text-[15px] font-semibold text-balance">
          Nada en la lista coincide con «{query.trim()}»
        </p>
      ) : null}

      <div className={nothingFound ? 'hidden' : 'border-y border-border bg-card'}>
        {isKitchen && weekGroups.length === 0 && !searching ? (
          <div className="flex items-center gap-3 border-b border-border px-5 py-4">
            <CalendarCheck className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <p className="text-sm text-pretty text-muted-foreground">
              Cuando aceptes un plan en Semana, aquí saldrán sus ingredientes.
            </p>
          </div>
        ) : null}

        {weekGroups.map((group, index) => (
          <Accordion
            key={group.key}
            title={group.title}
            summary={progress(group.lines)}
            defaultOpen={index === 0}
            forceOpen={searching}
            hidden={!isShown(group.lines)}
          >
            {group.lines.length > 0 ? (
              renderLines(group.lines)
            ) : (
              <p className="px-5 text-sm text-muted-foreground">No queda nada por preparar.</p>
            )}
          </Accordion>
        ))}

        {productGroups.map((group) => (
          <Accordion
            key={group.key}
            title={group.title}
            summary={progress(group.lines)}
            forceOpen={searching}
            hidden={!isShown(group.lines)}
          >
            {renderLines(group.lines)}
          </Accordion>
        ))}
        {productGroups.length === 0 && !searching ? (
          <p className="border-b border-border px-5 py-4 text-sm text-pretty text-muted-foreground">
            {isKitchen
              ? 'No se está acabando nada más de Cocina.'
              : 'No se está acabando nada de las demás categorías.'}
          </p>
        ) : null}

        <Accordion
          title="Añadido a mano"
          summary={progress(manualLines)}
          forceOpen={searching}
          hidden={!isShown(manualLines)}
        >
          {renderLines(manualLines)}
          <form onSubmit={handleAdd} hidden={searching} className="mt-1 px-5 pb-2">
            <div className="flex gap-2">
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Añadir algo más"
                aria-label="Añadir a la lista"
                aria-invalid={alreadyListed ? true : undefined}
                autoComplete="off"
                enterKeyHint="done"
                className="min-h-12 min-w-0 flex-1 rounded-xl border border-input bg-card px-3.5 text-base outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-3 focus:ring-primary/15"
              />
              <button
                type="submit"
                aria-label="Añadir"
                disabled={!draft.trim() || alreadyListed}
                className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition disabled:opacity-40"
              >
                <Plus className="size-5" aria-hidden="true" />
              </button>
            </div>
            {alreadyListed ? (
              <p role="alert" className="mt-1.5 text-sm font-medium text-destructive">
                Ya está en la lista.
              </p>
            ) : null}
          </form>
        </Accordion>
      </div>

      <ConfirmSheet
        open={unchecking !== null}
        onClose={() => setUnchecking(null)}
        title={`¿Desmarcar «${unchecking?.name ?? ''}»?`}
        description={
          uncheckingProduct
            ? 'Volverá a estar pendiente. Si al marcarlo cambiaste su nivel en la despensa, recuperará el anterior.'
            : 'Volverá a estar pendiente en la lista.'
        }
        confirmLabel="Desmarcar"
        onConfirm={() => {
          if (unchecking) uncheckItem(unchecking.target)
        }}
      />

      <Sheet
        open={leveling !== null}
        onClose={() => setLeveling(null)}
        title="¿Actualizar la despensa?"
        description={
          levelingProduct
            ? `${levelingProduct.name} está en «${levelLabel(levelingProduct.level)}». ¿Cómo queda ahora?`
            : undefined
        }
      >
        <div className="flex flex-col gap-2">
          {LEVELS.filter((item) => item.value !== levelingProduct?.level).map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => {
                if (leveling) setLevelOnCheck(leveling, item.value)
                setLeveling(null)
              }}
              className={
                item.value === 'in'
                  ? 'min-h-12 rounded-2xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground'
                  : 'min-h-12 rounded-2xl border border-border bg-card px-4 text-[15px] font-semibold transition hover:bg-muted'
              }
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setLeveling(null)}
            className="min-h-12 rounded-2xl px-4 text-[15px] font-semibold text-muted-foreground transition hover:bg-muted"
          >
            Dejar como está
          </button>
        </div>
      </Sheet>
    </>
  )
}
