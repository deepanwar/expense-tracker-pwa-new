import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { useUser } from '@/auth/useSession'
import { AmountInput } from '@/components/AmountInput'
import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldTitle } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { AccountSelect } from '@/features/accounts/AccountSelect'
import { firstName } from '@/features/group/names'
import { isISODate, todayISO } from '@/lib/dates'
import { friendlyError } from '@/lib/errors'
import { paiseToInput, parseRupees, type Paise } from '@/lib/money'
import { useRecordSettlement } from './hooks'
import { buildSettlement, METHOD_LABELS, type SettlementMethod } from './settlement'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  groupId: string | null
  other: { id: string; name: string }
  /** Prefill: who paid and how much. */
  iPaid: boolean
  amount: Paise
}

/** Record a payment made outside the UPI flow (cash, bank transfer, or UPI done elsewhere). */
export function RecordSettlementDrawer({ open, onOpenChange, ...rest }: Props) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerContent>
        {open && <RecordForm {...rest} onDone={() => onOpenChange(false)} />}
      </DrawerContent>
    </Drawer>
  )
}

function RecordForm({ groupId, other, iPaid: initialIPaid, amount: initialAmount, onDone }: Omit<Props, 'open' | 'onOpenChange'> & { onDone: () => void }) {
  const me = useUser().id
  const record = useRecordSettlement()
  const name = firstName(other.name)

  const [iPaid, setIPaid] = useState(initialIPaid)
  const [amountText, setAmountText] = useState(initialAmount > 0 ? paiseToInput(initialAmount) : '')
  const [method, setMethod] = useState<SettlementMethod>('cash')
  const [accountId, setAccountId] = useState<string | null>(null)
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const amount = parseRupees(amountText)
  const errors = {
    amount: !amount || amount <= 0 ? 'Enter an amount.' : null,
    // Money left my account, so the account balance needs to know which one.
    accountId: iPaid && !accountId ? 'Choose the account you paid from.' : null,
    date: !isISODate(date) ? 'Choose a date.' : null,
  }
  const show = (key: keyof typeof errors) => (submitted ? errors[key] : null)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (Object.values(errors).some(Boolean)) return
    const row = buildSettlement({
      me,
      otherId: other.id,
      groupId,
      iPaid,
      amount: amount!,
      accountId,
      method,
      date,
      note,
    })
    record.mutate(row, {
      onSuccess: () => {
        toast.success('Payment recorded')
        onDone()
      },
      onError: (err) => toast.error(friendlyError(err)),
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-col">
      <DrawerHeader>
        <DrawerTitle>Record a payment</DrawerTitle>
        <DrawerDescription>Cash, bank transfer, or a UPI payment made outside the app.</DrawerDescription>
      </DrawerHeader>

      <FieldGroup className="overflow-y-auto px-4">
        <ToggleGroup
          type="single"
          variant="outline"
          value={iPaid ? 'me' : 'them'}
          onValueChange={(next) => next && setIPaid(next === 'me')}
          aria-label="Who paid"
          className="grid w-full grid-cols-2"
          spacing={0}
        >
          <ToggleGroupItem value="me">I paid {name}</ToggleGroupItem>
          <ToggleGroupItem value="them">{name} paid me</ToggleGroupItem>
        </ToggleGroup>

        <Field data-invalid={!!show('amount')}>
          <FieldLabel htmlFor="settle-amount">Amount</FieldLabel>
          <AmountInput
            id="settle-amount"
            value={amountText}
            onValueChange={(text) => setAmountText(text)}
            aria-invalid={!!show('amount')}
          />
          <FieldError>{show('amount')}</FieldError>
        </Field>

        <Field>
          <FieldTitle>Method</FieldTitle>
          <ToggleGroup
            type="single"
            variant="outline"
            value={method}
            onValueChange={(next) => next && setMethod(next as SettlementMethod)}
            aria-label="Method"
            className="grid w-full grid-cols-2"
          >
            {(['cash', 'upi', 'bank_transfer', 'other'] as const).map((m) => (
              <ToggleGroupItem key={m} value={m}>
                {METHOD_LABELS[m]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </Field>

        <Field data-invalid={!!show('accountId')}>
          <FieldLabel htmlFor="settle-account">{iPaid ? 'Paid from' : 'Received in (optional)'}</FieldLabel>
          <AccountSelect id="settle-account" value={accountId} onChange={setAccountId} invalid={!!show('accountId')} />
          {show('accountId') ? (
            <FieldError>{show('accountId')}</FieldError>
          ) : (
            !iPaid && <FieldDescription>Pick one so that account’s balance goes up.</FieldDescription>
          )}
        </Field>

        <Field data-invalid={!!show('date')}>
          <FieldLabel htmlFor="settle-date">Date</FieldLabel>
          <Input id="settle-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <FieldError>{show('date')}</FieldError>
        </Field>

        <Field>
          <FieldLabel htmlFor="settle-note">Note (optional)</FieldLabel>
          <Input id="settle-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={100} />
        </Field>
      </FieldGroup>

      <DrawerFooter>
        <Button type="submit" size="lg" disabled={record.isPending}>
          {record.isPending && <Spinner data-icon="inline-start" />}
          Record payment
        </Button>
        <DrawerClose asChild>
          <Button type="button" variant="outline" size="lg">
            Cancel
          </Button>
        </DrawerClose>
      </DrawerFooter>
    </form>
  )
}
