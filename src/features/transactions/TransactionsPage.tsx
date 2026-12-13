import { Link } from '@tanstack/react-router'
import { PlusIcon, ReceiptIcon, SearchXIcon } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useUser } from '@/auth/useSession'
import { ErrorAlert } from '@/components/ErrorAlert'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useAccounts } from '@/features/accounts/hooks'
import { CategoryIcon } from '@/features/categories/CategoryIcon'
import { useMemberNames } from '@/features/group/hooks'
import { useCategoryMap } from '@/features/categories/hooks'
import { formatDayHeader } from '@/lib/dates'
import { formatINR, sumPaise } from '@/lib/money'
import { cn } from '@/lib/utils'
import type { Transaction } from './api'
import { describeLoan, describeShared, myAccountId, myAmount } from './display'
import { FilterBar } from './FilterBar'
import { hasFilters, type TxnFilters } from './filters'
import { useTransactions } from './hooks'

type Props = {
  filters: TxnFilters
  onFiltersChange: (next: TxnFilters) => void
}

export function TransactionsPage({ filters, onFiltersChange }: Props) {
  const me = useUser().id
  const txns = useTransactions(filters)
  const filtered = hasFilters(filters)
  const categories = useCategoryMap()
  const accounts = useAccounts()
  const accountNames = useMemo(() => new Map((accounts.data ?? []).map((a) => [a.id, a.name])), [accounts.data])
  const memberNames = useMemberNames()
  const nameOf = (userId: string) => memberNames.get(userId) ?? 'Someone'

  const days = useMemo(() => groupByDay(txns.data?.pages.flat() ?? []), [txns.data])

  // Load the next page when the end of the list scrolls into view.
  const sentinel = useRef<HTMLDivElement>(null)
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = txns
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasNextPage) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting && !isFetchingNextPage) void fetchNextPage()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Activity"
        action={
          <Button asChild>
            <Link to="/add">
              <PlusIcon data-icon="inline-start" />
              Add
            </Link>
          </Button>
        }
      />

      <FilterBar filters={filters} onChange={onFiltersChange} />

      {txns.isPending && <ListSkeleton />}
      {txns.isError && (
        <ErrorAlert title="Couldn’t load transactions" error={txns.error} onRetry={() => txns.refetch()} />
      )}

      {txns.isSuccess && days.length === 0 && filtered && (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>No matching transactions</EmptyTitle>
            <EmptyDescription>Try a different search or fewer filters.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => onFiltersChange({})}>
              Clear filters
            </Button>
          </EmptyContent>
        </Empty>
      )}

      {txns.isSuccess && days.length === 0 && !filtered && (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ReceiptIcon />
            </EmptyMedia>
            <EmptyTitle>No transactions yet</EmptyTitle>
            <EmptyDescription>Add your first expense or income.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link to="/add">
                <PlusIcon data-icon="inline-start" />
                Add expense
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      )}

      {days.map(({ date, items }) => {
        const dayTotal = sumPaise(items.map((t) => myAmount(t, me)))
        return (
          <section key={date} className="flex flex-col gap-1">
            <header className="flex items-baseline justify-between px-1 text-sm text-muted-foreground">
              <h2 className="font-medium">{formatDayHeader(date)}</h2>
              {/* A day with only loans has nothing to total. */}
              {dayTotal !== 0 && <span className="tabular-nums">{formatSigned(dayTotal)}</span>}
            </header>
            <ItemGroup className="gap-0">
              {items.map((t) => {
                const category = t.category_id ? categories.get(t.category_id) : undefined
                const accountId = myAccountId(t, me)
                const amount = myAmount(t, me)
                // Shared bills say who paid; other people's accounts are never shown (rule 4).
                const subtitle =
                  t.type === 'group_expense'
                    ? describeShared(t, me, nameOf, formatINR)
                    : t.type === 'loan'
                      ? describeLoan(t, me, nameOf, formatINR)
                    : [category?.name, accountId && accountNames.get(accountId)].filter(Boolean).join(' · ')
                return (
                  <Item key={t.id} asChild>
                    <Link to="/transactions/$id" params={{ id: t.id }}>
                      <ItemMedia>
                        <CategoryIcon
                          icon={t.type === 'loan' ? '🤝' : (category?.icon ?? null)}
                          color={category?.color ?? null}
                        />
                      </ItemMedia>
                      <ItemContent className="min-w-0">
                        <ItemTitle className="w-full">
                          <span className="truncate">{t.description}</span>
                        </ItemTitle>
                        {subtitle && (
                          // Shared lines may wrap: "you owe ₹X" is the part that matters.
                          <ItemDescription className={t.type === 'group_expense' ? 'line-clamp-2' : 'truncate'}>
                            {subtitle}
                          </ItemDescription>
                        )}
                      </ItemContent>
                      <ItemActions>
                        {t.type === 'loan' ? (
                          // Not spending: shown unsigned and muted, left out of the day total.
                          <span className="tabular-nums text-muted-foreground">{formatINR(t.total_amount)}</span>
                        ) : (
                          <span className={cn('font-medium tabular-nums', amount > 0 && 'text-primary')}>
                            {formatSigned(amount)}
                          </span>
                        )}
                      </ItemActions>
                    </Link>
                  </Item>
                )
              })}
            </ItemGroup>
          </section>
        )
      })}

      <div ref={sentinel} className="flex justify-center">
        {isFetchingNextPage && <Spinner />}
      </div>
    </section>
  )
}

/** "+₹1,200" for money in, "-₹250" for money out. */
function formatSigned(paise: number) {
  return paise > 0 ? `+${formatINR(paise)}` : formatINR(paise)
}

function groupByDay(txns: Transaction[]) {
  const days: { date: string; items: Transaction[] }[] = []
  for (const t of txns) {
    const last = days[days.length - 1]
    if (last?.date === t.txn_date) last.items.push(t)
    else days.push({ date: t.txn_date, items: [t] })
  }
  return days
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-4 w-24" />
      {[0, 1, 2, 3, 4].map((i) => (
        <Skeleton key={i} className="h-14 w-full rounded-lg" />
      ))}
    </div>
  )
}
