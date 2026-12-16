import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Field, FieldError, FieldGroup, FieldLabel, FieldTitle } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { accountTypeMeta } from '@/features/accounts/accountTypes'
import { useAccounts } from '@/features/accounts/hooks'
import { useCategories } from '@/features/categories/hooks'
import { useGroups } from '@/features/group/hooks'
import { todayISO } from '@/lib/dates'
import { addMonths, monthEnd, monthOf } from '@/features/reports/report'
import type { FilterType, TxnFilters } from './filters'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  filters: TxnFilters
  onApply: (next: TxnFilters) => void
}

const ANY = 'any'

export function FiltersDrawer({ open, onOpenChange, filters, onApply }: Props) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerContent>
        {/* Mounted only while open, so it starts from the current filters each time. */}
        {open && (
          <FiltersForm
            filters={filters}
            onApply={(next) => {
              onApply(next)
              onOpenChange(false)
            }}
          />
        )}
      </DrawerContent>
    </Drawer>
  )
}

function FiltersForm({ filters, onApply }: { filters: TxnFilters; onApply: (next: TxnFilters) => void }) {
  const accounts = useAccounts()
  const categories = useCategories()
  const myGroups = useGroups()
  const [from, setFrom] = useState(filters.from ?? '')
  const [to, setTo] = useState(filters.to ?? '')
  const [type, setType] = useState<string>(filters.type ?? ANY)
  const [account, setAccount] = useState(filters.account ?? ANY)
  const [category, setCategory] = useState(filters.category ?? ANY)
  const [group, setGroup] = useState(filters.group ?? ANY)

  const thisMonth = monthOf(todayISO())
  const rangeError = from && to && to < from ? 'The end date is before the start date.' : null

  function setMonth(month: string) {
    setFrom(month)
    setTo(monthEnd(month))
  }

  function apply() {
    if (rangeError) return
    const next: TxnFilters = {
      q: filters.q,
      from: from || undefined,
      to: to || undefined,
      type: type === ANY ? undefined : (type as FilterType),
      account: account === ANY ? undefined : account,
      category: category === ANY ? undefined : category,
      group: group === ANY ? undefined : group,
    }
    onApply(Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined)) as TxnFilters)
  }

  const visible = (categories.data ?? []).filter((c) => !c.is_archived || c.id === category)
  const groups = [
    { label: 'Expense', items: visible.filter((c) => c.kind === 'expense') },
    { label: 'Income', items: visible.filter((c) => c.kind === 'income') },
  ]

  return (
    <div className="flex min-h-0 flex-col">
      <DrawerHeader>
        <DrawerTitle>Filters</DrawerTitle>
        <DrawerDescription>Show only the transactions you need.</DrawerDescription>
      </DrawerHeader>

      <FieldGroup className="overflow-y-auto px-4">
        <Field data-invalid={!!rangeError}>
          <FieldTitle>Dates</FieldTitle>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setMonth(thisMonth)}>
              This month
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setMonth(addMonths(thisMonth, -1))}>
              Last month
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Input type="date" aria-label="From" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input
              type="date"
              aria-label="To"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
              aria-invalid={!!rangeError}
            />
          </div>
          <FieldError>{rangeError}</FieldError>
        </Field>

        <Field>
          <FieldTitle>Type</FieldTitle>
          <ToggleGroup
            type="single"
            variant="outline"
            value={type}
            onValueChange={(next) => next && setType(next)}
            aria-label="Type"
            className="grid w-full grid-cols-3"
          >
            <ToggleGroupItem value={ANY}>Any</ToggleGroupItem>
            <ToggleGroupItem value="expense">Expenses</ToggleGroupItem>
            <ToggleGroupItem value="shared">Shared</ToggleGroupItem>
            <ToggleGroupItem value="income">Income</ToggleGroupItem>
            <ToggleGroupItem value="loan">Loans</ToggleGroupItem>
          </ToggleGroup>
        </Field>

        {(myGroups.data?.length ?? 0) > 0 && (
          <Field>
            <FieldLabel htmlFor="filter-group">Group</FieldLabel>
            <Select value={group} onValueChange={setGroup}>
              <SelectTrigger id="filter-group" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ANY}>Any group</SelectItem>
                  {myGroups.data?.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}

        <Field>
          <FieldLabel htmlFor="filter-account">Account</FieldLabel>
          <Select value={account} onValueChange={setAccount}>
            <SelectTrigger id="filter-account" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ANY}>Any account</SelectItem>
                {(accounts.data ?? []).map((a) => {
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
        </Field>

        <Field>
          <FieldLabel htmlFor="filter-category">Category</FieldLabel>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger id="filter-category" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ANY}>Any category</SelectItem>
              </SelectGroup>
              {groups.map((g) => (
                <SelectGroup key={g.label}>
                  <SelectLabel>{g.label}</SelectLabel>
                  {g.items.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.icon} {c.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </FieldGroup>

      <DrawerFooter>
        <Button size="lg" onClick={apply} disabled={!!rangeError}>
          Show results
        </Button>
        <Button
          variant="outline"
          size="lg"
          onClick={() => onApply(filters.q ? { q: filters.q } : {})}
        >
          Clear filters
        </Button>
      </DrawerFooter>
    </div>
  )
}
