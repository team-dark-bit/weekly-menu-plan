'use client'

import { Plus, Tags } from 'lucide-react'
import { useState } from 'react'
import { Accordion } from '@/components/accordion'
import { CategoriesSheet } from '@/components/categories-sheet'
import { ConfirmSheet } from '@/components/confirm-sheet'
import { LevelSelector } from '@/components/level-selector'
import { ProductFormSheet } from '@/components/product-form-sheet'
import { SearchField } from '@/components/search-field'
import { getWeekKey, toISODate } from '@/lib/dates'
import { normalizeName } from '@/lib/normalize'
import {
  getCoveredIngredients,
  getProductStatus,
  getShoppingPlace,
  levelLabel,
  shouldAskToBuy,
} from '@/lib/shopping'
import { useApp, type ProductInput } from '@/lib/store'
import type { Product, StockLevel } from '@/lib/types'

interface PendingQuestion {
  id: string
  name: string
  level: StockLevel
  previousLevel: StockLevel
}

/** Vista Despensa: todo lo que se controla en casa, por categoría (RN-35). */
export function PantryPanel() {
  const { data, setProductLevel, saveProduct, deleteProduct, addToShopping } = useApp()
  const [query, setQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)
  const [asking, setAsking] = useState<PendingQuestion | null>(null)

  const currentWeek = getWeekKey(new Date())
  const today = toISODate(new Date())
  const covered = getCoveredIngredients(data, currentWeek, today)
  const needle = normalizeName(query)
  const groups = data.categories
    .map((category) => ({
      category,
      products: data.products
        .filter(
          (item) => item.categoryId === category.id && normalizeName(item.name).includes(needle),
        )
        .sort((a, b) => a.name.localeCompare(b.name, 'es')),
    }))
    .filter((group) => group.products.length > 0)

  const openForm = (product: Product | null) => {
    setEditing(product)
    setFormOpen(true)
  }

  const handleLevel = (product: Product, level: StockLevel) => {
    if (level === product.level) return
    const ask = shouldAskToBuy(data, product, level, currentWeek)
    setProductLevel(product.id, level)
    if (ask) {
      setAsking({ id: product.id, name: product.name, level, previousLevel: product.level })
    }
  }

  const handleSave = (id: string, input: ProductInput) => {
    const existing = data.products.find((item) => item.id === id)
    // Un producto nuevo se compara como si hubiera, y ya con su posible ingrediente.
    const linked = data.ingredients.find(
      (item) =>
        normalizeName(item.name) === normalizeName(input.name) &&
        !data.products.some((product) => product.ingredientId === item.id),
    )
    const before: Product = {
      id,
      level: 'in',
      shopping: null,
      ...existing,
      name: input.name,
      categoryId: input.categoryId,
      ingredientId: existing?.ingredientId ?? linked?.id ?? null,
    }
    const ask = shouldAskToBuy(data, before, input.level, currentWeek)
    saveProduct(id, input)
    if (ask) {
      setAsking({ id, name: input.name, level: input.level, previousLevel: before.level })
    }
  }

  /** Cerrar sin responder deshace el nivel, salvo que ya lo hayan cambiado en otro dispositivo. */
  const undoLevel = () => {
    const product = data.products.find((item) => item.id === asking?.id)
    if (asking && product?.level === asking.level) setProductLevel(product.id, asking.previousLevel)
  }

  return (
    <>
      <div className="px-5">
        <SearchField value={query} onChange={setQuery} label="Buscar productos por nombre" />
        <button
          type="button"
          onClick={() => setCategoriesOpen(true)}
          className="mt-1 flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"
        >
          <Tags className="size-4" aria-hidden="true" />
          Categorías
        </button>
      </div>

      {groups.length === 0 ? (
        <p className="mx-5 mt-3 rounded-3xl border border-dashed border-border bg-card px-6 py-8 text-center text-[15px] font-semibold text-balance">
          {needle
            ? `No hay productos que coincidan con «${query.trim()}»`
            : 'Añade los productos que quieres controlar en casa'}
        </p>
      ) : (
        <div className="mb-20 mt-2 border-y border-border bg-card">
          {groups.map(({ category, products }) => (
            <Accordion
              key={category.id}
              title={category.name}
              summary={products.length === 1 ? '1 producto' : `${products.length} productos`}
              forceOpen={needle !== ''}
            >
              <ul className="divide-y divide-border">
                {products.map((product) => {
                  const skipped =
                    getProductStatus(product, currentWeek) === 'skipped' &&
                    !(product.ingredientId && covered.has(product.ingredientId))
                  const place = getShoppingPlace(data, product, currentWeek, today)
                  return (
                    <li key={product.id} className="px-5 py-1.5">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openForm(product)}
                          aria-label={`Editar ${product.name}`}
                          className="min-h-11 min-w-0 flex-1 text-left text-[15px] font-semibold leading-snug break-words"
                        >
                          {product.name}
                        </button>
                        <LevelSelector
                          value={product.level}
                          onChange={(level) => handleLevel(product, level)}
                          ariaLabel={`Nivel de ${product.name}`}
                        />
                      </div>
                      {place ? (
                        <p className="pb-1.5 text-xs text-muted-foreground">{place}</p>
                      ) : null}
                      {skipped ? (
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs text-muted-foreground">Apartado hasta el lunes</p>
                          <button
                            type="button"
                            onClick={() => addToShopping(product.id)}
                            className="min-h-11 text-sm font-semibold text-primary"
                          >
                            Agregar a Compras
                          </button>
                        </div>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </Accordion>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => openForm(null)}
        aria-label="Añadir producto"
        className="fixed bottom-[calc(6.25rem+env(safe-area-inset-bottom))] right-[max(1.25rem,calc(50%-12.75rem))] z-30 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition active:scale-95"
      >
        <Plus className="size-6" strokeWidth={2.5} aria-hidden="true" />
      </button>

      <CategoriesSheet open={categoriesOpen} onClose={() => setCategoriesOpen(false)} />
      <ProductFormSheet
        open={formOpen}
        product={editing}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
        onDelete={(product) => {
          setFormOpen(false)
          setDeleting(product)
        }}
      />
      <ConfirmSheet
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`¿Eliminar «${deleting?.name ?? ''}»?`}
        description="Saldrá de la despensa. Si también es un ingrediente, tus platos no cambian."
        confirmLabel="Eliminar"
        destructive
        onConfirm={() => {
          if (deleting) deleteProduct(deleting.id)
        }}
      />
      <ConfirmSheet
        open={asking !== null}
        onClose={() => setAsking(null)}
        onDismiss={undoLevel}
        title="¿Agregar a Compras?"
        description={
          asking
            ? `${asking.name} está en «${levelLabel(asking.level)}». «Ahora no» lo aparta esta semana. El lunes volverá solo a Compras si sigue en «Queda poco» o «No hay».`
            : ''
        }
        confirmLabel="Agregar"
        cancelLabel="Ahora no"
        onConfirm={() => {
          if (asking) addToShopping(asking.id)
        }}
      />
    </>
  )
}
