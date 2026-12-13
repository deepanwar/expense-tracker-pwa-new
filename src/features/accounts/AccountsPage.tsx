import { ChevronDownIcon, LandmarkIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { ErrorAlert } from '@/components/ErrorAlert'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { formatINR, sumPaise } from '@/lib/money'
import { cn } from '@/lib/utils'
import { AccountFormDrawer } from './AccountFormDrawer'
import { accountTypeMeta } from './accountTypes'
import type { Account } from './api'
import { useAccounts } from './hooks'

export function AccountsPage() {
  const accounts = useAccounts()
  const [drawer, setDrawer] = useState<{ open: boolean; account?: Account }>({ open: false })
  const [showArchived, setShowArchived] = useState(false)

  const active = accounts.data?.filter((a) => !a.is_archived) ?? []
  const archived = accounts.data?.filter((a) => a.is_archived) ?? []
  const openNew = () => setDrawer({ open: true })
  const openEdit = (account: Account) => setDrawer({ open: true, account })

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Accounts"
        backTo="/settings"
        action={
          <Button onClick={openNew}>
            <PlusIcon data-icon="inline-start" />
            Add
          </Button>
        }
      />

      {accounts.isPending && <AccountsSkeleton />}
      {accounts.isError && (
        <ErrorAlert title="Couldn’t load accounts" error={accounts.error} onRetry={() => accounts.refetch()} />
      )}

      {accounts.isSuccess && accounts.data.length === 0 && (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <LandmarkIcon />
            </EmptyMedia>
            <EmptyTitle>No accounts yet</EmptyTitle>
            <EmptyDescription>Add your bank, cash, cards and wallets to track where money goes.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={openNew}>
              <PlusIcon data-icon="inline-start" />
              Add account
            </Button>
          </EmptyContent>
        </Empty>
      )}

      {active.length > 0 && (
        <>
          <Card>
            <CardHeader>
              <CardDescription>Net balance</CardDescription>
              <CardTitle className="text-3xl tabular-nums">{formatINR(sumPaise(active.map((a) => a.balance)))}</CardTitle>
            </CardHeader>
            <CardFooter>
              <CardDescription>
                Across {active.length} active {active.length === 1 ? 'account' : 'accounts'}. Card dues count as
                negative.
              </CardDescription>
            </CardFooter>
          </Card>

          <AccountList accounts={active} onSelect={openEdit} />
        </>
      )}

      {archived.length > 0 && (
        <Collapsible open={showArchived} onOpenChange={setShowArchived} className="flex flex-col gap-2">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="self-start">
              <ChevronDownIcon data-icon="inline-start" className={cn('transition-transform', showArchived && 'rotate-180')} />
              Archived ({archived.length})
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <AccountList accounts={archived} onSelect={openEdit} />
          </CollapsibleContent>
        </Collapsible>
      )}

      <AccountFormDrawer
        open={drawer.open}
        account={drawer.account}
        onOpenChange={(open) => setDrawer((d) => ({ ...d, open }))}
      />
    </section>
  )
}

function AccountList({ accounts, onSelect }: { accounts: Account[]; onSelect: (a: Account) => void }) {
  return (
    <ItemGroup className="gap-2">
      {accounts.map((account) => {
        const meta = accountTypeMeta(account.type)
        const Icon = meta.icon
        return (
          <Item key={account.id} variant="outline" asChild>
            <button type="button" onClick={() => onSelect(account)} className="text-left">
              <ItemMedia variant="icon">
                <Icon />
              </ItemMedia>
              <ItemContent className="min-w-0">
                <ItemTitle className="w-full">
                  <span className="truncate">{account.name}</span>
                  {account.is_archived && <Badge variant="secondary">Archived</Badge>}
                </ItemTitle>
                <ItemDescription>{meta.label}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <span className={cn('font-medium tabular-nums', account.balance < 0 && 'text-destructive')}>
                  {formatINR(account.balance)}
                </span>
              </ItemActions>
            </button>
          </Item>
        )
      })}
    </ItemGroup>
  )
}

function AccountsSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-28 w-full rounded-xl" />
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-16 w-full rounded-lg" />
      ))}
    </div>
  )
}
