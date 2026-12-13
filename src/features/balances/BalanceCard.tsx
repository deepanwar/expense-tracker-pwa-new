import { Link } from '@tanstack/react-router'
import { HandCoinsIcon, UsersIcon } from 'lucide-react'
import { ErrorAlert } from '@/components/ErrorAlert'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { firstName } from '@/features/group/names'
import { balanceHeadline } from '@/features/settle/settlement'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { useFlatmate, useMyNet } from './hooks'

/** Home card: "Rahul owes you ₹X" / "You owe Rahul ₹X", from member_balances (rule 5). */
export function BalanceCard() {
  const { group, mate } = useFlatmate()
  const net = useMyNet()

  if (group.isPending || net.isPending) return <Skeleton className="h-36 w-full rounded-xl" />
  if (group.isError || net.isError) {
    return (
      <ErrorAlert
        title="Couldn’t load your balance"
        error={group.error ?? net.error}
        onRetry={() => void Promise.all([group.refetch(), net.refetch()])}
      />
    )
  }

  if (!mate) {
    return (
      <Card>
        <CardHeader>
          <CardDescription>Flat balance</CardDescription>
          <CardTitle>Share bills with your flatmate</CardTitle>
        </CardHeader>
        <CardFooter>
          <Button asChild variant="outline" className="w-full">
            <Link to="/settings/group">
              <UsersIcon data-icon="inline-start" />
              Set up your flat
            </Link>
          </Button>
        </CardFooter>
      </Card>
    )
  }

  const value = net.data
  return (
    <Card>
      <CardHeader>
        <CardDescription>Flat balance</CardDescription>
        <CardTitle
          className={cn('text-2xl tabular-nums', value > 0 && 'text-primary', value < 0 && 'text-destructive')}
        >
          {balanceHeadline(value, firstName(mate.name), formatINR)}
        </CardTitle>
      </CardHeader>
      <CardFooter>
        <Button asChild variant={value < 0 ? 'default' : 'outline'} className="w-full">
          <Link to="/settle">
            <HandCoinsIcon data-icon="inline-start" />
            {value === 0 ? 'Payments' : 'Settle up'}
          </Link>
        </Button>
      </CardFooter>
    </Card>
  )
}
