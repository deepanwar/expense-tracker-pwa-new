import { useNavigate } from '@tanstack/react-router'
import { PlusIcon, UsersIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useUser } from '@/auth/useSession'
import { ErrorAlert } from '@/components/ErrorAlert'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { ItemGroup } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { myNetIn, useMemberBalances } from '@/features/balances/hooks'
import { friendlyError } from '@/lib/errors'
import { GroupNameDrawer } from './GroupNameDrawer'
import { GroupRow } from './GroupRow'
import { useCreateGroup, useGroups } from './hooks'

/** All my groups with my balance in each, and "New group". */
export function GroupsPage() {
  const me = useUser().id
  const navigate = useNavigate()
  const groups = useGroups()
  const balances = useMemberBalances()
  const create = useCreateGroup()
  const [creating, setCreating] = useState(false)

  const error = groups.error ?? balances.error
  const active = groups.data?.filter((g) => !g.archived) ?? []
  const archived = groups.data?.filter((g) => g.archived) ?? []
  const row = (g: (typeof active)[number]) => (
    <GroupRow key={g.id} group={g} net={myNetIn(balances.data ?? [], me, g.id)} />
  )

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Groups"
        backTo="/"
        action={
          <Button onClick={() => setCreating(true)}>
            <PlusIcon data-icon="inline-start" />
            New
          </Button>
        }
      />

      {error ? (
        <ErrorAlert
          title="Couldn’t load your groups"
          error={error}
          onRetry={() => void Promise.all([groups.refetch(), balances.refetch()])}
        />
      ) : groups.isPending || balances.isPending ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-16 w-full rounded-lg" />
          <Skeleton className="h-16 w-full rounded-lg" />
        </div>
      ) : (
        <>
          {active.length > 0 ? (
            <ItemGroup className="gap-2">{active.map(row)}</ItemGroup>
          ) : (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <UsersIcon />
                </EmptyMedia>
                <EmptyTitle>No groups yet</EmptyTitle>
                <EmptyDescription>Create one for your flat, a trip or an event, then add people.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={() => setCreating(true)}>
                  <PlusIcon data-icon="inline-start" />
                  New group
                </Button>
              </EmptyContent>
            </Empty>
          )}
          {archived.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="px-1 text-sm font-medium text-muted-foreground">Archived</h2>
              <ItemGroup className="gap-2">{archived.map(row)}</ItemGroup>
            </section>
          )}
        </>
      )}

      <GroupNameDrawer
        open={creating}
        onOpenChange={setCreating}
        pending={create.isPending}
        onSubmit={(name) =>
          create.mutate(name, {
            onSuccess: (id) => {
              toast.success('Group created')
              // Adding people is the next step.
              void navigate({ to: '/groups/$id/settings', params: { id } })
            },
            onError: (err) => toast.error(friendlyError(err)),
          })
        }
      />
    </section>
  )
}
