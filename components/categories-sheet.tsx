'use client'

import { Pencil, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Sheet } from '@/components/sheet'
import { cleanName, normalizeName } from '@/lib/normalize'
import { useApp } from '@/lib/store'
import type { Category } from '@/lib/types'

export function CategoriesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, saveCategory, deleteCategory } = useApp()
  const [editing, setEditing] = useState<Category | null>(null)
  const [name, setName] = useState('')

  useEffect(() => {
    if (!open) return
    setEditing(null)
    setName('')
  }, [open])

  const duplicate = data.categories.find(
    (item) => item.id !== editing?.id && normalizeName(item.name) === normalizeName(name),
  )

  const edit = (category: Category | null) => {
    setEditing(category)
    setName(category?.name ?? '')
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim() || duplicate) return
    saveCategory(editing?.id ?? null, cleanName(name))
    edit(null)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Categorías"
      description="Solo se pueden eliminar las que no tienen productos."
    >
      <ul className="divide-y divide-border rounded-2xl border border-border">
        {data.categories.map((item) => {
          const count = data.products.filter((product) => product.categoryId === item.id).length
          return (
            <li key={item.id} className="flex min-h-14 items-center pl-4 pr-1.5">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold break-words">{item.name}</p>
                <p className="text-xs text-muted-foreground">
                  {count === 1 ? '1 producto' : `${count} productos`}
                  {item.isKitchen ? ' · Fija' : ''}
                </p>
              </div>
              {item.isKitchen ? null : (
                <>
                  <button
                    type="button"
                    onClick={() => edit(item)}
                    aria-label={`Renombrar ${item.name}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted"
                  >
                    <Pencil className="size-[18px]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteCategory(item.id)
                      if (editing?.id === item.id) edit(null)
                    }}
                    disabled={count > 0}
                    aria-label={`Eliminar ${item.name}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition enabled:hover:text-destructive disabled:opacity-30"
                  >
                    <Trash2 className="size-[18px]" aria-hidden="true" />
                  </button>
                </>
              )}
            </li>
          )
        })}
      </ul>

      <form onSubmit={handleSubmit} className="mt-5">
        <label htmlFor="category-name" className="text-sm font-semibold">
          {editing ? `Renombrar «${editing.name}»` : 'Nueva categoría'}
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id="category-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="p. ej. Mascotas"
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={duplicate ? true : undefined}
            className="min-h-12 min-w-0 flex-1 rounded-xl border border-input bg-card px-3.5 text-base outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-3 focus:ring-primary/15 aria-invalid:border-destructive"
          />
          <button
            type="submit"
            disabled={!name.trim() || Boolean(duplicate)}
            className="min-h-12 shrink-0 rounded-xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground disabled:opacity-40"
          >
            {editing ? 'Guardar' : 'Crear'}
          </button>
        </div>
        {duplicate ? (
          <p role="alert" className="mt-1.5 text-sm font-medium text-destructive">
            Ya existe «{duplicate.name}».
          </p>
        ) : null}
        {editing ? (
          <button
            type="button"
            onClick={() => edit(null)}
            className="mt-1 min-h-11 text-sm font-semibold text-muted-foreground"
          >
            Cancelar
          </button>
        ) : null}
      </form>
    </Sheet>
  )
}
