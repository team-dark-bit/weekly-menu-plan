'use client'

import { Download } from 'lucide-react'
import { useState } from 'react'
import { startOfDay, toISODate } from '@/lib/dates'
import { useApp } from '@/lib/store'
import type { Backup } from '@/lib/types'

/** Días tras los que se recomienda hacer otra copia (RN-62). */
const BACKUP_REMINDER_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

type SaveResult = 'saved' | 'cancelled' | 'needs-tap'

function toFile(backup: Backup): File {
  const name = `menu-semanal-${toISODate(new Date(backup.fecha))}.json`
  return new File([JSON.stringify(backup, null, 2)], name, { type: 'application/json' })
}

/** En el móvil abre el menú de compartir; en la computadora descarga el archivo. */
async function saveFile(file: File): Promise<SaveResult> {
  const isTouch = window.matchMedia('(pointer: coarse)').matches
  if (isTouch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'saved'
    } catch (error) {
      const { name } = error as DOMException
      if (name === 'AbortError') return 'cancelled'
      // iOS solo deja compartir justo después de un toque; si la carga tardó, hace falta otro.
      if (name === 'NotAllowedError') return 'needs-tap'
      throw error
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return 'saved'
}

function describeLastBackup(lastBackupAt: string | null): { text: string; isOld: boolean } {
  if (!lastBackupAt) return { text: 'Todavía no hay ninguna copia.', isOld: true }
  const elapsed = startOfDay(new Date()).getTime() - startOfDay(new Date(lastBackupAt)).getTime()
  const days = Math.max(0, Math.round(elapsed / DAY_MS))
  const when = days === 0 ? 'hoy' : days === 1 ? 'ayer' : `hace ${days} días`
  const isOld = days >= BACKUP_REMINDER_DAYS
  return { text: `Última copia: ${when}.${isOld ? ' Conviene hacer otra.' : ''}`, isOld }
}

export function BackupSection() {
  const { data, exportBackup, markBackupSaved } = useApp()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** Copia ya preparada que espera otro toque para poder compartirse. */
  const [ready, setReady] = useState<Backup | null>(null)

  const last = describeLastBackup(data.settings.lastBackupAt)

  const handleClick = async () => {
    setBusy(true)
    setError(null)
    try {
      const backup = ready ?? (await exportBackup())
      const result = await saveFile(toFile(backup))
      setReady(result === 'needs-tap' ? backup : null)
      if (result === 'saved') markBackupSaved(backup.fecha)
    } catch {
      setReady(null)
      setError('No se ha podido hacer la copia. Revisa la conexión y vuelve a intentarlo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h2 className="text-[15px] font-semibold">Copia de seguridad</h2>
      <p className="mt-1 text-sm text-pretty text-muted-foreground">
        Guarda en un archivo tus platos, planes, historial, despensa y compras.
      </p>
      <p
        className={
          last.isOld ? 'mt-2 text-sm font-semibold' : 'mt-2 text-sm text-muted-foreground'
        }
      >
        {last.text}
      </p>
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-border px-4 text-[15px] font-semibold transition hover:bg-muted disabled:opacity-60"
      >
        <Download className="size-[18px] text-primary" aria-hidden="true" />
        {busy ? 'Preparando…' : ready ? 'Copia lista: guardar archivo' : 'Descargar copia'}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  )
}
