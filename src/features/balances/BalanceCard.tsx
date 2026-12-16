import { Link } from '@tanstack/react-router'
import { UsersIcon } from 'lucide-react'
import { useUser } from '@/auth/useSession'
import { ErrorAlert } from '@/components/ErrorAlert'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { ItemGroup } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { GroupRow } from '@/features/group/GroupRow'
import { useGroups } from '@/features/group/hooks'
import { formatINR, sumPaise } from '@/lib/money'
import { cn } from '@/lib/utils'
import { myNetIn, useMemberBalances } from './hooks'

/** Home: my overall balance, then my balance in each group, from member_balances (rule 5). */
export function BalanceCard() {
  const me = useUser().id
  const groups = useGroups()
  const balances = useMemberBalances()

  if (groups.isError || balances.isError) {
    return (
      <ErrorAlert
        title="Couldn’t load your balance"
        error={groups.error ?? balances.error}
        onRetry={() => void Promise.all([groups.refetch(), balances.refetch()])}
      />
    )
  }
  if (groups.isPending || balances.isPending) return <Skeleton className="h-36 w-full rounded-xl" />

  if (groups.data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardDescription>Groups</CardDescription>
          <CardTitle>Share bills with your flat, or on a trip</CardTitle>
        </CardHeader>
        <CardFooter>
          <Button asChild variant="outline" className="w-full">
            <Link to="/groups">
              <UsersIcon data-icon="inline-start" />
              Create a group
            </Link>
          </Button>
        </CardFooter>
      </Card>
    )
  }

  const total = sumPaise(balances.data.filter((b) => b.userId === me).map((b) => b.net))
  // An archived group stays here until I'm settled in it, so the rows add up to the total.
  const rows = groups.data
    .map((group) => ({ group, net: myNetIn(balances.data, me, group.id) }))
    .filter(({ group, net }) => !group.archived || net !== 0)

  return (
    <>
      <Card>
        <CardHeader>
          <CardDescription>Overall balance</CardDescription>
          <CardTitle
            className={cn('text-2xl tabular-nums', total > 0 && 'text-primary', total < 0 && 'text-destructive')}
          >
            {total > 0
              ? `You get back ${formatINR(total)}`
              : total < 0
                ? `You owe ${formatINR(-total)}`
                : rows.some((r) => r.net !== 0)
                  ? 'Even overall'
                  : 'All settled up'}
          </CardTitle>
        </CardHeader>
      </Card>

      <section className="flex flex-col gap-2">
        <header className="flex items-center justify-between px-1">
          <h2 className="text-sm font-medium text-muted-foreground">Groups</h2>
          <Button asChild variant="ghost" size="sm">
            <Link to="/groups">All groups</Link>
          </Button>
        </header>
        <ItemGroup className="gap-2">
          {rows.map(({ group, net }) => (
            <GroupRow key={group.id} group={group} net={net} />
          ))}
        </ItemGroup>
      </section>
    </>
  )
}
