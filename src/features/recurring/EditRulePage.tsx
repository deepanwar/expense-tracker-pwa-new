import { Link } from '@tanstack/react-router'
import { SearchXIcon } from 'lucide-react'
import { ErrorAlert } from '@/components/ErrorAlert'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useRule } from './hooks'
import { RuleEditorPage } from './RuleEditorPage'

export function EditRulePage({ id }: { id: string }) {
  const rule = useRule(id)

  if (rule.data) return <RuleEditorPage key={rule.data.id} rule={rule.data} />
  return (
    <section className="flex flex-col gap-6">
      <PageHeader title="Edit recurring" backTo="/settings/recurring" />
      {rule.isPending && <Skeleton className="h-60 w-full rounded-lg" />}
      {rule.isError && <ErrorAlert title="Couldn’t load this rule" error={rule.error} onRetry={() => rule.refetch()} />}
      {rule.isSuccess && !rule.data && (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>Rule not found</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link to="/settings/recurring">Back to rules</Link>
            </Button>
          </EmptyContent>
        </Empty>
      )}
    </section>
  )
}
