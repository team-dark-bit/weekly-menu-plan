'use client'

import { LEVELS } from '@/lib/shopping'
import type { StockLevel } from '@/lib/types'
import { cn } from '@/lib/utils'

const ACTIVE_CLASS: Record<StockLevel, string> = {
  in: 'bg-primary text-primary-foreground',
  low: 'bg-amber-200 text-amber-950',
  out: 'bg-destructive text-destructive-foreground',
}

interface LevelSelectorProps {
  value: StockLevel
  onChange: (level: StockLevel) => void
  ariaLabel: string
  className?: string
}

export function LevelSelector({ value, onChange, ariaLabel, className }: LevelSelectorProps) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn('grid shrink-0 grid-cols-3 rounded-xl bg-secondary', className)}
    >
      {LEVELS.map((item) => (
        <button
          key={item.value}
          type="button"
          aria-pressed={item.value === value}
          aria-label={item.label}
          onClick={() => onChange(item.value)}
          className={cn(
            'min-h-11 min-w-[3.25rem] rounded-xl px-1 text-xs font-semibold transition',
            item.value === value ? ACTIVE_CLASS[item.value] : 'text-muted-foreground',
          )}
        >
          {item.shortLabel}
        </button>
      ))}
    </div>
  )
}
