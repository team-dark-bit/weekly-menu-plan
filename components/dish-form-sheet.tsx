'use client'

import { Plus, X } from 'lucide-react'
import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Sheet } from '@/components/sheet'
import { formatShortDay, formatWeekRange, getWeekKey, startOfDay, toISODate } from '@/lib/dates'
import { isDemo } from '@/lib/demo'
import { cleanName, normalizeName } from '@/lib/normalize'
import { getDayDate, getPendingDays } from '@/lib/planner'
import { getDishEditImpact, type DishEditImpact } from '@/lib/shopping'
import { useApp } from '@/lib/store'
import type { Dish } from '@/lib/types'
import { cn } from '@/lib/utils'

interface DishFormSheetProps {
  open: boolean
  dish: Dish | null
  onClose: () => void
}

const MAX_SUGGESTIONS = 5
const MIN_SIMILAR_LENGTH = 3
const INPUT_CLASS =
  'min-h-12 w-full rounded-xl border border-input bg-card px-3.5 text-base outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-3 focus:ring-primary/15 aria-invalid:border-destructive'

function hasName(names: string[], name: string): boolean {
  return names.some((item) => normalizeName(item) === normalizeName(name))
}

/** Se parece si contiene lo escrito o comparte alguna palabra que no sea muy corta. */
function isSimilar(candidate: string, typed: string): boolean {
  const target = normalizeName(candidate)
  const text = normalizeName(typed)
  if (text.length < MIN_SIMILAR_LENGTH) return false
  const words = target.split(' ')
  return (
    target.includes(text) || text.split(' ').some((word) => word.length > 3 && words.includes(word))
  )
}

