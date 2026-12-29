'use client'

import { Sheet } from '@/components/sheet'
import { cn } from '@/lib/utils'

interface ConfirmSheetProps {
  open: boolean
  onClose: () => void
  /** Al salir con la X, tocando fuera o con Escape, si no equivale al botón de cancelar. */
  onDismiss?: () => void
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void
  destructive?: boolean
}

export function ConfirmSheet({
  open,
  onClose,
  onDismiss,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancelar',
  onConfirm,
  destructive = false,
}: ConfirmSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={() => {
        onDismiss?.()
        onClose()
      }}
      title={title}
      footer={
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              onConfirm()
              onClose()
            }}
            className={cn(
              'min-h-12 w-full rounded-2xl px-4 text-[15px] font-semibold transition active:scale-[0.99]',
              destructive
                ? 'bg-destructive text-destructive-foreground'
                : 'bg-primary text-primary-foreground',
            )}
          >
            {confirmLabel}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 w-full rounded-2xl border border-border bg-card px-4 text-[15px] font-semibold text-foreground transition hover:bg-muted"
          >
            {cancelLabel}
          </button>
        </div>
      }
    >
      <p className="text-[15px] leading-relaxed text-muted-foreground text-pretty">{description}</p>
    </Sheet>
  )
}
