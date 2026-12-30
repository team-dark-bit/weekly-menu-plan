'use client'

import { useApp } from '@/lib/store'

export function ProteinChip({ proteinId }: { proteinId: string }) {
  const { data } = useApp()
  const protein = data.proteins.find((item) => item.id === proteinId)
  if (!protein) return null
  return (
    <span className="inline-flex max-w-full items-center rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
      <span className="truncate">{protein.name}</span>
    </span>
  )
}
