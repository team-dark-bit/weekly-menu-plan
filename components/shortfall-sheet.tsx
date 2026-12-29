'use client'

import { useEffect, useState } from 'react'
import { Segmented } from '@/components/segmented'
import { Sheet } from '@/components/sheet'
import { formatWeekRange } from '@/lib/dates'
import type { Shortfall } from '@/lib/shopping'
import { useApp } from '@/lib/store'

type Choice = 'enough' | 'back'

const OPTIONS: { value: Choice; label: string }[] = [
  { value: 'enough', label: 'Sí, alcanza' },
  { value: 'back', label: 'Volver a la lista' },
]

function keyOf(item: Shortfall): string {
  return `${item.weekStart}/${item.ingredientId}`
}

/** Aviso cuando algo ya marcado pasa a usarse en más platos (RN-60). */
export function ShortfallSheet() {
  const { data, shortfalls, resolveShortfalls, dismissShortfalls } = useApp()
  const [choices, setChoices] = useState<Record<string, Choice>>({})

  useEffect(() => setChoices({}), [shortfalls])

  const choiceOf = (item: Shortfall): Choice => choices[keyOf(item)] ?? 'enough'

  return (
    <Sheet
      open={shortfalls.length > 0}
      onClose={dismissShortfalls}
      title="¿Alcanza con lo que tienes?"
      description="Ya lo habías marcado, pero ahora lo usan más platos."
      footer={
        <button
          type="button"
          onClick={() => resolveShortfalls(shortfalls.filter((item) => choiceOf(item) === 'back'))}
          className="min-h-12 w-full rounded-2xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground"
        >
          Confirmar
        </button>
      }
    >
      <ul className="flex flex-col gap-4">
        {shortfalls.map((item) => {
          const name = data.ingredients.find(({ id }) => id === item.ingredientId)?.name ?? ''
          return (
            <li key={keyOf(item)}>
              <p className="text-[15px] font-semibold">{name}</p>
              <p className="text-sm text-muted-foreground">
                Ahora en {item.dishCount} platos · {formatWeekRange(item.weekStart)}
              </p>
              <Segmented
                ariaLabel={`¿Alcanza ${name}?`}
                options={OPTIONS}
                value={choiceOf(item)}
                onChange={(value) => setChoices((prev) => ({ ...prev, [keyOf(item)]: value }))}
                className="mt-2"
              />
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
