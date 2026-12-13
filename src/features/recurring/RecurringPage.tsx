import { Link } from '@tanstack/react-router'
import { PlusIcon, RepeatIcon } from 'lucide-react'
import { toast } from 'sonner'
import { ErrorAlert } from '@/components/ErrorAlert'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { CategoryIcon } from '@/features/categories/CategoryIcon'
import { useCategoryMap } from '@/features/categories/hooks'
import { formatDayHeader, todayISO } from '@/lib/dates'
import { friendlyError } from '@/lib/errors'
import { formatINR } from '@/lib/money'
import type { Rule } from './api'
import { useRules, useRunDueRecurringNow, useSetRuleActive } from './hooks'
import { describeSchedule, nextOccurrence } from './schedule'
import { asTemplate } from './template'

export function RecurringPage() {
  const rules = useRules()

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Recurring"
        backTo="/settings"
        action={
          <Button asChild>
            <Link to="/settings/recurring/new">
              <PlusIcon data-icon="inline-start" />
              Add
            </Link>
          </Button>
        }
      />

      {rules.isPending && (
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      )}
      {rules.isError && <ErrorAlert title="Couldn’t load rules" error={rules.error} onRetry={() => rules.refetch()} />}

      {rules.data?.length === 0 && (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <RepeatIcon />
            </EmptyMedia>
            <EmptyTitle>No recurring transactions</EmptyTitle>
            <EmptyDescription>Rent, wifi, maid, salary: add them once and they appear on their own.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link to="/settings/recurring/new">
                <PlusIcon data-icon="inline-start" />
                Add a rule
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      )}

      <ItemGroup className="gap-2">
        {rules.data?.map((rule) => <RuleItem key={rule.id} rule={rule} />)}
      </ItemGroup>
    </section>
  )
}

function RuleItem({ rule }: { rule: Rule }) {
  const categories = useCategoryMap()
  const setActive = useSetRuleActive()
  const runNow = useRunDueRecurringNow()
  const t = asTemplate(rule.template)
  const category = t.category_id ? categories.get(t.category_id) : undefined
  const ended = !rule.is_active && !!rule.end_on && rule.next_run_on > rule.end_on
  const status = rule.is_active ? `Next ${formatDayHeader(rule.next_run_on)}` : ended ? 'Ended' : 'Paused'

  function toggle(active: boolean) {
    // Resuming skips the dates missed while paused.
    const next = active ? nextOccurrence(rule.start_on, rule.frequency, rule.interval_count, todayISO()) : rule.next_run_on
    setActive.mutate(
      { id: rule.id, active, nextRunOn: next },
      {
        onSuccess: async () => {
          toast.success(active ? 'Rule resumed' : 'Rule paused')
          if (active) await runNow().catch(() => 0)
        },
        onError: (err) => toast.error(friendlyError(err)),
      },
    )
  }

  return (
    <Item variant="outline" className="relative">
      <ItemMedia>
        <CategoryIcon icon={category?.icon ?? null} color={category?.color ?? null} />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="w-full">
          {/* Stretched link: the whole row opens the rule, except the switch. */}
          <Link
            to="/settings/recurring/$id"
            params={{ id: rule.id }}
            className="truncate after:absolute after:inset-0"
          >
            {rule.name}
          </Link>
        </ItemTitle>
        <ItemDescription className="line-clamp-2">
          {[formatINR(t.total_amount), describeSchedule(rule.frequency, rule.interval_count), status].join(' · ')}
        </ItemDescription>
      </ItemContent>
      <ItemActions className="relative z-10">
        <Switch
          checked={rule.is_active}
          disabled={setActive.isPending || ended}
          onCheckedChange={toggle}
          aria-label={rule.is_active ? `Pause ${rule.name}` : `Resume ${rule.name}`}
        />
      </ItemActions>
    </Item>
  )
}
