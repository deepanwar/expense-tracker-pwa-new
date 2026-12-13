import { WalletIcon } from 'lucide-react'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useMyProfile } from '@/features/profile/hooks'

export function HomePage() {
  const profile = useMyProfile()
  const firstName = profile.data?.full_name.split(' ')[0]

  return (
    <section className="flex flex-col gap-6">
      {profile.isPending ? (
        <Skeleton className="h-8 w-40" />
      ) : (
        <h1 className="text-2xl font-semibold">{firstName ? `Hi, ${firstName}` : 'Hi'}</h1>
      )}
      {profile.isError && (
        <p className="text-sm text-destructive">Could not load your profile: {profile.error.message}</p>
      )}

      <Empty className="border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <WalletIcon />
          </EmptyMedia>
          <EmptyTitle>Nothing here yet</EmptyTitle>
          <EmptyDescription>Balances and recent activity will appear here.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </section>
  )
}
