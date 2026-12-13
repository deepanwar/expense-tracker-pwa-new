import { ConstructionIcon } from 'lucide-react'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { PageHeader } from './PageHeader'

/** Placeholder for screens built in later phases (see docs/PLAN.md). */
export function ComingSoon({ title, phase }: { title: string; phase: number }) {
  return (
    <section>
      <PageHeader title={title} />
      <Empty className="border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ConstructionIcon />
          </EmptyMedia>
          <EmptyTitle>Not built yet</EmptyTitle>
          <EmptyDescription>Coming in phase {phase}.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </section>
  )
}
