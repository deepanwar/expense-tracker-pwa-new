import { SearchIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { useAccounts } from '@/features/accounts/hooks'
import { useCategoryMap } from '@/features/categories/hooks'
import { useGroups } from '@/features/group/hooks'
import { formatDayHeader } from '@/lib/dates'
import { activeFilterCount, type TxnFilters } from './filters'
import { FiltersDrawer } from './FiltersDrawer'

const TYPE_LABELS = { expense: 'Expenses', shared: 'Shared', income: 'Income', loan: 'Loans' } as const

type Props = {
  filters: TxnFilters
  onChange: (next: TxnFilters) => void
}

/** Search box, Filters button and removable chips for the active filters. */
export function FilterBar({ filters, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(filters.q ?? '')
  const accounts = useAccounts()
  const categories = useCategoryMap()
  const groups = useGroups()
  const count = activeFilterCount(filters)

  // The last search this box pushed to the URL, so typing isn't overwritten
  // when that (older) value comes back as filters.q.
  const pushed = useRef(filters.q)

  // Keep the box in step when the URL changes elsewhere (back button, "Clear all").
  useEffect(() => {
    if (filters.q !== pushed.current) {
      pushed.current = filters.q
      setText(filters.q ?? '')
    }
  }, [filters.q])

  // Search as you type, after a short pause.
  useEffect(() => {
    const q = text.trim() || undefined
    if (q === filters.q) return
    const timer = setTimeout(() => {
      pushed.current = q
      onChange({ ...filters, q })
    }, 300)
    return () => clearTimeout(timer)
  }, [text, filters, onChange])

  const without = (...keys: (keyof TxnFilters)[]) => {
    const next = { ...filters }
    for (const k of keys) delete next[k]
    onChange(next)
  }

  const chips: { key: string; label: string; clear: () => void }[] = []
  if (filters.from || filters.to) {
    const label =
      filters.from && filters.to
        ? `${formatDayHeader(filters.from)} – ${formatDayHeader(filters.to)}`
        : filters.from
          ? `From ${formatDayHeader(filters.from)}`
          : `Until ${formatDayHeader(filters.to!)}`
    chips.push({ key: 'date', label, clear: () => without('from', 'to') })
  }
  if (filters.type) chips.push({ key: 'type', label: TYPE_LABELS[filters.type], clear: () => without('type') })
  if (filters.account) {
    const name = accounts.data?.find((a) => a.id === filters.account)?.name ?? 'Account'
    chips.push({ key: 'account', label: name, clear: () => without('account') })
  }
  if (filters.category) {
    const c = categories.get(filters.category)
    chips.push({ key: 'category', label: c ? `${c.icon ?? ''} ${c.name}`.trim() : 'Category', clear: () => without('category') })
  }

  if (filters.group) {
    const name = groups.data?.find((g) => g.id === filters.group)?.name ?? 'Group'
    chips.push({ key: 'group', label: name, clear: () => without('group') })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <InputGroup>
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            enterKeyHint="search"
            placeholder="Search descriptions"
            aria-label="Search descriptions"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          {text && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => setText('')}>
                <XIcon />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
        <Button variant="outline" onClick={() => setOpen(true)} aria-label="Filters">
          <SlidersHorizontalIcon data-icon="inline-start" />
          Filters
          {count > 0 && <Badge>{count}</Badge>}
        </Button>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {chips.map((chip) => (
            <Button key={chip.key} variant="secondary" size="sm" className="rounded-full" onClick={chip.clear}>
              {chip.label}
              <XIcon data-icon="inline-end" />
              <span className="sr-only">Remove filter</span>
            </Button>
          ))}
          {chips.length > 1 && (
            <Button variant="ghost" size="sm" onClick={() => onChange(filters.q ? { q: filters.q } : {})}>
              Clear all
            </Button>
          )}
        </div>
      )}

      <FiltersDrawer open={open} onOpenChange={setOpen} filters={filters} onApply={onChange} />
    </div>
  )
}
