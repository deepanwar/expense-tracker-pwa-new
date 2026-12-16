import { Link } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useUser } from '@/auth/useSession'
import { ErrorAlert } from '@/components/ErrorAlert'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useAccounts } from '@/features/accounts/hooks'
import { CategoryIcon } from '@/features/categories/CategoryIcon'
import { useCategoryMap } from '@/features/categories/hooks'
import { useGroups, useMemberNames } from '@/features/group/hooks'
import type { Settlement } from '@/features/settle/api'
import { SettlementRow } from '@/features/settle/SettlementRow'
import { formatDayHeader } from '@/lib/dates'
import { formatINR, sumPaise } from '@/lib/money'
import { cn } from '@/lib/utils'
import { groupByDay } from './days'
import { describeLoan, describeShared, myAccountId, myAmount } from './display'
import type { TxnFilters } from './filters'
import { useTransactions } from './hooks'

type Props = {
  filters: TxnFilters
  /** Shown when nothing matches. */
  empty: ReactNode
  /** Payments to mix in (group page). */
  settlements?: readonly Settlement[]
  /** Set on a group's page: rows open with a way back to it, and don't repeat its name. */
  fromGroup?: string
}

const NO_SETTLEMENTS: readonly Settlement[] = []

/** Transactions by day, newest first, loading more as you scroll. */
export function TransactionList({ filters, empty, settlements = NO_SETTLEMENTS, fromGroup }: Props) {
  const me = useUser().id
  const txns = useTransactions(filters)
  const categories = useCategoryMap()
  const accounts = useAccounts()
  const accountNames = useMemo(() => new Map((accounts.data ?? []).map((a) => [a.id, a.name])), [accounts.data])
  const groups = useGroups()
  const groupNames = useMemo(() => new Map((groups.data ?? []).map((g) => [g.id, g.name])), [groups.data])
  // With a single group its name would only be noise.
  const showGroups = !fromGroup && groupNames.size > 1
  const memberNames = useMemberNames()
  const nameOf = (userId: string) => memberNames.get(userId) ?? 'Someone'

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

  const days = useMemo(
    () => groupByDay(txns.data?.pages.flat() ?? [], settlements, txns.isSuccess && !hasNextPage),
    [txns.data, txns.isSuccess, settlements, hasNextPage],
  )

  return (
    <>
      {txns.isPending && <ListSkeleton />}
      {txns.isError && (
        <ErrorAlert title="Couldn’t load transactions" error={txns.error} onRetry={() => txns.refetch()} />
      )}
      {txns.isSuccess && days.length === 0 && empty}

      {days.map(({ date, txns: items, settlements: paid }) => {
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
                const groupName = showGroups && t.group_id ? groupNames.get(t.group_id) : undefined
                const detail =
                  t.type === 'group_expense'
                    ? describeShared(t, me, nameOf, formatINR)
                    : t.type === 'loan'
                      ? describeLoan(t, me, nameOf, formatINR)
                      : [category?.name, accountId && accountNames.get(accountId)].filter(Boolean).join(' · ')
                const subtitle = [groupName, detail].filter(Boolean).join(' · ')
                return (
                  <Item key={t.id} asChild>
                    <Link
                      to="/transactions/$id"
                      params={{ id: t.id }}
                      search={fromGroup ? { group: fromGroup } : {}}
                    >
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
                          <ItemDescription className={t.group_id ? 'line-clamp-2' : 'truncate'}>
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
              {paid.map((s) => (
                <SettlementRow key={s.id} settlement={s} />
              ))}
            </ItemGroup>
          </section>
        )
      })}

      <div ref={sentinel} className="flex justify-center">
        {isFetchingNextPage && <Spinner />}
      </div>
    </>
  )
}

/** "+₹1,200" for money in, "-₹250" for money out. */
function formatSigned(paise: number) {
  return paise > 0 ? `+${formatINR(paise)}` : formatINR(paise)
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
