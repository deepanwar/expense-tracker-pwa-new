import { LogOutIcon } from 'lucide-react'
import { useState } from 'react'
import { signOut } from '@/auth/useSession'
import { PageHeader } from '@/components/PageHeader'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useMyProfile } from '@/features/profile/hooks'

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')
}

export function SettingsPage() {
  const profile = useMyProfile()
  const [signingOut, setSigningOut] = useState(false)

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title="Settings" />

      <Card>
        <CardContent className="flex items-center gap-3">
          <Avatar className="size-12">
            {profile.data?.avatar_url && (
              <AvatarImage src={profile.data.avatar_url} alt="" referrerPolicy="no-referrer" />
            )}
            <AvatarFallback>{initials(profile.data?.full_name ?? '')}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            {profile.isPending ? (
              <>
                <Skeleton className="mb-1 h-5 w-32" />
                <Skeleton className="h-4 w-48" />
              </>
            ) : (
              <>
                <p className="truncate font-medium">{profile.data?.full_name}</p>
                <p className="truncate text-sm text-muted-foreground">{profile.data?.email}</p>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <Button
        variant="destructive"
        size="lg"
        disabled={signingOut}
        onClick={async () => {
          setSigningOut(true)
          await signOut()
        }}
      >
        {signingOut ? <Spinner /> : <LogOutIcon />}
        {signingOut ? 'Signing out…' : 'Sign out'}
      </Button>
    </section>
  )
}
