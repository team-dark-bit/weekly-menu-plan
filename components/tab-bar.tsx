'use client'

import { CalendarDays, History, ShoppingCart, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { isDemo } from '@/lib/demo'
import { cn } from '@/lib/utils'

export type TabId = 'platos' | 'semana' | 'historial' | 'compras'

const TABS: Array<{ id: TabId; label: string; icon: LucideIcon }> = [
  { id: 'platos', label: 'Platos', icon: UtensilsCrossed },
  { id: 'semana', label: 'Semana', icon: CalendarDays },
  { id: 'historial', label: 'Historial', icon: History },
  { id: 'compras', label: 'Compras', icon: ShoppingCart },
]

// Compras todavía no tiene tablas en Supabase: solo se ve en el modo de prueba.
const VISIBLE_TABS = TABS.filter((item) => isDemo || item.id !== 'compras')

interface TabBarProps {
  /** Null cuando se está en Ajustes. */
  tab: TabId | null
  onChange: (tab: TabId) => void
}

export function TabBar({ tab, onChange }: TabBarProps) {
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md border-t border-border bg-card/90 backdrop-blur-xl"
    >
      <div
        className="grid px-2 pb-[calc(env(safe-area-inset-bottom)+0.375rem)] pt-1.5"
        style={{ gridTemplateColumns: `repeat(${VISIBLE_TABS.length}, minmax(0, 1fr))` }}
      >
        {VISIBLE_TABS.map((item) => {
          const active = item.id === tab
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[11px] font-semibold transition-colors',
                active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                  active && 'bg-accent',
                )}
              >
                <Icon
                  className="size-[22px]"
                  strokeWidth={active ? 2.4 : 2}
                  aria-hidden="true"
                />
              </span>
              {item.label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