export function DishFormSheet({ open, dish, onClose }: DishFormSheetProps) {
  const { data, saveDish, setDishActive } = useApp()
  const [name, setName] = useState('')
  const [protein, setProtein] = useState('')
  const [ingredients, setIngredients] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [confirming, setConfirming] = useState(false)
  /** Semanas aceptadas que cambiarían al guardar (RN-49g). */
  const [impact, setImpact] = useState<DishEditImpact[]>([])

  useEffect(() => {
    if (!open) return
    setName(dish?.name ?? '')
    setProtein(dish?.protein ?? '')
    setIngredients(
      data.ingredients
        .filter((item) => dish?.ingredientIds.includes(item.id))
        .map((item) => item.name),
    )
    setDraft('')
    setSubmitted(false)
    setConfirming(false)
    setImpact([])
    // Solo al abrir: un cambio de datos no debe pisar lo que se está escribiendo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, dish])

  const today = startOfDay(new Date())
  const others = data.dishes.filter((item) => item.id !== dish?.id)
  const duplicate = others.find((item) => normalizeName(item.name) === normalizeName(name))
  const nameChanged = normalizeName(name) !== normalizeName(dish?.name ?? '')
  const similar =
    nameChanged && !duplicate
      ? others.filter((item) => isSimilar(item.name, name)).slice(0, MAX_SUGGESTIONS)
      : []
  const error = duplicate
    ? `Ya existe «${duplicate.name}»${duplicate.isActive ? '' : ' (inactivo)'}.`
    : submitted && !name.trim()
      ? 'Escribe un nombre para el plato.'
      : null

  const proteins = [...new Set(data.dishes.flatMap((item) => item.protein ?? []))]
    .filter(
      (item) => item !== protein && normalizeName(item).includes(normalizeName(protein)),
    )
    .sort((a, b) => a.localeCompare(b, 'es'))

  const needle = normalizeName(draft)
  const suggestions = needle
    ? data.ingredients
        .filter(
          (item) => normalizeName(item.name).includes(needle) && !hasName(ingredients, item.name),
        )
        .slice(0, MAX_SUGGESTIONS)
    : []
  const canCreate =
    needle !== '' &&
    !hasName(ingredients, draft) &&
    !hasName(
      data.ingredients.map((item) => item.name),
      draft,
    )

  const pendingDays = dish
    ? getPendingDays(data.plans, dish.id, getWeekKey(today)).map((ref) =>
        formatShortDay(getDayDate(ref.weekStart, ref.dayIndex), today),
      )
    : []

  /** Añade el nombre usando la forma ya guardada si el ingrediente existe. */
  const withIngredient = (current: string[], raw: string): string[] => {
    const cleaned = cleanName(raw)
    if (!cleaned || hasName(current, cleaned)) return current
    const existing = data.ingredients.find(
      (item) => normalizeName(item.name) === normalizeName(cleaned),
    )
    return [...current, existing?.name ?? cleaned]
  }

  const addIngredient = (raw: string) => {
    setIngredients((current) => withIngredient(current, raw))
    setDraft('')
  }

  const handleDraftKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addIngredient(draft)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    if (!name.trim() || duplicate) return
    // Sin la pestaña Compras no hay lista a la que avisar.
    const changes =
      dish && isDemo
        ? getDishEditImpact(
            data,
            dish.id,
            withIngredient(ingredients, draft),
            getWeekKey(today),
            toISODate(today),
          )
        : []
    if (changes.length > 0) setImpact(changes)
    else save()
  }

  const save = () => {
    saveDish(dish?.id ?? null, {
      name: cleanName(name),
      protein: cleanName(protein) || null,
      ingredientNames: withIngredient(ingredients, draft),
    })
    onClose()
  }

  const toggleActive = () => {
    if (!dish) return
    if (dish.isActive && pendingDays.length > 0 && !confirming) {
      setConfirming(true)
      return
    }
    setDishActive(dish.id, !dish.isActive)
    onClose()
  }

  if (confirming && dish) {
    return (
      <Sheet
        open={open}
        onClose={onClose}
        title={`¿Desactivar «${dish.name}»?`}
        footer={
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={toggleActive}
              className="min-h-12 w-full rounded-2xl bg-destructive px-4 text-[15px] font-semibold text-destructive-foreground"
            >
              Desactivar y quitar de esos días
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="min-h-12 w-full rounded-2xl border border-border bg-card px-4 text-[15px] font-semibold"
            >
              Cancelar
            </button>
          </div>
        }
      >
        <p className="text-[15px] font-semibold">Está en: {pendingDays.join(', ')}</p>
        <p className="mt-1 text-[15px] leading-relaxed text-pretty text-muted-foreground">
          Esos días quedarán vacíos. Los días ya cocinados no cambian.
        </p>
      </Sheet>
    )
  }

  if (impact.length > 0) {
    return (
      <Sheet
        open={open}
        onClose={onClose}
        title="Este plato está en un plan aceptado"
        description="Al guardar cambiará la lista de Compras."
        footer={
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={save}
              className="min-h-12 w-full rounded-2xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground"
            >
              Guardar cambios
            </button>
            <button
              type="button"
              onClick={() => setImpact([])}
              className="min-h-12 w-full rounded-2xl border border-border bg-card px-4 text-[15px] font-semibold"
            >
              Seguir editando
            </button>
          </div>
        }
      >
        <ul className="flex flex-col gap-3 text-[15px] leading-relaxed">
          {impact.map((item) => (
            <li key={item.weekStart}>
              <p className="font-semibold">Semana {formatWeekRange(item.weekStart)}</p>
              {item.entering.length > 0 ? <p>Entra: {item.entering.join(', ')}</p> : null}
              {item.leaving.length > 0 ? <p>Sale: {item.leaving.join(', ')}</p> : null}
              {item.entering.length + item.leaving.length === 0 ? (
                <p className="text-muted-foreground">
                  No entra ni sale nada; solo cambia en cuántos platos se usa.
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      </Sheet>
    )
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={dish ? 'Editar plato' : 'Nuevo plato'}
      footer={
        <div className="flex flex-col gap-2">
          <button
            type="submit"
            form="dish-form"
            disabled={Boolean(duplicate)}
            className="min-h-12 w-full rounded-2xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground transition active:scale-[0.99] disabled:opacity-50"
          >
            {dish ? 'Guardar cambios' : 'Guardar plato'}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-12 flex-1 rounded-2xl border border-border bg-card px-4 text-[15px] font-semibold text-foreground transition hover:bg-muted"
            >
              Cancelar
            </button>
            {dish ? (
              <button
                type="button"
                onClick={toggleActive}
                className={cn(
                  'min-h-12 flex-1 rounded-2xl px-4 text-[15px] font-semibold transition',
                  dish.isActive
                    ? 'bg-destructive/10 text-destructive hover:bg-destructive/15'
                    : 'bg-accent text-accent-foreground',
                )}
              >
                {dish.isActive ? 'Desactivar' : 'Activar'}
              </button>
            ) : null}
          </div>
        </div>
      }
    >
      <form id="dish-form" onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <div>
          <label htmlFor="dish-name" className="text-sm font-semibold">
            Nombre
          </label>
          <input
            id="dish-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="p. ej. Lentejas con chorizo"
            autoComplete="off"
            enterKeyHint="next"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'dish-name-error' : undefined}
            className={cn(INPUT_CLASS, 'mt-2')}
          />
          {error ? (
            <p
              id="dish-name-error"
              role="alert"
              className="mt-1.5 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          ) : null}
          {similar.length > 0 ? (
            <p className="mt-1.5 text-xs text-pretty text-muted-foreground">
              Parecidos: {similar.map((item) => item.name).join(' · ')}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="dish-protein" className="text-sm font-semibold">
            Proteína <span className="font-normal text-muted-foreground">(opcional)</span>
          </label>
          <input
            id="dish-protein"
            value={protein}
            onChange={(event) => setProtein(event.target.value)}
            placeholder="p. ej. Pollo"
            autoComplete="off"
            enterKeyHint="next"
            className={cn(INPUT_CLASS, 'mt-2')}
          />
          {proteins.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {proteins.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setProtein(item)}
                  className="min-h-11 rounded-full border border-border bg-card px-4 text-sm font-medium transition hover:bg-muted"
                >
                  {item}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div>
          <label htmlFor="ingredient-input" className="text-sm font-semibold">
            Ingredientes <span className="font-normal text-muted-foreground">(opcional)</span>
          </label>
          {ingredients.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-2" aria-label="Ingredientes añadidos">
              {ingredients.map((ingredient) => (
                <li
                  key={ingredient}
                  className="inline-flex items-center rounded-full bg-secondary pl-3.5 text-sm font-medium text-secondary-foreground"
                >
                  {ingredient}
                  <button
                    type="button"
                    onClick={() =>
                      setIngredients((current) => current.filter((item) => item !== ingredient))
                    }
                    aria-label={`Quitar ${ingredient}`}
                    className="flex size-11 items-center justify-center rounded-full text-muted-foreground transition hover:text-foreground"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <input
            id="ingredient-input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleDraftKeyDown}
            placeholder="Busca o crea, p. ej. cebolla"
            autoComplete="off"
            enterKeyHint="done"
            className={cn(INPUT_CLASS, 'mt-2')}
          />
          {suggestions.length > 0 || canCreate ? (
            <ul className="mt-2 divide-y divide-border overflow-hidden rounded-xl border border-border">
              {suggestions.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => addIngredient(item.name)}
                    className="min-h-11 w-full px-3.5 text-left text-[15px] transition hover:bg-muted"
                  >
                    {item.name}
                  </button>
                </li>
              ))}
              {canCreate ? (
                <li>
                  <button
                    type="button"
                    onClick={() => addIngredient(draft)}
                    className="flex min-h-11 w-full items-center gap-2 px-3.5 text-left text-[15px] font-semibold text-primary transition hover:bg-accent"
                  >
                    <Plus className="size-4 shrink-0" aria-hidden="true" />
                    Crear «{cleanName(draft)}»
                  </button>
                </li>
              ) : null}
            </ul>
          ) : null}
        </div>
      </form>
    </Sheet>
  )
}
