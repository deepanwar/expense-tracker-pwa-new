import { Link, useNavigate } from '@tanstack/react-router'
import { CircleAlertIcon, Trash2Icon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { useUser } from '@/auth/useSession'
import { AmountInput } from '@/components/AmountInput'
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
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { accountTypeMeta } from '@/features/accounts/accountTypes'
import { useAccounts } from '@/features/accounts/hooks'
import { CategoryPicker } from '@/features/categories/CategoryPicker'
import { isISODate } from '@/lib/dates'
import { friendlyError } from '@/lib/errors'
import { paiseToInput, type Paise } from '@/lib/money'
import { useDeleteTransaction, useSaveTransaction } from './hooks'
import type { PersonalTxnValues } from './formValues'
import { buildPersonalPayload } from './payload'

type Props = {
  /** Set when editing an existing transaction. */
  id?: string
  initial: PersonalTxnValues
}

/** Add/edit form for a personal expense or income. Saves through save_transaction. */
export function TransactionForm({ id, initial }: Props) {
  const user = useUser()
  const navigate = useNavigate()
  const save = useSaveTransaction()
  const accounts = useAccounts()

  const [type, setType] = useState(initial.type)
  const [amountText, setAmountText] = useState(initial.amount ? paiseToInput(initial.amount) : '')
  const [amount, setAmount] = useState<Paise | null>(initial.amount)
  const [description, setDescription] = useState(initial.description)
  const [categoryId, setCategoryId] = useState(initial.categoryId)
  const [accountId, setAccountId] = useState(initial.accountId)
  const [date, setDate] = useState(initial.date)
  const [notes, setNotes] = useState(initial.notes)
  const [submitted, setSubmitted] = useState(false)

  // Active accounts, plus the current one if it has since been archived.
  const accountOptions = (accounts.data ?? []).filter((a) => !a.is_archived || a.id === accountId)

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

  function handleTypeChange(next: string) {
    if (next !== 'expense' && next !== 'income') return
    setType(next)
    // Categories are per kind, so a category of the other kind no longer fits.
    if (next !== type) setCategoryId(null)
  }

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
      <ToggleGroup
        type="single"
        variant="outline"
        value={type}
        onValueChange={handleTypeChange}
        aria-label="Type"
        className="grid w-full grid-cols-2"
        spacing={0}
      >
        <ToggleGroupItem value="expense">Expense</ToggleGroupItem>
        <ToggleGroupItem value="income">Income</ToggleGroupItem>
      </ToggleGroup>

      {accounts.isSuccess && accountOptions.length === 0 && (
        <Alert>
          <CircleAlertIcon />
          <AlertTitle>Add an account first</AlertTitle>
          <AlertDescription>Every expense or income goes through one of your accounts.</AlertDescription>
          <AlertAction>
            <Button asChild size="sm" variant="outline">
              <Link to="/settings/accounts">Add</Link>
            </Button>
          </AlertAction>
        </Alert>
      )}

      <FieldGroup>
        <Field data-invalid={!!show('amount')}>
          <FieldLabel htmlFor="txn-amount">Amount</FieldLabel>
          <AmountInput
            id="txn-amount"
            autoFocus={!id}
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
          <Select value={accountId ?? ''} onValueChange={setAccountId}>
            <SelectTrigger id="txn-account" className="w-full" aria-invalid={!!show('accountId')}>
              <SelectValue placeholder="Choose an account" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {accountOptions.map((a) => {
                  const Icon = accountTypeMeta(a.type).icon
                  return (
                    <SelectItem key={a.id} value={a.id}>
                      <Icon />
                      {a.name}
                    </SelectItem>
                  )
                })}
              </SelectGroup>
            </SelectContent>
          </Select>
          <FieldError>{show('accountId')}</FieldError>
        </Field>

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

        <Field>
          <FieldLabel htmlFor="txn-notes">Notes (optional)</FieldLabel>
          <Textarea id="txn-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
        </Field>
      </FieldGroup>

      <div className="flex flex-col gap-2">
        <Button type="submit" size="lg" disabled={save.isPending}>
          {save.isPending && <Spinner data-icon="inline-start" />}
          {id ? 'Save changes' : type === 'income' ? 'Add income' : 'Add expense'}
        </Button>
        {id && <DeleteTransactionButton id={id} />}
      </div>
    </form>
  )
}

function DeleteTransactionButton({ id }: { id: string }) {
  const navigate = useNavigate()
  const del = useDeleteTransaction()

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="destructive" size="lg">
          <Trash2Icon data-icon="inline-start" />
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this transaction?</AlertDialogTitle>
          <AlertDialogDescription>It is removed from your lists, balances and reports.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={del.isPending}
            onClick={(e) => {
              e.preventDefault()
              del.mutate(id, {
                onSuccess: () => {
                  toast.success('Transaction deleted')
                  void navigate({ to: '/transactions' })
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
  )
}
