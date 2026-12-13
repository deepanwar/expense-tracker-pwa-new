import { Link } from '@tanstack/react-router'
import { CircleAlertIcon, HandshakeIcon, QrCodeIcon, ReceiptTextIcon, UsersIcon } from 'lucide-react'
import { useMemo, useState, type MouseEvent } from 'react'
import { toast } from 'sonner'
import { useUser } from '@/auth/useSession'
import { AmountInput } from '@/components/AmountInput'
import { ErrorAlert } from '@/components/ErrorAlert'
import { PageHeader } from '@/components/PageHeader'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { AccountSelect } from '@/features/accounts/AccountSelect'
import { useFlatmate, useMyNet } from '@/features/balances/hooks'
import type { Member } from '@/features/group/api'
import { firstName } from '@/features/group/names'
import { useMyProfile } from '@/features/profile/hooks'
import { formatDayHeader, todayISO } from '@/lib/dates'
import { friendlyError } from '@/lib/errors'
import { formatINR, paiseToInput, parseRupees, type Paise } from '@/lib/money'
import { androidIntentUrl, detectPlatform, upiApp, upiLink, type UpiAppId } from '@/lib/upi'
import { cn } from '@/lib/utils'
import { useDeleteSettlement, useRecordSettlement, useSettlements } from './hooks'
import { RecordSettlementDrawer } from './RecordSettlementDrawer'
import { balanceHeadline, buildSettlement, describeSettlement, METHOD_LABELS } from './settlement'
import { UpiQr } from './UpiQr'

export function SettlePage() {
  const { group, mate } = useFlatmate()
  const net = useMyNet()
  const [recordOpen, setRecordOpen] = useState(false)

  const loading = group.isPending || net.isPending
  const error = group.error ?? net.error

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title="Settle up" backTo="/" />

      {loading && <Skeleton className="h-28 w-full rounded-xl" />}
      {error && (
        <ErrorAlert
          title="Couldn’t load your balance"
          error={error}
          onRetry={() => void Promise.all([group.refetch(), net.refetch()])}
        />
      )}

      {!loading && !error && !mate && (
        <Alert>
          <UsersIcon />
          <AlertTitle>Add your flatmate first</AlertTitle>
          <AlertDescription>Settling up needs someone to settle with.</AlertDescription>
          <AlertAction>
            <Button asChild size="sm" variant="outline">
              <Link to="/settings/group">Set up</Link>
            </Button>
          </AlertAction>
        </Alert>
      )}

      {mate && net.data !== undefined && group.data && (
        <>
          <Card>
            <CardHeader>
              <CardDescription>Flat balance</CardDescription>
              <CardTitle
                className={cn(
                  'text-2xl tabular-nums',
                  net.data > 0 && 'text-primary',
                  net.data < 0 && 'text-destructive',
                )}
              >
                {balanceHeadline(net.data, firstName(mate.name), formatINR)}
              </CardTitle>
            </CardHeader>
          </Card>

          {net.data < 0 && <PaySection key={net.data} mate={mate} groupId={group.data.id} owed={-net.data} />}
          {net.data > 0 && <ReceiveSection mate={mate} />}

          <Button variant="outline" size="lg" onClick={() => setRecordOpen(true)}>
            <ReceiptTextIcon data-icon="inline-start" />
            Record a payment
          </Button>
          <RecordSettlementDrawer
            open={recordOpen}
            onOpenChange={setRecordOpen}
            groupId={group.data.id}
            other={mate}
            iPaid={net.data <= 0}
            amount={Math.abs(net.data)}
          />

          <History />
        </>
      )}
    </section>
  )
}

