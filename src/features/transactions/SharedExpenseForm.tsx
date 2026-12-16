import { CheckIcon, PlusIcon, XIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { useUser } from '@/auth/useSession'
import { AmountInput } from '@/components/AmountInput'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { AccountSelect } from '@/features/accounts/AccountSelect'
import { useHasNoAccounts } from '@/features/accounts/hooks'
import { NoAccountsAlert } from '@/features/accounts/NoAccountsAlert'
import { CategoryPicker } from '@/features/categories/CategoryPicker'
import type { Group } from '@/features/group/api'
import { GroupField } from '@/features/group/GroupField'
import { firstName } from '@/features/group/names'
import { isISODate } from '@/lib/dates'
import { friendlyError } from '@/lib/errors'
import { formatINR, parseRupees, type Paise } from '@/lib/money'
import { cn } from '@/lib/utils'
import { DeleteTransactionButton } from './DeleteTransactionButton'
import { useSaveTransaction } from './hooks'
import { buildGroupExpensePayload } from './payload'
import type { TemplateMode } from './templateMode'
import { newRowKey, orderMembers, sharedTotals, splitOf, switchGroup, payersOf, type SharedValues } from './sharedForm'
import { useReturn } from './useReturn'

type Props = {
  id?: string
  /** Groups the bill can go in, including its current one. */
  groups: readonly Group[]
  initialGroupId: string
  initial: SharedValues
  /** Set when `id` is a personal expense being made shared. */
  converting?: boolean
  /** Set when the form edits a recurring rule's template. */
  template?: TemplateMode
}

/** Add/edit a shared group expense: who paid (one or more people) and how it splits. */
export function SharedExpenseForm({ id, groups, initialGroupId, initial, converting, template }: Props) {
  const me = useUser().id
  const goBack = useReturn()
  const save = useSaveTransaction()
  const noAccounts = useHasNoAccounts()

  const [v, setV] = useState(initial)
  const [groupId, setGroupId] = useState(initialGroupId)
  const members = groups.find((g) => g.id === groupId)?.members ?? []
  const [submitted, setSubmitted] = useState(false)
  const set = <K extends keyof SharedValues>(key: K, value: SharedValues[K]) => setV((s) => ({ ...s, [key]: value }))

  // Nobody to share with yet: GroupField says so, and Save stays off.
  const alone = members.length < 2

  // Members plus anyone on the bill who has since left, me first.
  const ids = orderMembers(me, [...new Set([...members.map((m) => m.id), ...v.payerRows.map((r) => r.userId)])])
  const nameOf = (userId: string) =>
    userId === me ? 'You' : firstName(members.find((m) => m.id === userId)?.name ?? 'Former member')

  const amount: Paise = parseRupees(v.amountText) ?? 0
  const { paid, owed, equalShares } = sharedTotals(v, me, ids, amount)
  const myPayerRows = v.payerRows.filter((r) => r.userId === me && parseRupees(r.text))

  const errors = {
    amount: amount <= 0 ? 'Enter an amount, like 1200 or 99.50.' : null,
    description: !v.description.trim() ? 'Add a short description.' : null,
    categoryId: !v.categoryId ? 'Choose a category.' : null,
    date: !isISODate(v.date) ? 'Choose a date.' : null,
    account:
      (v.paidBy === me && !v.accountId) || (v.paidBy === 'multiple' && myPayerRows.some((r) => !r.accountId))
        ? 'Choose the account you paid from.'
        : null,
    split: v.splitMethod === 'equal' && v.equalIds.length === 0 ? 'Pick at least one person.' : null,
  }
  const show = (key: keyof typeof errors) => (submitted ? errors[key] : null)
  // Payers and shares must add up to the total before Save is enabled.
  const balanced = amount > 0 && paid === amount && owed === amount

  function updateRow(key: string, patch: Partial<SharedValues['payerRows'][number]>) {
    set(
      'payerRows',
      v.payerRows.map((r) => (r.key === key ? { ...r, ...patch } : r)),
    )
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (alone || !balanced || Object.values(errors).some(Boolean)) return
    let payload
    try {
      payload = buildGroupExpensePayload({
        id,
        me,
        groupId,
        amount,
        description: v.description,
        categoryId: v.categoryId,
        date: v.date,
        notes: v.notes,
        payers: payersOf(v, me, amount),
        split: splitOf(v, ids),
      })
    } catch (err) {
      toast.error(friendlyError(err))
      return
    }
    if (template) return template.onSubmit(payload)
    save.mutate(payload, {
      onSuccess: () => {
        toast.success(converting ? 'Now a shared expense' : id ? 'Shared expense updated' : 'Shared expense added')
        goBack()
      },
      onError: (err) => toast.error(friendlyError(err)),
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
      {noAccounts && <NoAccountsAlert />}

      <FieldGroup>
        <GroupField
          id="shared-group"
          groups={groups}
          value={groupId}
          onChange={(next) => {
            setGroupId(next)
            const ids = groups.find((g) => g.id === next)!.members.map((m) => m.id)
            setV((s) => switchGroup(s, me, ids))
          }}
        />

        <Field data-invalid={!!show('amount')}>
          <FieldLabel htmlFor="shared-amount">Total amount</FieldLabel>
          <AmountInput
            id="shared-amount"
            autoFocus={!id && !template}
            value={v.amountText}
            onValueChange={(text) => set('amountText', text)}
            aria-invalid={!!show('amount')}
          />
          <FieldError>{show('amount')}</FieldError>
        </Field>

        <Field data-invalid={!!show('description')}>
          <FieldLabel htmlFor="shared-description">Description</FieldLabel>
          <Input
            id="shared-description"
            value={v.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder="Groceries"
            maxLength={100}
            autoComplete="off"
            enterKeyHint="next"
            aria-invalid={!!show('description')}
          />
          <FieldError>{show('description')}</FieldError>
        </Field>

        <Field data-invalid={!!show('categoryId')}>
          <FieldLabel htmlFor="shared-category">Category</FieldLabel>
          <CategoryPicker
            id="shared-category"
            kind="expense"
            value={v.categoryId}
            onChange={(c) => set('categoryId', c)}
            invalid={!!show('categoryId')}
          />
          <FieldError>{show('categoryId')}</FieldError>
        </Field>
      </FieldGroup>

      <FieldSet>
        <FieldLegend>Paid by</FieldLegend>
        {ids.length <= 2 ? (
          <ToggleGroup
            type="single"
            variant="outline"
            value={v.paidBy}
            onValueChange={(next) => next && set('paidBy', next)}
            aria-label="Paid by"
            className="grid w-full"
            style={{ gridTemplateColumns: `repeat(${ids.length + 1}, minmax(0, 1fr))` }}
            spacing={0}
          >
            {ids.map((uid) => (
              <ToggleGroupItem key={uid} value={uid} className="truncate">
                {nameOf(uid)}
              </ToggleGroupItem>
            ))}
            <ToggleGroupItem value="multiple">Multiple</ToggleGroupItem>
          </ToggleGroup>
        ) : (
          // Names don't fit side by side on a phone with more people.
          <Select value={v.paidBy} onValueChange={(next) => set('paidBy', next)}>
            <SelectTrigger className="w-full" aria-label="Paid by">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {ids.map((uid) => (
                  <SelectItem key={uid} value={uid}>
                    {nameOf(uid)}
                  </SelectItem>
                ))}
                <SelectItem value="multiple">Multiple people</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        )}

        {v.paidBy === me && (
          <Field data-invalid={!!show('account')}>
            <FieldLabel htmlFor="shared-account">Paid from</FieldLabel>
            <AccountSelect
              id="shared-account"
              value={v.accountId}
              onChange={(a) => set('accountId', a)}
              invalid={!!show('account')}
            />
            <FieldError>{show('account')}</FieldError>
          </Field>
        )}

        {v.paidBy === 'multiple' && (
          <FieldGroup className="gap-4">
            {v.payerRows.map((row) => {
              const mine = row.userId === me
              const extra = mine && v.payerRows.filter((r) => r.userId === me)[0]?.key !== row.key
              const rowInvalid = !!show('account') && mine && !!parseRupees(row.text) && !row.accountId
              return (
                <Field key={row.key} data-invalid={rowInvalid}>
                  <FieldLabel htmlFor={`payer-${row.key}`}>{nameOf(row.userId)}</FieldLabel>
                  <div className="flex gap-2">
                    <AmountInput
                      id={`payer-${row.key}`}
                      value={row.text}
                      onValueChange={(text) => updateRow(row.key, { text })}
                      className={mine ? 'w-32 shrink-0' : undefined}
                    />
                    {mine && (
                      <AccountSelect
                        value={row.accountId}
                        onChange={(a) => updateRow(row.key, { accountId: a })}
                        invalid={rowInvalid}
                        aria-label="Paid from"
                      />
                    )}
                    {extra && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remove this account"
                        onClick={() =>
                          set(
                            'payerRows',
                            v.payerRows.filter((r) => r.key !== row.key),
                          )
                        }
                      >
                        <XIcon />
                      </Button>
                    )}
                  </div>
                </Field>
              )
            })}
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                // New row for another of my accounts, after my last row.
                const at = v.payerRows.findLastIndex((r) => r.userId === me) + 1
                const rows = [...v.payerRows]
                rows.splice(at, 0, { key: newRowKey(), userId: me, accountId: null, text: '' })
                set('payerRows', rows)
              }}
            >
              <PlusIcon data-icon="inline-start" />
              Another account of mine
            </Button>
            <FieldError>{show('account')}</FieldError>
          </FieldGroup>
        )}
        <Remaining label="paid" total={amount} assigned={paid} />
      </FieldSet>

      <FieldSet>
        <FieldLegend>Split</FieldLegend>
        <ToggleGroup
          type="single"
          variant="outline"
          value={v.splitMethod}
          onValueChange={(next) => (next === 'equal' || next === 'exact') && set('splitMethod', next)}
          aria-label="Split method"
          className="grid w-full grid-cols-2"
          spacing={0}
        >
          <ToggleGroupItem value="equal">Equally</ToggleGroupItem>
          <ToggleGroupItem value="exact">Exact amounts</ToggleGroupItem>
        </ToggleGroup>

        {v.splitMethod === 'equal' ? (
          <FieldGroup className="gap-3" data-slot="checkbox-group">
            {ids.map((uid) => {
              const checked = v.equalIds.includes(uid)
              return (
                <Field key={uid} orientation="horizontal">
                  <Checkbox
                    id={`split-${uid}`}
                    checked={checked}
                    onCheckedChange={(c) =>
                      set('equalIds', c ? [...v.equalIds, uid] : v.equalIds.filter((x) => x !== uid))
                    }
                  />
                  <FieldContent>
                    <FieldLabel htmlFor={`split-${uid}`}>{nameOf(uid)}</FieldLabel>
                  </FieldContent>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {checked ? formatINR(equalShares.get(uid) ?? 0) : '—'}
                  </span>
                </Field>
              )
            })}
            <FieldError>{show('split')}</FieldError>
          </FieldGroup>
        ) : (
          <FieldGroup className="gap-4">
            {ids.map((uid) => (
              <Field key={uid} orientation="horizontal">
                <FieldLabel htmlFor={`share-${uid}`} className="w-20 shrink-0">
                  {nameOf(uid)}
                </FieldLabel>
                <AmountInput
                  id={`share-${uid}`}
                  value={v.exactText[uid] ?? ''}
                  onValueChange={(text) => set('exactText', { ...v.exactText, [uid]: text })}
                />
              </Field>
            ))}
            <Remaining label="split" total={amount} assigned={owed} />
          </FieldGroup>
        )}
      </FieldSet>

      <FieldGroup>
        {!template && (
          <Field data-invalid={!!show('date')}>
            <FieldLabel htmlFor="shared-date">Date</FieldLabel>
            <Input
              id="shared-date"
              type="date"
              value={v.date}
              onChange={(e) => set('date', e.target.value)}
              aria-invalid={!!show('date')}
            />
            <FieldError>{show('date')}</FieldError>
          </Field>
        )}

        <Field>
          <FieldLabel htmlFor="shared-notes">Notes (optional)</FieldLabel>
          <Textarea id="shared-notes" value={v.notes} onChange={(e) => set('notes', e.target.value)} maxLength={500} />
        </Field>
      </FieldGroup>

      <div className="flex flex-col gap-2">
        <Button type="submit" size="lg" disabled={(template ? template.pending : save.isPending) || !balanced || alone}>
          {(template ? template.pending : save.isPending) && <Spinner data-icon="inline-start" />}
          {template ? template.submitLabel : converting ? 'Save as shared expense' : id ? 'Save changes' : 'Add shared expense'}
        </Button>
        {id && !converting && !template && <DeleteTransactionButton id={id} />}
      </div>
    </form>
  )
}

/** "₹200 left to assign" / "₹50 too much" / "Adds up", live as amounts change. */
function Remaining({ label, total, assigned }: { label: string; total: Paise; assigned: Paise }) {
  if (total <= 0) return null
  const left = total - assigned
  return (
    <FieldDescription
      aria-live="polite"
      className={cn('flex items-center gap-1 tabular-nums', left !== 0 && 'text-destructive')}
    >
      {left === 0 ? (
        <>
          <CheckIcon className="size-4" />
          Adds up to {formatINR(total)}
        </>
      ) : left > 0 ? (
        `${formatINR(left)} left to ${label === 'paid' ? 'assign to payers' : 'split'}`
      ) : (
        `${formatINR(-left)} more than the total`
      )}
    </FieldDescription>
  )
}
