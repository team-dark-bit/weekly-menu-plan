'use client'

import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ConfirmSheet } from '@/components/confirm-sheet'
import { NameFormSheet } from '@/components/name-form-sheet'
import { SearchField } from '@/components/search-field'
import { normalizeName } from '@/lib/normalize'

export interface CatalogItem {
  id: string
  name: string
}

export interface CatalogTexts {
  searchLabel: string
  noMatches: string
  empty: string
  addLabel: string
  createTitle: string
  renameTitle: string
  nameRequired: string
  placeholder: string
  /** «Usado» o «Usada». */
  used: string
  deleteNote: string
}

interface CatalogPanelProps {
  items: CatalogItem[]
  /** Platos que usan cada elemento. */
  usage: Map<string, number>
  texts: CatalogTexts
  onSave: (id: string | null, name: string) => void
  onDelete: (id: string) => void
}

/** Lista con búsqueda, crear, renombrar y eliminar: ingredientes y proteínas. */
export function CatalogPanel({ items, usage, texts, onSave, onDelete }: CatalogPanelProps) {
  const [query, setQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CatalogItem | null>(null)
  const [deleting, setDeleting] = useState<CatalogItem | null>(null)

  const usageLabel = (count: number) => {
    if (count === 0) return 'Sin usar'
    return `${texts.used} en ${count === 1 ? '1 plato' : `${count} platos`}`
  }

  const needle = normalizeName(query)
  const shown = items
    .filter((item) => normalizeName(item.name).includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))

  const openForm = (item: CatalogItem | null) => {
    setEditing(item)
    setFormOpen(true)
  }

  return (
    <>
      <div className="px-5">
        <SearchField value={query} onChange={setQuery} label={texts.searchLabel} />
      </div>

      {shown.length === 0 ? (
        <p className="mx-5 mt-5 rounded-3xl border border-dashed border-border bg-card px-6 py-8 text-center text-[15px] font-semibold text-balance">
          {needle
            ? `${texts.noMatches} «${query.trim()}»`
            : texts.empty}
        </p>
      ) : (
        <ul className="mx-5 mb-20 mt-4 divide-y divide-border rounded-2xl border border-border bg-card">
          {shown.map((item) => {
            const count = usage.get(item.id) ?? 0
            return (
              <li key={item.id} className="flex items-center py-1.5 pl-4 pr-1.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold leading-snug break-words">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{usageLabel(count)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => openForm(item)}
                  aria-label={`Renombrar ${item.name}`}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <Pencil className="size-[18px]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(item)}
                  disabled={count > 0}
                  aria-label={`Eliminar ${item.name}`}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition enabled:hover:bg-destructive/10 enabled:hover:text-destructive disabled:opacity-30"
                >
                  <Trash2 className="size-[18px]" aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <button
        type="button"
        onClick={() => openForm(null)}
        aria-label={texts.addLabel}
        className="fixed bottom-[calc(6.25rem+env(safe-area-inset-bottom))] right-[max(1.25rem,calc(50%-12.75rem))] z-30 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition active:scale-95"
      >
        <Plus className="size-6" strokeWidth={2.5} aria-hidden="true" />
      </button>

      <NameFormSheet
        open={formOpen}
        item={editing}
        items={items}
        texts={texts}
        onSave={onSave}
        onClose={() => setFormOpen(false)}
      />
      <ConfirmSheet
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`¿Eliminar «${deleting?.name ?? ''}»?`}
        description={texts.deleteNote}
        confirmLabel="Eliminar"
        destructive
        onConfirm={() => {
          if (deleting) onDelete(deleting.id)
        }}
      />
    </>
  )
}
