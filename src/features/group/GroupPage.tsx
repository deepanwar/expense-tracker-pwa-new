import { Link } from '@tanstack/react-router'
import { ArchiveIcon, ArrowRightIcon, PlusIcon, ReceiptIcon, SettingsIcon, UserPlusIcon } from 'lucide-react'
import { useMemo } from 'react'
import { useUser } from '@/auth/useSession'
import { ErrorAlert } from '@/components/ErrorAlert'
import { PageHeader } from '@/components/PageHeader'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Item, ItemActions, ItemContent, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { netsIn, useGroupSpending, useMemberBalances } from '@/features/balances/hooks'
import { suggestPayments } from '@/features/balances/simplify'
import { useGroupSettlements } from '@/features/settle/hooks'
import { TransactionList } from '@/features/transactions/TransactionList'
import { formatINR, sumPaise } from '@/lib/money'
import { cn } from '@/lib/utils'
import type { Group } from './api'
import { GroupLoader } from './GroupLoader'
import { firstName, initials } from './names'

/** One group: totals, everyone's balance, who pays whom, and its transactions and payments. */
export function GroupPage({ id }: { id: string }) {
  return <GroupLoader id={id}>{(group) => <GroupDetails key={group.id} group={group} />}</GroupLoader>
}

function GroupDetails({ group }: { group: Group }) {
  const settlements = useGroupSettlements(group.id)
  const filters = useMemo(() => ({ group: group.id }), [group.id])
  const alone = group.members.length < 2

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title={group.name}
        backTo="/groups"
        action={
          <Button asChild variant="ghost" size="icon">
            <Link to="/groups/$id/settings" params={{ id: group.id }} aria-label="Members and group settings">
              <SettingsIcon />
            </Link>
          </Button>
        }
      />

      {group.archived && (
        <Alert>
          <ArchiveIcon />
          <AlertTitle>This group is archived</AlertTitle>
          <AlertDescription>You can still settle up. To add expenses, make it active again in its settings.</AlertDescription>
        </Alert>
      )}

      <Summary group={group} />

      {!group.archived &&
        (alone ? (
          <Button asChild size="lg">
            <Link to="/groups/$id/settings" params={{ id: group.id }}>
              <UserPlusIcon data-icon="inline-start" />
              Add people
            </Link>
          </Button>
        ) : (
          <Button asChild size="lg">
            <Link to="/add" search={{ type: 'shared', group: group.id }}>
              <PlusIcon data-icon="inline-start" />
              Add expense
            </Link>
          </Button>
        ))}

      <section className="flex flex-col gap-4">
        <h2 className="px-1 font-medium">Transactions</h2>
        {settlements.isError && (
          <ErrorAlert title="Couldn’t load payments" error={settlements.error} onRetry={() => settlements.refetch()} />
        )}
        <TransactionList
          filters={filters}
          fromGroup={group.id}
          settlements={settlements.data}
          empty={
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ReceiptIcon />
                </EmptyMedia>
                <EmptyTitle>No transactions yet</EmptyTitle>
                <EmptyDescription>Expenses, loans and payments in this group show up here.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          }
        />
      </section>
    </section>
  )
}

