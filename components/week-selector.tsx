'use client'

import { cn } from '@/lib/utils'

export interface WeekOption {
  value: number
  label: string
}

interface WeekSelectorProps {
  options: WeekOption[]
  value: number
  onChange: (value: number) => void
}

export function WeekSelector({ options, value, onChange }: WeekSelectorProps) {
  return (
    <div
      role="group"
      aria-label="Semana a planificar"
      className="grid grid-cols-2 gap-1.5 rounded-2xl bg-secondary p-1.5"
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'min-h-12 rounded-xl px-3 text-sm font-semibold transition-all',
              active
                ? 'bg-card text-foreground shadow-sm ring-1 ring-primary/30'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
