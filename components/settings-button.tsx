'use client'

import { Settings } from 'lucide-react'
import { createContext, useContext } from 'react'

/** Abre Ajustes desde la cabecera de cualquier pantalla (RN-34). */
export const OpenSettingsContext = createContext<() => void>(() => {})

export function SettingsButton() {
  const openSettings = useContext(OpenSettingsContext)
  return (
    <button
      type="button"
      onClick={openSettings}
      aria-label="Ajustes"
      className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
    >
      <Settings className="size-[22px]" aria-hidden="true" />
    </button>
  )
}
