export function ProteinChip({ protein }: { protein: string }) {
  return (
    <span className="inline-flex max-w-full items-center rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
      <span className="truncate">{protein}</span>
    </span>
  )
}
