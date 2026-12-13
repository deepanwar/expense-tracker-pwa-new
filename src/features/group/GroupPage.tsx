import { HomeIcon, UserPlusIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { useUser } from '@/auth/useSession'
import { ErrorAlert } from '@/components/ErrorAlert'
import { PageHeader } from '@/components/PageHeader'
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
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { friendlyError } from '@/lib/errors'
import type { Group } from './api'
import { useAddMember, useCreateGroup, useMyGroup } from './hooks'
import { initials } from './names'

export function GroupPage() {
  const group = useMyGroup()

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title="Flat" backTo="/settings" />
      {group.isPending && <Skeleton className="h-40 w-full rounded-xl" />}
      {group.isError && <ErrorAlert title="Couldn’t load your flat" error={group.error} onRetry={() => group.refetch()} />}
      {group.isSuccess && (group.data ? <Members group={group.data} /> : <CreateGroup />)}
    </section>
  )
}

function CreateGroup() {
  const create = useCreateGroup()
  const [name, setName] = useState('Flat')
  const [submitted, setSubmitted] = useState(false)
  const error = !name.trim() ? 'Enter a name.' : null

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (error) return
    create.mutate(name.trim(), {
      onSuccess: () => toast.success('Flat created'),
      onError: (err) => toast.error(friendlyError(err)),
    })
  }

  return (
    <Empty className="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <HomeIcon />
        </EmptyMedia>
        <EmptyTitle>Set up your flat</EmptyTitle>
        <EmptyDescription>Create a group for shared bills, then add your flatmate.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <form onSubmit={handleSubmit} noValidate className="w-full">
          <FieldGroup>
            <Field data-invalid={submitted && !!error}>
              <FieldLabel htmlFor="group-name">Name</FieldLabel>
              <Input
                id="group-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                aria-invalid={submitted && !!error}
              />
              {submitted && <FieldError>{error}</FieldError>}
            </Field>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending && <Spinner data-icon="inline-start" />}
              Create flat
            </Button>
          </FieldGroup>
        </form>
      </EmptyContent>
    </Empty>
  )
}

function Members({ group }: { group: Group }) {
  const me = useUser().id
  const [adding, setAdding] = useState(false)

  return (
    <>
      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-sm font-medium text-muted-foreground">{group.name} · members</h2>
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
      </section>

      {group.members.length < 2 && (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UserPlusIcon />
            </EmptyMedia>
            <EmptyTitle>Add your flatmate</EmptyTitle>
            <EmptyDescription>They need to sign in to the app once before you can add them.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={() => setAdding(true)}>
              <UserPlusIcon data-icon="inline-start" />
              Add flatmate
            </Button>
          </EmptyContent>
        </Empty>
      )}

      {group.members.length >= 2 && (
        <Button variant="outline" onClick={() => setAdding(true)}>
          <UserPlusIcon data-icon="inline-start" />
          Add member
        </Button>
      )}

      <AddMemberDrawer groupId={group.id} open={adding} onOpenChange={setAdding} />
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
          toast.success('Flatmate added')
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
            <DrawerTitle>Add flatmate</DrawerTitle>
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