/** I owe: pay through UPI, then confirm before anything is recorded. */
function PaySection({ mate, groupId, owed }: { mate: Member; groupId: string; owed: Paise }) {
  const me = useUser().id
  const profile = useMyProfile()
  const record = useRecordSettlement()
  const platform = useMemo(() => detectPlatform(navigator.userAgent), [])
  const name = firstName(mate.name)

  const [amountText, setAmountText] = useState(paiseToInput(owed))
  const [accountId, setAccountId] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  // Generated up front: it is the UPI `tr` reference and the settlement row id.
  const [settlementId, setSettlementId] = useState(() => crypto.randomUUID())
  const [confirming, setConfirming] = useState<{ app: UpiAppId | null } | null>(null)

  const amount = parseRupees(amountText)
  const errors = {
    amount: !amount || amount <= 0 ? 'Enter an amount.' : null,
    accountId: !accountId ? 'Choose the account you’ll pay from.' : null,
  }
  const valid = !errors.amount && !errors.accountId
  const show = (key: keyof typeof errors) => (submitted ? errors[key] : null)

  const preferred = upiApp(profile.data?.preferred_upi_app)
  const payment = mate.upiId
    ? { upiId: mate.upiId, name: mate.name, amount: amount ?? 0, note: 'Flat settle up', ref: settlementId }
    : null

  /** Only a user tap opens a payment link; invalid input stops it. */
  function launch(e: MouseEvent, app: UpiAppId | null) {
    setSubmitted(true)
    if (!valid) {
      e.preventDefault()
      return
    }
    setConfirming({ app })
  }

  function confirmPaid() {
    const row = buildSettlement({
      id: settlementId,
      me,
      otherId: mate.id,
      groupId,
      iPaid: true,
      amount: amount!,
      accountId,
      method: 'upi',
      paymentApp: confirming?.app ?? null,
      date: todayISO(),
      note: '',
    })
    record.mutate(row, {
      onSuccess: () => {
        toast.success(`Recorded ${formatINR(amount!)} paid to ${name}`)
        setConfirming(null)
        setSettlementId(crypto.randomUUID())
      },
      onError: (err) => toast.error(friendlyError(err)),
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pay {name}</CardTitle>
        <CardDescription>Pay with any UPI app, then confirm here.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <FieldGroup>
          <Field data-invalid={!!show('amount')}>
            <FieldLabel htmlFor="pay-amount">Amount</FieldLabel>
            <AmountInput
              id="pay-amount"
              value={amountText}
              onValueChange={(text) => setAmountText(text)}
              aria-invalid={!!show('amount')}
            />
            <FieldError>{show('amount')}</FieldError>
          </Field>
          <Field data-invalid={!!show('accountId')}>
            <FieldLabel htmlFor="pay-account">Paid from</FieldLabel>
            <AccountSelect id="pay-account" value={accountId} onChange={setAccountId} invalid={!!show('accountId')} />
            <FieldError>{show('accountId')}</FieldError>
          </Field>
        </FieldGroup>

        {!payment ? (
          <Alert>
            <CircleAlertIcon />
            <AlertTitle>{name} hasn’t added a UPI ID</AlertTitle>
            <AlertDescription>
              Ask them to add it in Settings → UPI. Until then, pay another way and use “Record a payment”.
            </AlertDescription>
          </Alert>
        ) : platform === 'android' ? (
          <div className="flex flex-col gap-2">
            {preferred && (
              <Button asChild size="lg">
                <a href={androidIntentUrl(payment, preferred.id, window.location.href)} onClick={(e) => launch(e, preferred.id)}>
                  Pay with {preferred.label}
                </a>
              </Button>
            )}
            <Button asChild size="lg" variant={preferred ? 'outline' : 'default'}>
              <a href={upiLink(payment)} onClick={(e) => launch(e, null)}>
                {preferred ? 'Choose another UPI app' : 'Pay with a UPI app'}
              </a>
            </Button>
            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="lg" className="w-full">
                  <QrCodeIcon data-icon="inline-start" />
                  Show QR code instead
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="flex flex-col gap-3 pt-2">
                <UpiQr link={upiLink(payment)} upiId={payment.upiId} />
                <Button variant="outline" onClick={(e) => launch(e, null)}>
                  I’ve paid
                </Button>
              </CollapsibleContent>
            </Collapsible>
          </div>
        ) : (
          // iOS can't open a specific UPI app reliably: QR code and UPI ID first.
          <div className="flex flex-col gap-3">
            <UpiQr link={upiLink(payment)} upiId={payment.upiId} />
            <Button size="lg" onClick={(e) => launch(e, null)}>
              I’ve paid
            </Button>
            <Button asChild variant="outline" size="lg">
              <a href={upiLink(payment)} onClick={(e) => launch(e, null)}>
                Open a UPI app
              </a>
            </Button>
          </div>
        )}
      </CardContent>

      <AlertDialog open={!!confirming} onOpenChange={(open) => !open && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Did the payment go through?</AlertDialogTitle>
            <AlertDialogDescription>
              Only say yes if your UPI app showed it as successful. This records {amount ? formatINR(amount) : ''} paid
              to {name}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>No, not yet</AlertDialogCancel>
            <AlertDialogAction
              disabled={record.isPending}
              onClick={(e) => {
                e.preventDefault()
                confirmPaid()
              }}
            >
              {record.isPending && <Spinner data-icon="inline-start" />}
              Yes, record it
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

/** They owe me: show my UPI QR so they can scan it from their phone. */
function ReceiveSection({ mate }: { mate: Member }) {
  const profile = useMyProfile()
  const myUpi = profile.data?.upi_id
  const name = firstName(mate.name)

  if (!profile.data) return null
  if (!myUpi) {
    return (
      <Alert>
        <CircleAlertIcon />
        <AlertTitle>Add your UPI ID</AlertTitle>
        <AlertDescription>So {name} can pay you straight from their phone.</AlertDescription>
        <AlertAction>
          <Button asChild size="sm" variant="outline">
            <Link to="/settings/upi">Add</Link>
          </Button>
        </AlertAction>
      </Alert>
    )
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Get paid</CardTitle>
        <CardDescription>
          {name} can tap Settle up on their phone, or scan this. Then record it below once the money arrives.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <UpiQr
          link={upiLink({ upiId: myUpi, name: profile.data.full_name, note: 'Flat settle up' })}
          upiId={myUpi}
        />
      </CardContent>
    </Card>
  )
}

function History() {
  const me = useUser().id
  const settlements = useSettlements()
  const { group } = useFlatmate()
  const del = useDeleteSettlement()
  const [deleting, setDeleting] = useState<string | null>(null)
  const nameOf = (id: string) => firstName(group.data?.members.find((m) => m.id === id)?.name ?? 'Someone')

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-medium text-muted-foreground">Payments</h2>
      {settlements.isPending && <Skeleton className="h-14 w-full rounded-lg" />}
      {settlements.isError && (
        <ErrorAlert title="Couldn’t load payments" error={settlements.error} onRetry={() => settlements.refetch()} />
      )}
      {settlements.data?.length === 0 && (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HandshakeIcon />
            </EmptyMedia>
            <EmptyTitle>No payments yet</EmptyTitle>
            <EmptyDescription>Settle-ups you record show up here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      <ItemGroup className="gap-0">
        {settlements.data?.map((s) => (
          <Item key={s.id} asChild>
            <button type="button" className="w-full text-left" onClick={() => setDeleting(s.id)}>
              <ItemContent>
                <ItemTitle>{describeSettlement(s, me, nameOf, formatINR)}</ItemTitle>
                <ItemDescription>
                  {[formatDayHeader(s.settled_on), METHOD_LABELS[s.method], upiApp(s.payment_app)?.label, s.note]
                    .filter(Boolean)
                    .join(' · ')}
                </ItemDescription>
              </ItemContent>
            </button>
          </Item>
        ))}
      </ItemGroup>

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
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
                del.mutate(deleting!, {
                  onSuccess: () => {
                    toast.success('Payment deleted')
                    setDeleting(null)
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
    </section>
  )
}
