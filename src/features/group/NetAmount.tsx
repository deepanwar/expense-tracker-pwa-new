import { formatINR, type Paise } from '@/lib/money'
import { cn } from '@/lib/utils'

/** My net in a group: "you get ₹600" / "you owe ₹600" / "settled". */
export function NetAmount({ net }: { net: Paise }) {
  return (
    <span
      className={cn(
        'text-sm tabular-nums',
        net > 0 ? 'text-primary' : net < 0 ? 'text-destructive' : 'text-muted-foreground',
      )}
    >
      {net === 0 ? 'Settled' : net > 0 ? `You get ${formatINR(net)}` : `You owe ${formatINR(-net)}`}
    </span>
  )
}
