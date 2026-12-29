'use client'

import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface ShoppingLineProps {
  name: string
  detail?: string
  note?: string | null
  done: boolean
  onToggle: () => void
  /** Acción secundaria: «Ahora no» o eliminar. */
  action?: ReactNode
}

export function ShoppingLine({ name, detail, note, done, onToggle, action }: ShoppingLineProps) {
  return (
    <li className="flex items-center gap-1 pl-5 pr-3">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={name}
        onClick={onToggle}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-1.5 text-left"
      >
        <span
          className={cn(
            'flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition',
            done ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40',
          )}
        >
          {done ? <Check className="size-4" strokeWidth={3} aria-hidden="true" /> : null}
        </span>
        <span className="min-w-0">
          <span
            className={cn(
              'block text-[15px] font-medium leading-snug break-words',
              done && 'text-muted-foreground line-through',
            )}
          >
            {name}
          </span>
          {detail ? <span className="block text-xs text-muted-foreground">{detail}</span> : null}
          {note ? <span className="block text-xs font-semibold text-amber-800">{note}</span> : null}
        </span>
      </button>
      {action}
    </li>
  )
}
