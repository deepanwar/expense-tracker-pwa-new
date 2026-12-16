import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { useUser } from '@/auth/useSession'
import { AmountInput } from '@/components/AmountInput'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { AccountSelect } from '@/features/accounts/AccountSelect'
import { useHasNoAccounts } from '@/features/accounts/hooks'
import { NoAccountsAlert } from '@/features/accounts/NoAccountsAlert'
import type { Member } from '@/features/group/api'
import { GroupField } from '@/features/group/GroupField'
import { firstName } from '@/features/group/names'
import { isISODate } from '@/lib/dates'
import { friendlyError } from '@/lib/errors'
import { parseRupees } from '@/lib/money'
import { DeleteTransactionButton } from './DeleteTransactionButton'
import { useSaveTransaction } from './hooks'
import { buildLoanPayload, type LoanDirection } from './payload'
import { useReturn } from './useReturn'

export type LoanValues = {
  direction: LoanDirection
  amountText: string
  accountId: string | null
  description: string
  date: string
  notes: string
}

export type LoanGroup = { id: string | null; name: string; others: Pick<Member, 'id' | 'name'>[] }

type Props = {
  id?: string
  /** Groups the loan can go in, with the other people in each. One entry when editing. */
  groups: readonly LoanGroup[]
  initialGroupId: string | null
  /** The other person on the loan. */
  initialOtherId: string | null
  initial: LoanValues
}

/** Lend to or borrow from someone in a group. Saved as a `loan` transaction (D8: carries the group). */
export function LoanForm({ id, groups, initialGroupId, initialOtherId, initial }: Props) {
  const me = useUser().id
  const goBack = useReturn()
  const save = useSaveTransaction()
  const noAccounts = useHasNoAccounts()
  const [groupId, setGroupId] = useState(initialGroupId)
  const [otherId, setOtherId] = useState(initialOtherId)
  const others = groups.find((g) => g.id === groupId)?.others ?? []
  // Changing the group can leave the chosen person behind.
  const other = others.find((o) => o.id === otherId) ?? others[0]
  const name = other ? firstName(other.name) : ''

  const [v, setV] = useState(initial)
  const [submitted, setSubmitted] = useState(false)
  const set = <K extends keyof LoanValues>(key: K, value: LoanValues[K]) => setV((s) => ({ ...s, [key]: value }))

  const amount = parseRupees(v.amountText)
  const lent = v.direction === 'lent'
  const errors = {
    amount: !amount || amount <= 0 ? 'Enter an amount, like 500.' : null,
    accountId: lent && !v.accountId ? 'Choose the account you paid from.' : null,
    date: !isISODate(v.date) ? 'Choose a date.' : null,
  }
  const show = (key: keyof typeof errors) => (submitted ? errors[key] : null)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (!other || Object.values(errors).some(Boolean)) return
    const payload = buildLoanPayload({
      id,
      me,
      otherId: other.id,
      groupId,
      direction: v.direction,
      amount: amount!,
      accountId: lent ? v.accountId : null,
      // An empty description gets a readable default.
      description: v.description.trim() || (lent ? `Loan to ${name}` : `Loan from ${name}`),
      date: v.date,
      notes: v.notes,
    })
    save.mutate(payload, {
      onSuccess: () => {
        toast.success(id ? 'Loan updated' : 'Loan added')
        goBack()
      },
      onError: (err) => toast.error(friendlyError(err)),
    })
  }

  const groupField = (
    <GroupField
      id="loan-group"
      groups={groups.flatMap((g) => (g.id ? [{ id: g.id, name: g.name, members: g.others }] : []))}
      value={groupId ?? ''}
      onChange={setGroupId}
    />
  )
  // Only me in this group: nothing to fill in until someone joins. Typed values are kept.
  if (!other) return <FieldGroup>{groupField}</FieldGroup>

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
      {lent && noAccounts && <NoAccountsAlert />}

      {(groupId || others.length > 1) && (
        <FieldGroup>
          {groupField}
          {others.length > 1 && (
            <Field>
              <FieldLabel htmlFor="loan-person">Person</FieldLabel>
              <Select value={other.id} onValueChange={setOtherId}>
                <SelectTrigger id="loan-person" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {others.map((o) => (
                      <SelectItem key={o.id} value={o.id}>
                        {o.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}
        </FieldGroup>
      )}

      <ToggleGroup
        type="single"
        variant="outline"
        value={v.direction}
        onValueChange={(next) => (next === 'lent' || next === 'borrowed') && set('direction', next)}
        aria-label="Direction"
        className="grid w-full grid-cols-2"
        spacing={0}
      >
        <ToggleGroupItem value="lent">I lent {name}</ToggleGroupItem>
        <ToggleGroupItem value="borrowed">{name} lent me</ToggleGroupItem>
      </ToggleGroup>

      <FieldGroup>
        <Field data-invalid={!!show('amount')}>
          <FieldLabel htmlFor="loan-amount">Amount</FieldLabel>
          <AmountInput
            id="loan-amount"
            autoFocus={!id}
            value={v.amountText}
            onValueChange={(text) => set('amountText', text)}
            aria-invalid={!!show('amount')}
          />
          <FieldError>{show('amount')}</FieldError>
        </Field>

        {lent ? (
          <Field data-invalid={!!show('accountId')}>
            <FieldLabel htmlFor="loan-account">Paid from</FieldLabel>
            <AccountSelect
              id="loan-account"
              value={v.accountId}
              onChange={(a) => set('accountId', a)}
              invalid={!!show('accountId')}
            />
            <FieldError>{show('accountId')}</FieldError>
          </Field>
        ) : (
          <FieldDescription>
            The loan is recorded against {name}. Your account balances don’t change until you settle up.
          </FieldDescription>
        )}

        <Field>
          <FieldLabel htmlFor="loan-description">Description (optional)</FieldLabel>
          <Input
            id="loan-description"
            value={v.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder={lent ? `Loan to ${name}` : `Loan from ${name}`}
            maxLength={100}
            autoComplete="off"
          />
        </Field>

        <Field data-invalid={!!show('date')}>
          <FieldLabel htmlFor="loan-date">Date</FieldLabel>
          <Input
            id="loan-date"
            type="date"
            value={v.date}
            onChange={(e) => set('date', e.target.value)}
            aria-invalid={!!show('date')}
          />
          <FieldError>{show('date')}</FieldError>
        </Field>

        <Field>
          <FieldLabel htmlFor="loan-notes">Notes (optional)</FieldLabel>
          <Textarea id="loan-notes" value={v.notes} onChange={(e) => set('notes', e.target.value)} maxLength={500} />
        </Field>
      </FieldGroup>

      <div className="flex flex-col gap-2">
        <Button type="submit" size="lg" disabled={save.isPending}>
          {save.isPending && <Spinner data-icon="inline-start" />}
          {id ? 'Save changes' : 'Add loan'}
        </Button>
        {id && <DeleteTransactionButton id={id} />}
      </div>
    </form>
  )
}