function Summary({ group }: { group: Group }) {
  const me = useUser().id
  const balances = useMemberBalances()
  const spending = useGroupSpending(group.id)

  const nets = useMemo(() => netsIn(balances.data ?? [], group.id), [balances.data, group.id])
  const payments = useMemo(() => suggestPayments(nets), [nets])

  const error = balances.error ?? spending.error
  if (error) {
    return (
      <ErrorAlert
        title="Couldn’t load the balances"
        error={error}
        onRetry={() => void Promise.all([balances.refetch(), spending.refetch()])}
      />
    )
  }

  if (balances.isPending || !spending.data) return <Skeleton className="h-48 w-full rounded-xl" />

  const netOf = (id: string) => nets.find((n) => n.userId === id)?.net ?? 0
  const mine = netOf(me)
  const member = (id: string) => group.members.find((m) => m.id === id)
  const nameOf = (id: string) => (id === me ? 'You' : firstName(member(id)?.name ?? 'Former member'))
  // Members, plus anyone with a balance who is no longer one, so the list always adds up.
  const people = [...new Set([...group.members.map((m) => m.id), ...nets.filter((n) => n.net).map((n) => n.userId)])]

  return (
    <>
      <Card>
        <CardHeader>
          <CardDescription>Your balance</CardDescription>
          <CardTitle
            className={cn('text-2xl tabular-nums', mine > 0 && 'text-primary', mine < 0 && 'text-destructive')}
          >
            {mine === 0 ? 'All settled up' : mine > 0 ? `You get back ${formatINR(mine)}` : `You owe ${formatINR(-mine)}`}
          </CardTitle>
          <CardDescription className="tabular-nums">
            Total spent {formatINR(sumPaise([...spending.data.values()]))} · Your share{' '}
            {formatINR(spending.data.get(me) ?? 0)}
          </CardDescription>
        </CardHeader>
      </Card>

      {people.length > 1 && (
        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-sm font-medium text-muted-foreground">Balances</h2>
          <ItemGroup className="gap-0">
            {people.map((id) => {
              const net = netOf(id)
              const m = member(id)
              const content = (
                <>
                  <ItemMedia>
                    <Avatar>
                      {m?.avatarUrl && <AvatarImage src={m.avatarUrl} alt="" referrerPolicy="no-referrer" />}
                      <AvatarFallback>{initials(m?.name ?? '?')}</AvatarFallback>
                    </Avatar>
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle className="w-full">
                      <span className="truncate">{id === me ? 'You' : (m?.name ?? 'Former member')}</span>
                    </ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    <span
                      className={cn(
                        'text-sm tabular-nums',
                        net > 0 ? 'text-primary' : net < 0 ? 'text-destructive' : 'text-muted-foreground',
                      )}
                    >
                      {net === 0
                        ? 'Settled'
                        : net > 0
                          ? `${id === me ? 'get' : 'gets'} back ${formatINR(net)}`
                          : `${id === me ? 'owe' : 'owes'} ${formatINR(-net)}`}
                    </span>
                  </ItemActions>
                </>
              )
              // Tapping someone opens payments with them.
              return id === me || !m ? (
                <Item key={id}>{content}</Item>
              ) : (
                <Item key={id} asChild>
                  <Link to="/settle" search={{ group: group.id, person: id }}>
                    {content}
                  </Link>
                </Item>
              )
            })}
          </ItemGroup>
        </section>
      )}

      {payments.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-sm font-medium text-muted-foreground">Who pays whom</h2>
          <ItemGroup className="gap-2">
            {payments.map((p) => {
              const other = p.from === me ? p.to : p.to === me ? p.from : null
              return (
                <Item key={`${p.from}|${p.to}`} variant="outline">
                  <ItemContent className="min-w-0">
                    <ItemTitle className="w-full">
                      <span className="truncate">{nameOf(p.from)}</span>
                      <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" aria-label="pays" />
                      <span className="truncate">{nameOf(p.to)}</span>
                    </ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    <span className="font-medium tabular-nums">{formatINR(p.amount)}</span>
                    {other && member(other) && (
                      <Button asChild size="sm" variant={p.from === me ? 'default' : 'outline'}>
                        <Link to="/settle" search={{ group: group.id, person: other }}>
                          Settle up
                        </Link>
                      </Button>
                    )}
                  </ItemActions>
                </Item>
              )
            })}
          </ItemGroup>
          {people.length > 2 && (
            <p className="px-1 text-sm text-muted-foreground">
              The fewest payments that settle everyone. You may pay someone you didn’t share a bill with.
            </p>
          )}
        </section>
      )}
    </>
  )
}
