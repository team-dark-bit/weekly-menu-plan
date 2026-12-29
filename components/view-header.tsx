import type { ReactNode } from 'react'
import { SettingsButton } from '@/components/settings-button'

interface ViewHeaderProps {
  eyebrow: string
  title: string
  subtitle?: ReactNode
  /** Sustituye a la tuerca de Ajustes. */
  action?: ReactNode
}

export function ViewHeader({ eyebrow, title, subtitle, action }: ViewHeaderProps) {
  return (
    <header className="flex items-start justify-between gap-4 px-5 pb-5 pt-[calc(env(safe-area-inset-top)+1.5rem)]">
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
        <h1 className="mt-1 text-[1.75rem] font-extrabold leading-tight tracking-tight text-balance">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1 text-sm text-pretty text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      {action ?? <SettingsButton />}
    </header>
  )
}
