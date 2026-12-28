'use client'

import { Plus, X } from 'lucide-react'
import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Sheet } from '@/components/sheet'
import type { DishInput } from '@/lib/store'
import { MEAT_LABELS, MEAT_TYPES, type Dish, type MeatType } from '@/lib/types'
import { cn } from '@/lib/utils'

interface DishFormSheetProps {
  open: boolean
  dish: Dish | null
  onClose: () => void
  onSave: (input: DishInput) => void
  onDelete: () => void
}

function mergeIngredients(current: string[], raw: string): string[] {
  const parts = raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  const next = [...current]
  for (const part of parts) {
    if (!next.some((item) => item.toLowerCase() === part.toLowerCase())) next.push(part)
  }
  return next
}

export function DishFormSheet({ open, dish, onClose, onSave, onDelete }: DishFormSheetProps) {
  const [name, setName] = useState('')
  const [meat, setMeat] = useState<MeatType>('ninguna')
  const [ingredients, setIngredients] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(dish?.name ?? '')
    setMeat(dish?.meat ?? 'ninguna')
    setIngredients(dish?.ingredients ?? [])
    setDraft('')
    setError(null)
    setConfirmingDelete(false)
  }, [open, dish])

  const addDraft = () => {
    if (!draft.trim()) return
    setIngredients((current) => mergeIngredients(current, draft))
    setDraft('')
  }

  const handleDraftKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addDraft()
    }
  }

  const removeIngredient = (ingredient: string) => {
    setIngredients((current) => current.filter((item) => item !== ingredient))
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Escribe un nombre para el plato.')
      return
    }
    onSave({
      name: trimmedName,
      meat,
      ingredients: mergeIngredients(ingredients, draft),
    })
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={dish ? 'Editar plato' : 'Nuevo plato'}
      description={
        dish ? 'Cambia el nombre, la carne o los ingredientes.' : 'Añade un plato a tu catálogo.'
      }
      footer={
        <div className="flex flex-col gap-2">
          <button
            type="submit"
            form="dish-form"
            className="min-h-12 w-full rounded-2xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground transition active:scale-[0.99]"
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
                onClick={() => setConfirmingDelete(true)}
                className="min-h-12 flex-1 rounded-2xl bg-destructive/10 px-4 text-[15px] font-semibold text-destructive transition hover:bg-destructive/15"
              >
                Eliminar
              </button>
            ) : null}
          </div>
        </div>
      }
    >
      <form id="dish-form" onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        {confirmingDelete && dish ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
            <p className="text-sm font-semibold text-destructive">
              ¿Eliminar «{dish.name}»?
            </p>
            <p className="mt-1 text-sm text-pretty text-muted-foreground">
              También se quitará de los planes de la semana. El historial se conserva.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onDelete()
                  onClose()
                }}
                className="min-h-11 flex-1 rounded-xl bg-destructive px-3 text-sm font-semibold text-destructive-foreground"
              >
                Sí, eliminar
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="min-h-11 flex-1 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground"
              >
                No
              </button>
            </div>
          </div>
        ) : null}

        <div>
          <label htmlFor="dish-name" className="text-sm font-semibold">
            Nombre
          </label>
          <input
            id="dish-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              if (error) setError(null)
            }}
            placeholder="p. ej. Lentejas con chorizo"
            autoComplete="off"
            enterKeyHint="next"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'dish-name-error' : undefined}
            className={cn(
              'mt-2 min-h-12 w-full rounded-xl border bg-card px-3.5 text-base outline-none transition placeholder:text-muted-foreground/70 focus:ring-3',
              error
                ? 'border-destructive focus:border-destructive focus:ring-destructive/15'
                : 'border-input focus:border-primary focus:ring-primary/15',
            )}
          />
          {error ? (
            <p id="dish-name-error" role="alert" className="mt-1.5 text-sm font-medium text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <div>
          <p id="meat-label" className="text-sm font-semibold">
            Tipo de carne
          </p>
          <div
            role="radiogroup"
            aria-labelledby="meat-label"
            className="mt-2 grid grid-cols-3 gap-2"
          >
            {MEAT_TYPES.map((type) => {
              const active = meat === type
              return (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMeat(type)}
                  className={cn(
                    'min-h-11 rounded-xl border px-2 text-sm transition',
                    active
                      ? 'border-primary bg-accent font-semibold text-accent-foreground'
                      : 'border-border bg-card font-medium text-foreground hover:bg-muted',
                  )}
                >
                  {MEAT_LABELS[type]}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <label htmlFor="ingredient-input" className="text-sm font-semibold">
            Ingredientes
          </label>
          <p className="mt-0.5 text-xs text-pretty text-muted-foreground">
            Solo el nombre, sin cantidades. Pulsa Intro o escribe una coma para añadir.
          </p>

          {ingredients.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Ingredientes añadidos">
              {ingredients.map((ingredient) => (
                <li
                  key={ingredient}
                  className="inline-flex items-center gap-1 rounded-full bg-secondary py-1 pl-3 pr-1 text-sm font-medium text-secondary-foreground"
                >
                  {ingredient}
                  <button
                    type="button"
                    onClick={() => removeIngredient(ingredient)}
                    aria-label={`Quitar ${ingredient}`}
                    className="relative flex size-7 items-center justify-center rounded-full text-muted-foreground transition after:absolute after:-inset-1.5 hover:bg-background hover:text-foreground"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-3 flex gap-2">
            <input
              id="ingredient-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleDraftKeyDown}
              placeholder="p. ej. cebolla"
              autoComplete="off"
              enterKeyHint="done"
              className="min-h-12 min-w-0 flex-1 rounded-xl border border-input bg-card px-3.5 text-base outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-3 focus:ring-primary/15"
            />
            <button
              type="button"
              onClick={addDraft}
              disabled={!draft.trim()}
              className="flex min-h-12 shrink-0 items-center gap-1 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition hover:bg-muted disabled:opacity-40"
            >
              <Plus className="size-4" aria-hidden="true" />
              Añadir
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}
