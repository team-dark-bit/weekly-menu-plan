'use client'

import { ChefHat, X } from 'lucide-react'
import { useState } from 'react'
import { DishesView } from '@/components/dishes-view'
import { HistoryView } from '@/components/history-view'
import { LoginView } from '@/components/login-view'
import { OpenSettingsContext } from '@/components/settings-button'
import { SettingsView } from '@/components/settings-view'
import { ShoppingView } from '@/components/shopping-view'
import { ShortfallSheet } from '@/components/shortfall-sheet'
import { TabBar, type TabId } from '@/components/tab-bar'
import { WeekView } from '@/components/week-view'
import { useSession } from '@/lib/auth'
import { isDemo } from '@/lib/demo'
import { AppProvider, useApp } from '@/lib/store'

export function AppShell() {
  const session = useSession()

  if (!isDemo && session === undefined) return <LoadingScreen />
  if (!isDemo && !session) return <LoginView />

  return (
    <AppProvider
      key={isDemo ? 'demo' : session?.user.id}
      fallback={<LoadingScreen />}
      renderError={(retry) => <LoadErrorScreen onRetry={retry} />}
    >
      <Shell />
    </AppProvider>
  )
}

function LoadingScreen() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-3">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <ChefHat className="size-7" aria-hidden="true" />
        </span>
        <p className="text-sm font-medium text-muted-foreground">Cargando tu menú…</p>
      </div>
    </div>
  )
}

function LoadErrorScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-5 text-center">
      <h1 className="text-lg font-bold">No se ha podido cargar tu menú</h1>
      <p className="mt-1 text-sm text-muted-foreground">Revisa la conexión y vuelve a intentarlo.</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 min-h-12 rounded-2xl bg-primary px-6 text-[15px] font-semibold text-primary-foreground"
      >
        Reintentar
      </button>
    </div>
  )
}

function SaveErrorNotice() {
  const { saveError, dismissSaveError } = useApp()
  if (!saveError) return null
  return (
    <div
      role="alert"
      className="fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[60] mx-auto flex w-[calc(100%-1.5rem)] max-w-[26rem] items-center gap-2 rounded-2xl bg-destructive py-1.5 pl-4 pr-1.5 text-sm font-medium text-destructive-foreground shadow-lg"
    >
      <p className="flex-1 text-pretty">{saveError}</p>
      <button
        type="button"
        onClick={dismissSaveError}
        aria-label="Cerrar aviso"
        className="flex size-11 shrink-0 items-center justify-center rounded-full"
      >
        <X className="size-5" aria-hidden="true" />
      </button>
    </div>
  )
}

function Shell() {
  const [tab, setTab] = useState<TabId>('platos')
  const [settingsOpen, setSettingsOpen] = useState(false)

  const renderView = () => {
    if (settingsOpen) return <SettingsView onBack={() => setSettingsOpen(false)} />
    if (tab === 'semana') return <WeekView />
    if (tab === 'historial') return <HistoryView />
    if (tab === 'compras') return <ShoppingView />
    return <DishesView />
  }

  return (
    <div className="min-h-dvh bg-secondary/70">
      <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background sm:border-x sm:border-border">
        <SaveErrorNotice />
        <main className="flex-1 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
          <OpenSettingsContext.Provider value={() => setSettingsOpen(true)}>
            {renderView()}
          </OpenSettingsContext.Provider>
        </main>
        <ShortfallSheet />
        <TabBar
          tab={settingsOpen ? null : tab}
          onChange={(next) => {
            setTab(next)
            setSettingsOpen(false)
          }}
        />
      </div>
    </div>
  )
}
