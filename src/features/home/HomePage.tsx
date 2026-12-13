import { ErrorAlert } from '@/components/ErrorAlert'
import { Skeleton } from '@/components/ui/skeleton'
import { BalanceCard } from '@/features/balances/BalanceCard'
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
        <ErrorAlert title="Couldn’t load your profile" error={profile.error} onRetry={() => profile.refetch()} />
      )}

      <BalanceCard />
    </section>
  )
}
