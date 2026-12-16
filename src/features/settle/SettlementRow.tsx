import { HandshakeIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useUser } from '@/auth/useSession'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Spinner } from '@/components/ui/spinner'
import { useMemberNames } from '@/features/group/hooks'
import { formatDayHeader } from '@/lib/dates'
import { friendlyError } from '@/lib/errors'
import { formatINR } from '@/lib/money'
import { upiApp } from '@/lib/upi'
import type { Settlement } from './api'
import { useDeleteSettlement } from './hooks'
import { describeSettlement, METHOD_LABELS } from './settlement'

/** A payment between two members. Tapping one of mine offers to delete it. */
export function SettlementRow({ settlement: s, showDate }: { settlement: Settlement; showDate?: boolean }) {
  const me = useUser().id
  const names = useMemberNames()
  const del = useDeleteSettlement()
  const [confirming, setConfirming] = useState(false)

  const content = (
    <>
      <ItemMedia variant="icon">
        <HandshakeIcon />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle>{describeSettlement(s, me, (id) => names.get(id) ?? 'Someone', formatINR)}</ItemTitle>
        <ItemDescription>
          {[showDate && formatDayHeader(s.settled_on), METHOD_LABELS[s.method], upiApp(s.payment_app)?.label, s.note]
            .filter(Boolean)
            .join(' · ')}
        </ItemDescription>
      </ItemContent>
    </>
  )
  // Only the two people in a payment can delete it.
  if (s.from_user_id !== me && s.to_user_id !== me) return <Item>{content}</Item>

  return (
    <>
      <Item asChild>
        <button type="button" className="w-full text-left" onClick={() => setConfirming(true)}>
          {content}
        </button>
      </Item>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this payment?</AlertDialogTitle>
            <AlertDialogDescription>The balance goes back to what it was before it.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={del.isPending}
              onClick={(e) => {
                e.preventDefault()
                del.mutate(s.id, {
                  onSuccess: () => {
                    toast.success('Payment deleted')
                    setConfirming(false)
                  },
                  onError: (err) => toast.error(friendlyError(err)),
                })
              }}
            >
              {del.isPending && <Spinner data-icon="inline-start" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
