import { useNavigate } from '@tanstack/react-router'
import { UsersIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { useUser } from '@/auth/useSession'
import { AmountInput } from '@/components/AmountInput'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { AccountSelect } from '@/features/accounts/AccountSelect'
import { useHasNoAccounts } from '@/features/accounts/hooks'
import { NoAccountsAlert } from '@/features/accounts/NoAccountsAlert'
import { CategoryPicker } from '@/features/categories/CategoryPicker'
import { isISODate } from '@/lib/dates'
import { friendlyError } from '@/lib/errors'
import { paiseToInput, type Paise } from '@/lib/money'
import { DeleteTransactionButton } from './DeleteTransactionButton'
import { useSaveTransaction } from './hooks'
import type { PersonalTxnValues } from './formValues'
import { buildPersonalPayload } from './payload'
import type { TemplateMode } from './templateMode'

type Props = {
  /** Set when editing an existing transaction. */
  id?: string
  /** Fixed per form; the Add page switches forms instead. */
  initial: PersonalTxnValues
  /** Set when the form edits a recurring rule's template. */
  template?: TemplateMode
  /** Offers "Make this a shared expense"; gets the form as typed, including unsaved edits. */
  onMakeShared?: (values: PersonalTxnValues) => void
}

/** Add/edit form for a personal expense or income. Saves through save_transaction. */
export function TransactionForm({ id, initial, template, onMakeShared }: Props) {
  const user = useUser()
  const navigate = useNavigate()
  const save = useSaveTransaction()
  const noAccounts = useHasNoAccounts()

  const type = initial.type
  const [amountText, setAmountText] = useState(initial.amount ? paiseToInput(initial.amount) : '')
  const [amount, setAmount] = useState<Paise | null>(initial.amount)
  const [description, setDescription] = useState(initial.description)
  const [categoryId, setCategoryId] = useState(initial.categoryId)
  const [accountId, setAccountId] = useState(initial.accountId)
  const [date, setDate] = useState(initial.date)
  const [notes, setNotes] = useState(initial.notes)
  const [submitted, setSubmitted] = useState(false)

  const errors = {
    amount: amount === null || amount <= 0 ? 'Enter an amount, like 250 or 99.50.' : null,
    description: !description.trim()
      ? 'Add a short description.'
      : description.trim().length > 100
        ? 'Keep it under 100 characters.'
        : null,
    categoryId: !categoryId ? 'Choose a category.' : null,
    accountId: !accountId ? 'Choose an account.' : null,
    date: !isISODate(date) ? 'Choose a date.' : null,
  }
  const show = (key: keyof typeof errors) => (submitted ? errors[key] : null)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (Object.values(errors).some(Boolean)) return
    const payload = buildPersonalPayload({
      id,
      type,
      userId: user.id,
      amount: amount!,
      accountId: accountId!,
      categoryId,
      description,
      date,
      notes,
    })
    if (template) return template.onSubmit(payload)
    save.mutate(payload, {
      onSuccess: () => {
        toast.success(id ? 'Transaction updated' : type === 'income' ? 'Income added' : 'Expense added')
        void navigate({ to: '/transactions' })
      },
      onError: (err) => toast.error(friendlyError(err)),
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
      {noAccounts && <NoAccountsAlert />}

      <FieldGroup>
        <Field data-invalid={!!show('amount')}>
          <FieldLabel htmlFor="txn-amount">Amount</FieldLabel>
          <AmountInput
            id="txn-amount"
            autoFocus={!id && !template}
            value={amountText}
            onValueChange={(text, paise) => {
              setAmountText(text)
              setAmount(paise)
            }}
            aria-invalid={!!show('amount')}
          />
          <FieldError>{show('amount')}</FieldError>
        </Field>

        <Field data-invalid={!!show('description')}>
          <FieldLabel htmlFor="txn-description">Description</FieldLabel>
          <Input
            id="txn-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={type === 'income' ? 'Salary' : 'Lunch at office'}
            maxLength={100}
            autoComplete="off"
            enterKeyHint="next"
            aria-invalid={!!show('description')}
          />
          <FieldError>{show('description')}</FieldError>
        </Field>

        <Field data-invalid={!!show('categoryId')}>
          <FieldLabel htmlFor="txn-category">Category</FieldLabel>
          <CategoryPicker
            id="txn-category"
            kind={type}
            value={categoryId}
            onChange={setCategoryId}
            invalid={!!show('categoryId')}
          />
          <FieldError>{show('categoryId')}</FieldError>
        </Field>

        <Field data-invalid={!!show('accountId')}>
          <FieldLabel htmlFor="txn-account">{type === 'income' ? 'Received in' : 'Paid from'}</FieldLabel>
          <AccountSelect id="txn-account" value={accountId} onChange={setAccountId} invalid={!!show('accountId')} />
          <FieldError>{show('accountId')}</FieldError>
        </Field>

        {!template && (
          <Field data-invalid={!!show('date')}>
            <FieldLabel htmlFor="txn-date">Date</FieldLabel>
            <Input
              id="txn-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={!!show('date')}
            />
            <FieldError>{show('date')}</FieldError>
          </Field>
        )}

        <Field>
          <FieldLabel htmlFor="txn-notes">Notes (optional)</FieldLabel>
          <Textarea id="txn-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
        </Field>
      </FieldGroup>

      <div className="flex flex-col gap-2">
        <Button type="submit" size="lg" disabled={template ? template.pending : save.isPending}>
          {(template ? template.pending : save.isPending) && <Spinner data-icon="inline-start" />}
          {template ? template.submitLabel : id ? 'Save changes' : type === 'income' ? 'Add income' : 'Add expense'}
        </Button>
        {onMakeShared && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={save.isPending}
            onClick={() => onMakeShared({ type, amount, description, categoryId, accountId, date, notes })}
          >
            <UsersIcon data-icon="inline-start" />
            Make this a shared expense
          </Button>
        )}
        {id && !template && <DeleteTransactionButton id={id} />}
      </div>
    </form>
  )
}
