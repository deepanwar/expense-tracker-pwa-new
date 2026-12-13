import { cn } from '@/lib/utils'

type Props = {
  icon: string | null
  color: string | null
  className?: string
}

/** Round badge with the category emoji on a light tint of its color. */
export function CategoryIcon({ icon, color, className }: Props) {
  return (
    <span
      aria-hidden="true"
      className={cn('flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-lg', className)}
      // 26 = ~15% alpha on a #rrggbb color.
      style={color ? { backgroundColor: `${color}26` } : undefined}
    >
      {icon || '📦'}
    </span>
  )
}
