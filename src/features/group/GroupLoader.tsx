import { Link } from '@tanstack/react-router'
import { SearchXIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { ErrorAlert } from '@/components/ErrorAlert'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import type { Group } from './api'
import { useGroups } from './hooks'

/** Loads one of my groups by id, with loading, error and not-found states. */
export function GroupLoader({ id, children }: { id: string; children: (group: Group) => ReactNode }) {
  const groups = useGroups()
  const group = groups.data?.find((g) => g.id === id)
  if (group) return children(group)

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title="Group" backTo="/groups" />
      {groups.isPending && <Skeleton className="h-40 w-full rounded-xl" />}
      {groups.isError && (
        <ErrorAlert title="Couldn’t load this group" error={groups.error} onRetry={() => groups.refetch()} />
      )}
      {groups.isSuccess && (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>Group not found</EmptyTitle>
            <EmptyDescription>You may not be a member of it.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link to="/groups">Back to groups</Link>
            </Button>
          </EmptyContent>
        </Empty>
      )}
    </section>
  )
}
