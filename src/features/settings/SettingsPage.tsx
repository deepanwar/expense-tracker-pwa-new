import { ChevronRightIcon, HomeIcon, IndianRupeeIcon, LandmarkIcon, LogOutIcon, RepeatIcon, TagIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { signOut } from '@/auth/useSession'
import { PageHeader } from '@/components/PageHeader'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { initials } from '@/features/group/names'
import { useMyProfile } from '@/features/profile/hooks'
import { AppearanceSetting } from './AppearanceSetting'

const links = [
  { to: '/settings/group', title: 'Flat', description: 'Your flatmate and shared bills', icon: HomeIcon },
  { to: '/settings/accounts', title: 'Accounts', description: 'Bank, cash, cards and wallets', icon: LandmarkIcon },
  { to: '/settings/categories', title: 'Categories', description: 'Defaults and your own', icon: TagIcon },
  { to: '/settings/recurring', title: 'Recurring', description: 'Rent, wifi and other repeats', icon: RepeatIcon },
  { to: '/settings/upi', title: 'UPI', description: 'Your UPI ID and payment app', icon: IndianRupeeIcon },
] as const

export function SettingsPage() {
  const profile = useMyProfile()
  const [signingOut, setSigningOut] = useState(false)

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title="Settings" />

      <Item variant="muted">
        <ItemMedia>
          <Avatar size="lg">
            {profile.data?.avatar_url && (
              <AvatarImage src={profile.data.avatar_url} alt="" referrerPolicy="no-referrer" />
            )}
            <AvatarFallback>{initials(profile.data?.full_name ?? '')}</AvatarFallback>
          </Avatar>
        </ItemMedia>
        <ItemContent className="min-w-0">
          {profile.isPending ? (
            <>
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-48" />
            </>
          ) : (
            <>
              <ItemTitle className="w-full">
                <span className="truncate">{profile.data?.full_name}</span>
              </ItemTitle>
              <ItemDescription className="truncate">{profile.data?.email}</ItemDescription>
            </>
          )}
        </ItemContent>
      </Item>

      <ItemGroup className="gap-2">
        {links.map(({ to, title, description, icon: Icon }) => (
          <Item key={to} variant="outline" asChild>
            <Link to={to}>
              <ItemMedia variant="icon">
                <Icon />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{title}</ItemTitle>
                <ItemDescription>{description}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <ChevronRightIcon />
              </ItemActions>
            </Link>
          </Item>
        ))}
      </ItemGroup>

      <AppearanceSetting />

      <Button
        variant="destructive"
        size="lg"
        disabled={signingOut}
        onClick={async () => {
          setSigningOut(true)
          await signOut()
        }}
      >
        {signingOut ? <Spinner data-icon="inline-start" /> : <LogOutIcon data-icon="inline-start" />}
        {signingOut ? 'Signing out…' : 'Sign out'}
      </Button>
    </section>
  )
}
