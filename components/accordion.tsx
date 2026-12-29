'use client'

import { ChevronDown } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface AccordionProps {
  title: string
  /** Resumen a la derecha: «8 de 14» o el número de líneas. */
  summary?: string
  defaultOpen?: boolean
  /** Se muestra abierto sin perder cómo lo dejó el usuario (p. ej. al buscar). */
  forceOpen?: boolean
  /** Oculta la sección sin perder cómo la dejó el usuario. */
  hidden?: boolean
  children: ReactNode
}

export function Accordion({ title, summary, defaultOpen = true, forceOpen = false, hidden = false, children }: AccordionProps) {
  const [expanded, setExpanded] = useState(defaultOpen)
  const open = expanded || forceOpen
  const panelId = useId()
  return (
    <section hidden={hidden} className="border-b border-border last:border-b-0">
      <h2>
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex min-h-12 w-full items-center gap-3 bg-secondary px-5 text-left"
        >
          <span className="min-w-0 flex-1 text-[15px] font-bold">{title}</span>
          {summary ? (
            <span className="shrink-0 text-sm font-medium tabular-nums text-muted-foreground">
              {summary}
            </span>
          ) : null}
          <ChevronDown
            className={cn(
              'size-5 shrink-0 text-muted-foreground transition-transform',
              open && 'rotate-180',
            )}
            aria-hidden="true"
          />
        </button>
      </h2>
      <div id={panelId} hidden={!open} className="py-2">
        {children}
      </div>
    </section>
  )
}
