'use client'

import { useEffect, useState, type FormEvent } from 'react'
import type { CatalogItem, CatalogTexts } from '@/components/catalog-panel'
import { Sheet } from '@/components/sheet'
import { cleanName, normalizeName } from '@/lib/normalize'

interface NameFormSheetProps {
  open: boolean
  /** Null para crear uno nuevo. */
  item: CatalogItem | null
  items: CatalogItem[]
  texts: CatalogTexts
  onSave: (id: string | null, name: string) => void
  onClose: () => void
}

/** Crear o renombrar algo que solo tiene nombre, y es único (RG-02). */
export function NameFormSheet({ open, item, items, texts, onSave, onClose }: NameFormSheetProps) {
  const [name, setName] = useState('')
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(item?.name ?? '')
    setSubmitted(false)
  }, [open, item])

  const normalized = normalizeName(name)
  const duplicate = items.find(
    (other) => other.id !== item?.id && normalizeName(other.name) === normalized,
  )
  const error = duplicate
    ? `Ya existe «${duplicate.name}».`
    : submitted && !normalized
      ? texts.nameRequired
      : null

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    if (!normalized || duplicate) return
    onSave(item?.id ?? null, cleanName(name))
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={item ? texts.renameTitle : texts.createTitle}
      description={item ? 'El cambio se verá en todos sus platos.' : undefined}
      footer={
        <button
          type="submit"
          form="catalog-item-form"
          disabled={Boolean(duplicate)}
          className="min-h-12 w-full rounded-2xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground transition active:scale-[0.99] disabled:opacity-50"
        >
          Guardar
        </button>
      }
    >
      <form id="catalog-item-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="catalog-item-name" className="text-sm font-semibold">
          Nombre
        </label>
        <input
          id="catalog-item-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={texts.placeholder}
          autoComplete="off"
          enterKeyHint="done"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'catalog-item-name-error' : undefined}
          className="mt-2 min-h-12 w-full rounded-xl border border-input bg-card px-3.5 text-base outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-3 focus:ring-primary/15 aria-invalid:border-destructive"
        />
        {error ? (
          <p
            id="catalog-item-name-error"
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
