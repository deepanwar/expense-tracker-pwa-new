import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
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
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { friendlyError } from '@/lib/errors'
import { paiseToInput } from '@/lib/money'
import { ACCOUNT_TYPES, type AccountType } from './accountTypes'
import type { Account } from './api'
import { useSaveAccount } from './hooks'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The account to edit; omit to create one. */
  account?: Account
}

export function AccountFormDrawer({ open, onOpenChange, account }: Props) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerContent>
        {/* Keyed so the form state resets for each account. */}
        <AccountForm key={account?.id ?? 'new'} account={account} onDone={() => onOpenChange(false)} />
      </DrawerContent>
    </Drawer>
  )
}

function AccountForm({ account, onDone }: { account?: Account; onDone: () => void }) {
  const save = useSaveAccount()
  const [name, setName] = useState(account?.name ?? '')
  const [type, setType] = useState<AccountType>(account?.type ?? 'bank')
  const [amountText, setAmountText] = useState(paiseToInput(account?.opening_balance ?? 0))
  const [amount, setAmount] = useState<number | null>(Math.abs(account?.opening_balance ?? 0))
  const [owed, setOwed] = useState((account?.opening_balance ?? 0) < 0)
  const [archived, setArchived] = useState(account?.is_archived ?? false)
  const [submitted, setSubmitted] = useState(false)

  const trimmed = name.trim()
  const nameError = !trimmed ? 'Enter a name.' : trimmed.length > 40 ? 'Keep it under 40 characters.' : null
  const amountError = amountText !== '' && amount === null ? 'Enter a valid amount, like 1500 or 1500.50.' : null

  function handleTypeChange(next: AccountType) {
    setType(next)
    // Credit cards usually start with dues; only preset it for a new, untouched form.
    if (!account && amountText === '') setOwed(next === 'credit_card')
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (nameError || amountError) return
    const opening = amount ?? 0
    save.mutate(
      {
        id: account?.id,
        input: { name: trimmed, type, opening_balance: owed ? -opening : opening, is_archived: archived },
      },
      {
        onSuccess: () => {
          toast.success(account ? 'Account updated' : 'Account added')
          onDone()
        },
        onError: (err) => toast.error(friendlyError(err)),
      },
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-col">
      <DrawerHeader>
        <DrawerTitle>{account ? 'Edit account' : 'New account'}</DrawerTitle>
        <DrawerDescription>Accounts are private. Your flatmate never sees them.</DrawerDescription>
      </DrawerHeader>

      <FieldGroup className="overflow-y-auto px-4">
        <Field data-invalid={submitted && !!nameError}>
          <FieldLabel htmlFor="account-name">Name</FieldLabel>
          <Input
            id="account-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="HDFC Savings"
            maxLength={40}
            aria-invalid={submitted && !!nameError}
            className="h-11"
          />
          {submitted && <FieldError>{nameError}</FieldError>}
        </Field>

        <Field>
          <FieldLabel htmlFor="account-type">Type</FieldLabel>
          <Select value={type} onValueChange={(v) => handleTypeChange(v as AccountType)}>
            <SelectTrigger id="account-type" className="h-11 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ACCOUNT_TYPES.map(({ value, label, icon: Icon }) => (
                <SelectItem key={value} value={value}>
                  <Icon /> {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field data-invalid={!!amountError}>
          <FieldLabel htmlFor="account-opening">Opening balance</FieldLabel>
          <AmountInput
            id="account-opening"
            value={amountText}
            onValueChange={(text, paise) => {
              setAmountText(text)
              setAmount(paise)
            }}
            aria-invalid={!!amountError}
            className="h-11"
          />
          <FieldDescription>
            The balance before your first transaction here. Changing it later shifts the current balance.
          </FieldDescription>
          <FieldError>{amountError}</FieldError>
        </Field>

        <Field orientation="horizontal">
          <Switch id="account-owed" checked={owed} onCheckedChange={setOwed} />
          <FieldLabel htmlFor="account-owed" className="font-normal">
            This is an amount I owe (card dues, overdraft)
          </FieldLabel>
        </Field>

        {account && (
          <Field orientation="horizontal">
            <Switch id="account-archived" checked={archived} onCheckedChange={setArchived} />
            <FieldLabel htmlFor="account-archived" className="font-normal">
              Archived (hidden from pickers; history and balance are kept)
            </FieldLabel>
          </Field>
        )}
      </FieldGroup>

      <DrawerFooter>
        <Button type="submit" size="lg" className="h-11" disabled={save.isPending}>
          {save.isPending && <Spinner />}
          {account ? 'Save changes' : 'Add account'}
        </Button>
        <DrawerClose asChild>
          <Button type="button" variant="ghost" size="lg" className="h-11">
            Cancel
          </Button>
        </DrawerClose>
      </DrawerFooter>
    </form>
  )
}
