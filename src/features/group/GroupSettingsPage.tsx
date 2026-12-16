import { ArchiveIcon, ArchiveRestoreIcon, PencilIcon, UserPlusIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { useUser } from '@/auth/useSession'
import { PageHeader } from '@/components/PageHeader'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Spinner } from '@/components/ui/spinner'
import { netsIn, useMemberBalances } from '@/features/balances/hooks'
import { friendlyError } from '@/lib/errors'
import type { Group } from './api'
import { GroupLoader } from './GroupLoader'
import { GroupNameDrawer } from './GroupNameDrawer'
import { useAddMember, useArchiveGroup, useRenameGroup } from './hooks'
import { initials } from './names'

/** Members, rename and archive. */
export function GroupSettingsPage({ id }: { id: string }) {
  return <GroupLoader id={id}>{(group) => <GroupSettings key={group.id} group={group} />}</GroupLoader>
}

function GroupSettings({ group }: { group: Group }) {
  const me = useUser().id
  const rename = useRenameGroup()
  const [adding, setAdding] = useState(false)
  const [renaming, setRenaming] = useState(false)

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title={group.name}
        backTo="/groups/$id"
        backParams={{ id: group.id }}
        action={
          <Button variant="ghost" size="icon" aria-label="Rename group" onClick={() => setRenaming(true)}>
            <PencilIcon />
          </Button>
        }
      />

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-sm font-medium text-muted-foreground">Members</h2>
        <ItemGroup className="gap-2">
          {group.members.map((m) => (
            <Item key={m.id} variant="outline">
              <ItemMedia>
                <Avatar size="lg">
                  {m.avatarUrl && <AvatarImage src={m.avatarUrl} alt="" referrerPolicy="no-referrer" />}
                  <AvatarFallback>{initials(m.name)}</AvatarFallback>
                </Avatar>
              </ItemMedia>
              <ItemContent className="min-w-0">
                <ItemTitle className="w-full">
                  <span className="truncate">{m.name}</span>
                  {m.id === me && <Badge variant="secondary">You</Badge>}
                </ItemTitle>
                <ItemDescription className="truncate">{m.email}</ItemDescription>
              </ItemContent>
            </Item>
          ))}
        </ItemGroup>
        {!group.archived && (
          <Button variant={group.members.length < 2 ? 'default' : 'outline'} size="lg" onClick={() => setAdding(true)}>
            <UserPlusIcon data-icon="inline-start" />
            Add member
          </Button>
        )}
      </section>

      <ArchiveButton group={group} />

      <AddMemberDrawer groupId={group.id} open={adding} onOpenChange={setAdding} />
      <GroupNameDrawer
        open={renaming}
        onOpenChange={setRenaming}
        initial={group.name}
        pending={rename.isPending}
        onSubmit={(name) =>
          rename.mutate(
            { id: group.id, name },
            { onSuccess: () => setRenaming(false), onError: (err) => toast.error(friendlyError(err)) },
          )
        }
      />
    </section>
  )
}

function ArchiveButton({ group }: { group: Group }) {
  const archive = useArchiveGroup()
  const balances = useMemberBalances()
  const [confirming, setConfirming] = useState(false)
  const unsettled = netsIn(balances.data ?? [], group.id).some((b) => b.net !== 0)

  function run(archived: boolean) {
    archive.mutate(
      { id: group.id, archived },
      {
        onSuccess: () => {
          toast.success(archived ? 'Group archived' : 'Group is active again')
          setConfirming(false)
        },
        onError: (err) => toast.error(friendlyError(err)),
      },
    )
  }

  if (group.archived) {
    return (
      <Button variant="outline" size="lg" disabled={archive.isPending} onClick={() => run(false)}>
        {archive.isPending ? <Spinner data-icon="inline-start" /> : <ArchiveRestoreIcon data-icon="inline-start" />}
        Make active again
      </Button>
    )
  }
  return (
    <>
      <Button variant="outline" size="lg" onClick={() => setConfirming(true)}>
        <ArchiveIcon data-icon="inline-start" />
        Archive group
      </Button>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive {group.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {unsettled && 'Some people here still owe money. You can settle up after archiving. '}
              It’s archived for everyone: no new expenses, and its recurring rules are paused. The history stays, and
              anyone in the group can make it active again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={archive.isPending}
              onClick={(e) => {
                e.preventDefault()
                run(true)
              }}
            >
              {archive.isPending && <Spinner data-icon="inline-start" />}
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function AddMemberDrawer({
  groupId,
  open,
  onOpenChange,
}: {
  groupId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const add = useAddMember()
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const trimmed = email.trim()
  const error = !/^\S+@\S+\.\S+$/.test(trimmed) ? 'Enter their Gmail address.' : null

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (error) return
    add.mutate(
      { groupId, email: trimmed },
      {
        onSuccess: () => {
          toast.success('Member added')
          setEmail('')
          setSubmitted(false)
          onOpenChange(false)
        },
        onError: (err) => toast.error(friendlyError(err)),
      },
    )
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerContent>
        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-col">
          <DrawerHeader>
            <DrawerTitle>Add member</DrawerTitle>
            <DrawerDescription>Use the Google account they signed in with.</DrawerDescription>
          </DrawerHeader>
          <FieldGroup className="px-4">
            <Field data-invalid={submitted && !!error}>
              <FieldLabel htmlFor="member-email">Email</FieldLabel>
              <Input
                id="member-email"
                type="email"
                inputMode="email"
                autoComplete="off"
                autoCapitalize="none"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@gmail.com"
                aria-invalid={submitted && !!error}
              />
              {submitted && error ? (
                <FieldError>{error}</FieldError>
              ) : (
                <FieldDescription>If it fails, ask them to open the app and sign in first.</FieldDescription>
              )}
            </Field>
          </FieldGroup>
          <DrawerFooter>
            <Button type="submit" size="lg" disabled={add.isPending}>
              {add.isPending && <Spinner data-icon="inline-start" />}
              Add
            </Button>
            <DrawerClose asChild>
              <Button type="button" variant="ghost" size="lg">
                Cancel
              </Button>
            </DrawerClose>
          </DrawerFooter>
        </form>
      </DrawerContent>
    </Drawer>
  )
}
