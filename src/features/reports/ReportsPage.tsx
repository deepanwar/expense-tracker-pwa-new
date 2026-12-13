import { Link } from '@tanstack/react-router'
import { ChartNoAxesColumnIcon, ChevronLeftIcon, ChevronRightIcon, TrendingDownIcon, TrendingUpIcon } from 'lucide-react'
import { ErrorAlert } from '@/components/ErrorAlert'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { CategoryIcon } from '@/features/categories/CategoryIcon'
import { useCategoryMap } from '@/features/categories/hooks'
import { ExportCard } from '@/features/export/ExportCard'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { useSpending } from './hooks'
import { addMonths, compare, formatMonth, formatShortMonth, monthEnd, summarize, type Scope } from './report'

type Props = {
  month: string
  scope: Scope
  thisMonth: string
  onChange: (next: { month?: string; scope?: Scope }) => void
}

const pct = new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 0 })

/** Monthly spend (my share) by category, as ranked bars. D22: plain HTML bars, no chart library. */
export function ReportsPage({ month, scope, thisMonth, onChange }: Props) {
  const spending = useSpending(month)
  const categories = useCategoryMap()
  const report = summarize(spending.data ?? [], month, scope)
  const { diff, pct: change } = compare(report.total, report.prevTotal)
  const max = report.byCategory[0]?.spent ?? 0
  const prevLabel = formatShortMonth(addMonths(month, -1))

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title="Reports" />

      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => onChange({ month: addMonths(month, -1) })}>
          <ChevronLeftIcon />
        </Button>
        <h2 className="text-lg font-semibold" aria-live="polite">
          {formatMonth(month)}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Next month"
          disabled={month >= thisMonth}
          onClick={() => onChange({ month: addMonths(month, 1) })}
        >
          <ChevronRightIcon />
        </Button>
      </div>

      <ToggleGroup
        type="single"
        variant="outline"
        value={scope}
        onValueChange={(next) => next && onChange({ scope: next as Scope })}
        aria-label="Which spending"
        className="grid w-full grid-cols-3"
        spacing={0}
      >
        <ToggleGroupItem value="all">All</ToggleGroupItem>
        <ToggleGroupItem value="personal">Personal</ToggleGroupItem>
        <ToggleGroupItem value="shared">Shared</ToggleGroupItem>
      </ToggleGroup>

      {spending.isError && (
        <ErrorAlert title="Couldn’t load the report" error={spending.error} onRetry={() => spending.refetch()} />
      )}

      {spending.isPending ? (
        <Skeleton className="h-28 w-full rounded-xl" />
      ) : (
        <Card>
          <CardHeader>
            <CardDescription>
              {scope === 'all' ? 'My spending' : scope === 'personal' ? 'Personal spending' : 'My share of shared bills'}
            </CardDescription>
            <CardTitle className="text-4xl font-semibold tabular-nums">{formatINR(report.total)}</CardTitle>
            <p className="flex items-center gap-1 text-sm text-muted-foreground tabular-nums">
              {diff === 0 ? (
                `Same as ${prevLabel}`
              ) : (
                <>
                  {diff > 0 ? <TrendingUpIcon className="size-4" /> : <TrendingDownIcon className="size-4" />}
                  {formatINR(Math.abs(diff))} {diff > 0 ? 'more' : 'less'} than {prevLabel}
                  {change !== null && ` (${diff > 0 ? '+' : '−'}${pct.format(Math.abs(change))})`}
                </>
              )}
            </p>
          </CardHeader>
        </Card>
      )}

      {spending.isSuccess && report.byCategory.length === 0 && (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ChartNoAxesColumnIcon />
            </EmptyMedia>
            <EmptyTitle>No spending in {formatMonth(month)}</EmptyTitle>
            <EmptyDescription>Expenses you add show up here by category.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {report.byCategory.length > 0 && (
        <section className="flex flex-col gap-1" aria-label="Spending by category">
          <h2 className="px-1 text-sm font-medium text-muted-foreground">By category</h2>
          <ul className={cn('flex flex-col', spending.isPlaceholderData && 'opacity-60')}>
            {report.byCategory.map((row) => {
              const category = row.categoryId ? categories.get(row.categoryId) : undefined
              const body = (
                <>
                  <CategoryIcon icon={category?.icon ?? null} color={category?.color ?? null} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-medium">{category?.name ?? 'Uncategorised'}</span>
                      <span className="shrink-0 font-medium tabular-nums">{formatINR(row.spent)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {/* Ranked bars, one hue, scaled to the largest category. */}
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${Math.max((row.spent / max) * 100, 1)}%` }}
                        />
                      </div>
                      <span className="w-10 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                        {pct.format(row.share)}
                      </span>
                    </div>
                  </div>
                </>
              )
              return (
                <li key={row.categoryId ?? 'none'}>
                  {row.categoryId ? (
                    // Opens Activity with the same month, category and scope.
                    <Link
                      to="/transactions"
                      search={{
                        from: month,
                        to: monthEnd(month),
                        category: row.categoryId,
                        ...(scope === 'personal' ? { type: 'expense' as const } : {}),
                        ...(scope === 'shared' ? { type: 'shared' as const } : {}),
                      }}
                      className="flex items-center gap-3 rounded-lg p-2 transition-colors active:bg-muted"
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 p-2">{body}</div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <ExportCard />
    </section>
  )
}
