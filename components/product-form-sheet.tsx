'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { LevelSelector } from '@/components/level-selector'
import { Sheet } from '@/components/sheet'
import { createId } from '@/lib/id'
import { cleanName, normalizeName } from '@/lib/normalize'
import { useApp, type ProductInput } from '@/lib/store'
import type { Product, StockLevel } from '@/lib/types'
import { cn } from '@/lib/utils'

const MAX_SUGGESTIONS = 5

interface ProductFormSheetProps {
  open: boolean
  product: Product | null
  onClose: () => void
  onSave: (id: string, input: ProductInput) => void
  onDelete: (product: Product) => void
}

export function ProductFormSheet({
  open,
  product,
  onClose,
  onSave,
  onDelete,
}: ProductFormSheetProps) {
  const { data } = useApp()
  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [level, setLevel] = useState<StockLevel>('in')
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(product?.name ?? '')
    setCategoryId(product?.categoryId ?? data.categories[0]?.id ?? '')
    setLevel(product?.level ?? 'in')
    setSubmitted(false)
    // Solo al abrir: un cambio de datos no debe pisar lo que se está escribiendo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, product])

  const needle = normalizeName(name)
  const duplicate = data.products.find(
    (item) => item.id !== product?.id && normalizeName(item.name) === needle,
  )
  const error = duplicate
    ? `Ya existe «${duplicate.name}».`
    : submitted && !needle
      ? 'Escribe un nombre para el producto.'
      : null

  const existing = new Set(data.products.map((item) => normalizeName(item.name)))
  const suggestions =
    !product && needle
      ? data.ingredients
          .filter((item) => {
            const candidate = normalizeName(item.name)
            return candidate !== needle && candidate.includes(needle) && !existing.has(candidate)
          })
          .slice(0, MAX_SUGGESTIONS)
      : []

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    if (!needle || duplicate || !categoryId) return
    onSave(product?.id ?? createId(), { name: cleanName(name), categoryId, level })
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={product ? 'Editar producto' : 'Nuevo producto'}
      footer={
        <div className="flex gap-2">
          {product ? (
            <button
              type="button"
              onClick={() => onDelete(product)}
              className="min-h-12 flex-1 rounded-2xl bg-destructive/10 px-4 text-[15px] font-semibold text-destructive"
            >
              Eliminar
            </button>
          ) : null}
          <button
            type="submit"
            form="product-form"
            disabled={Boolean(duplicate)}
            className="min-h-12 flex-1 rounded-2xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground disabled:opacity-50"
          >
            Guardar
          </button>
        </div>
      }
    >
      <form
        id="product-form"
        onSubmit={handleSubmit}
        className="flex flex-col gap-5"
        noValidate
      >
        <div>
          <label htmlFor="product-name" className="text-sm font-semibold">
            Nombre
          </label>
          <input
            id="product-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="p. ej. Detergente"
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'product-name-error' : undefined}
            className="mt-2 min-h-12 w-full rounded-xl border border-input bg-card px-3.5 text-base outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-3 focus:ring-primary/15 aria-invalid:border-destructive"
          />
          {error ? (
            <p
              id="product-name-error"
              role="alert"
              className="mt-1.5 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          ) : null}
          {suggestions.length > 0 ? (
            <>
              <p className="mt-2 text-xs text-muted-foreground">Ingredientes de tus platos</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {suggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setName(item.name)}
                    className="min-h-11 rounded-full border border-border bg-card px-4 text-sm font-medium transition hover:bg-muted"
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>

        <fieldset>
          <legend className="text-sm font-semibold">Categoría</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {data.categories.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={item.id === categoryId}
                onClick={() => setCategoryId(item.id)}
                className={cn(
                  'min-h-11 rounded-full border px-4 text-sm font-medium transition',
                  item.id === categoryId
                    ? 'border-primary bg-accent text-accent-foreground'
                    : 'border-border bg-card hover:bg-muted',
                )}
              >
                {item.name}
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <p className="text-sm font-semibold">Nivel</p>
          <LevelSelector
            value={level}
            onChange={setLevel}
            ariaLabel="Nivel del producto"
            className="mt-2"
          />
        </div>
      </form>
    </Sheet>
  )
}
