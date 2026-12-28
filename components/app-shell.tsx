'use client'

import { ChefHat } from 'lucide-react'
import { useState } from 'react'
import { DishesView } from '@/components/dishes-view'
import { HistoryView } from '@/components/history-view'
import { LoginView } from '@/components/login-view'
import { SettingsView } from '@/components/settings-view'
import { TabBar, type TabId } from '@/components/tab-bar'
import { WeekView } from '@/components/week-view'
import { useSession } from '@/lib/auth'
import { AppProvider } from '@/lib/store'

export function AppShell() {
  const session = useSession()

  if (session === undefined) return <LoadingScreen />
  if (session === null) return <LoginView />

  return (
    <AppProvider key={session.user.id} fallback={<LoadingScreen />}>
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

function Shell() {
  const [tab, setTab] = useState<TabId>('platos')

  return (
    <div className="min-h-dvh bg-secondary/70">
      <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background sm:border-x sm:border-border">
        <main className="flex-1 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
          {tab === 'platos' ? <DishesView /> : null}
          {tab === 'semana' ? <WeekView /> : null}
          {tab === 'historial' ? <HistoryView /> : null}
          {tab === 'ajustes' ? <SettingsView /> : null}
        </main>
        <TabBar tab={tab} onChange={setTab} />
      </div>
    </div>
  )
}
