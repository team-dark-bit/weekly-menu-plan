'use client'

import { ChevronDown } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface AccordionProps {
  title: string
  /** Resumen a la derecha: «8 de 14» o el número de líneas. */
  summary?: string
  defaultOpen?: boolean
  children: ReactNode
}

export function Accordion({ title, summary, defaultOpen = true, children }: AccordionProps) {
  const [open, setOpen] = useState(defaultOpen)
  const panelId = useId()
  return (
    <section className="border-b border-border last:border-b-0">
      <h2>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex min-h-14 w-full items-center gap-3 px-5 text-left"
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
      <div id={panelId} hidden={!open} className="pb-3">
        {children}
      </div>
    </section>
  )
}
