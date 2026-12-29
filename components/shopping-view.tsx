'use client'

import { useState } from 'react'
import { PantryPanel } from '@/components/pantry-panel'
import { Segmented } from '@/components/segmented'
import { ShoppingList } from '@/components/shopping-list'
import { ViewHeader } from '@/components/view-header'

type ShoppingTab = 'kitchen' | 'home' | 'pantry'

const TABS: { value: ShoppingTab; label: string }[] = [
  { value: 'kitchen', label: 'Cocina' },
  { value: 'home', label: 'Hogar' },
  { value: 'pantry', label: 'Despensa' },
]

const SUBTITLES: Record<ShoppingTab, string> = {
  kitchen: 'Lo que falta para cocinar',
  home: 'Lo que falta del resto de la casa',
  pantry: 'Lo que tienes en casa',
}

export function ShoppingView() {
  const [tab, setTab] = useState<ShoppingTab>('kitchen')
  return (
    <div>
      <ViewHeader eyebrow="Compras" title={TABS.find((item) => item.value === tab)?.label ?? ''} subtitle={SUBTITLES[tab]} />
      <div className="px-5 pb-4">
        <Segmented ariaLabel="Vista de Compras" options={TABS} value={tab} onChange={setTab} />
      </div>
      {tab === 'pantry' ? <PantryPanel /> : <ShoppingList key={tab} section={tab} />}
    </div>
  )
}
