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
import { ItemGroup } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { AccountSelect } from '@/features/accounts/AccountSelect'
import { netsIn, useMemberBalances } from '@/features/balances/hooks'
import { netWith, suggestPayments } from '@/features/balances/simplify'
import type { Group, Member } from '@/features/group/api'
import { GroupLoader } from '@/features/group/GroupLoader'
import { firstName } from '@/features/group/names'
import { useMyProfile } from '@/features/profile/hooks'
import { todayISO } from '@/lib/dates'
import { friendlyError } from '@/lib/errors'
import { formatINR, paiseToInput, parseRupees, type Paise } from '@/lib/money'
import { androidIntentUrl, detectPlatform, upiApp, upiLink, type UpiAppId } from '@/lib/upi'
import { cn } from '@/lib/utils'
import { useGroupSettlements, useRecordSettlement } from './hooks'
import { RecordSettlementDrawer } from './RecordSettlementDrawer'
import { balanceHeadline, buildSettlement, settleNote } from './settlement'
import { SettlementRow } from './SettlementRow'
import { UpiQr } from './UpiQr'

/** Settle up with one person in one group. */
export function SettlePage({ groupId, personId }: { groupId: string; personId: string }) {
  return (
    <GroupLoader id={groupId}>
      {(group) => <SettleWith key={group.id} group={group} other={group.members.find((m) => m.id === personId)} />}
    </GroupLoader>
  )
}

function SettleWith({ group, other }: { group: Group; other: Member | undefined }) {
  const me = useUser().id
  const balances = useMemberBalances()
  const [recordOpen, setRecordOpen] = useState(false)
  // The same suggestion as "Who pays whom" on the group page.
  const net = useMemo(
    () => (other ? netWith(suggestPayments(netsIn(balances.data ?? [], group.id)), me, other.id) : 0),
    [balances.data, group.id, me, other],
  )

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title="Settle up" backTo="/groups/$id" backParams={{ id: group.id }} />

      {(!other || other.id === me) && (
        <Alert>
          <UsersIcon />
          <AlertTitle>This person isn’t in {group.name}</AlertTitle>
          <AlertDescription>Open the group and pick someone to settle with.</AlertDescription>
        </Alert>
      )}
      {balances.isPending && <Skeleton className="h-28 w-full rounded-xl" />}
      {balances.isError && (
        <ErrorAlert title="Couldn’t load your balance" error={balances.error} onRetry={() => balances.refetch()} />
      )}

      {other && other.id !== me && balances.isSuccess && (
        <>
          <Card>
            <CardHeader>
              <CardDescription>{group.name}</CardDescription>
              <CardTitle
                className={cn('text-2xl tabular-nums', net > 0 && 'text-primary', net < 0 && 'text-destructive')}
              >
                {balanceHeadline(net, firstName(other.name), formatINR)}
              </CardTitle>
            </CardHeader>
          </Card>

          {net < 0 && <PaySection key={net} mate={other} group={group} owed={-net} />}
          {net > 0 && <ReceiveSection mate={other} group={group} />}

          <Button variant="outline" size="lg" onClick={() => setRecordOpen(true)}>
            <ReceiptTextIcon data-icon="inline-start" />
            Record a payment
          </Button>
          <RecordSettlementDrawer
            open={recordOpen}
            onOpenChange={setRecordOpen}
            groupId={group.id}
            other={other}
            iPaid={net <= 0}
            amount={Math.abs(net)}
          />

          <History groupId={group.id} other={other} />
        </>
      )}
    </section>
  )
}

/** I owe: pay through UPI, then confirm before anything is recorded. */
function PaySection({ mate, group, owed }: { mate: Member; group: Group; owed: Paise }) {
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
    ? { upiId: mate.upiId, name: mate.name, amount: amount ?? 0, note: settleNote(group.name), ref: settlementId }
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
      groupId: group.id,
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
function ReceiveSection({ mate, group }: { mate: Member; group: Group }) {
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
          link={upiLink({ upiId: myUpi, name: profile.data.full_name, note: settleNote(group.name) })}
          upiId={myUpi}
        />
      </CardContent>
    </Card>
  )
}

/** Payments between this person and me in this group. */
function History({ groupId, other }: { groupId: string; other: Member }) {
  const settlements = useGroupSettlements(groupId)
  const me = useUser().id
  const ours = settlements.data?.filter((s) =>
    [s.from_user_id, s.to_user_id].every((id) => id === me || id === other.id),
  )

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-medium text-muted-foreground">Payments with {firstName(other.name)}</h2>
      {settlements.isPending && <Skeleton className="h-14 w-full rounded-lg" />}
      {settlements.isError && (
        <ErrorAlert title="Couldn’t load payments" error={settlements.error} onRetry={() => settlements.refetch()} />
      )}
      {ours?.length === 0 && (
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
        {ours?.map((s) => (
          <SettlementRow key={s.id} settlement={s} showDate />
        ))}
      </ItemGroup>
    </section>
  )
}
