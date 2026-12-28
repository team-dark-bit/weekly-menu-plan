'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Sheet } from '@/components/sheet'
import { cleanName, normalizeName } from '@/lib/normalize'
import { useApp } from '@/lib/store'
import type { Ingredient } from '@/lib/types'

interface IngredientFormSheetProps {
  open: boolean
  ingredient: Ingredient | null
  onClose: () => void
}

export function IngredientFormSheet({ open, ingredient, onClose }: IngredientFormSheetProps) {
  const { data, addIngredient, renameIngredient } = useApp()
  const [name, setName] = useState('')
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(ingredient?.name ?? '')
    setSubmitted(false)
  }, [open, ingredient])

  const normalized = normalizeName(name)
  const duplicate = data.ingredients.find(
    (item) => item.id !== ingredient?.id && normalizeName(item.name) === normalized,
  )
  const error = duplicate
    ? `Ya existe «${duplicate.name}».`
    : submitted && !normalized
      ? 'Escribe un nombre para el ingrediente.'
      : null

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    if (!normalized || duplicate) return
    if (ingredient) renameIngredient(ingredient.id, cleanName(name))
    else addIngredient(name)
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={ingredient ? 'Renombrar ingrediente' : 'Nuevo ingrediente'}
      description={ingredient ? 'El cambio se verá en todos los platos que lo usan.' : undefined}
      footer={
        <button
          type="submit"
          form="ingredient-form"
          disabled={Boolean(duplicate)}
          className="min-h-12 w-full rounded-2xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground transition active:scale-[0.99] disabled:opacity-50"
        >
          Guardar
        </button>
      }
    >
      <form id="ingredient-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="ingredient-name" className="text-sm font-semibold">
          Nombre
        </label>
        <input
          id="ingredient-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="p. ej. cebolla"
          autoComplete="off"
          enterKeyHint="done"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'ingredient-name-error' : undefined}
          className="mt-2 min-h-12 w-full rounded-xl border border-input bg-card px-3.5 text-base outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-3 focus:ring-primary/15 aria-invalid:border-destructive"
        />
        {error ? (
          <p
            id="ingredient-name-error"
            role="alert"
            className="mt-1.5 text-sm font-medium text-destructive"
          >
            {error}
          </p>
        ) : null}
      </form>
    </Sheet>
  )
}
