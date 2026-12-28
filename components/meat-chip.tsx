import { Beef, Drumstick, Fish, Ham, Salad, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { MEAT_LABELS, type MeatType } from '@/lib/types'
import { cn } from '@/lib/utils'

const MEAT_ICONS: Record<MeatType, LucideIcon> = {
  ninguna: Salad,
  pollo: Drumstick,
  res: Beef,
  cerdo: Ham,
  pescado: Fish,
  mixto: UtensilsCrossed,
}

export function MeatChip({ meat, className }: { meat: MeatType; className?: string }) {
  const Icon = MEAT_ICONS[meat]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground',
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {MEAT_LABELS[meat]}
    </span>
  )
}
