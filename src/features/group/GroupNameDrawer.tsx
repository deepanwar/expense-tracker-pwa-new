import { useState, type FormEvent } from 'react'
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
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The current name when renaming; empty for a new group. */
  initial?: string
  pending: boolean
  onSubmit: (name: string) => void
}

/** Name a new group, or rename one. */
export function GroupNameDrawer({ open, onOpenChange, ...rest }: Props) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      {/* Mounted only while open, so it starts from the current name each time. */}
      <DrawerContent>{open && <NameForm {...rest} />}</DrawerContent>
    </Drawer>
  )
}

function NameForm({ initial = '', pending, onSubmit }: Omit<Props, 'open' | 'onOpenChange'>) {
  const [name, setName] = useState(initial)
  const [submitted, setSubmitted] = useState(false)
  const error = submitted && !name.trim() ? 'Enter a name.' : null

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (name.trim()) onSubmit(name.trim())
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-col">
      <DrawerHeader>
        <DrawerTitle>{initial ? 'Rename group' : 'New group'}</DrawerTitle>
        <DrawerDescription>
          {initial ? 'Everyone in the group sees the new name.' : 'For a flat, a trip or an event. You add people next.'}
        </DrawerDescription>
      </DrawerHeader>
      <FieldGroup className="px-4">
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="group-name">Name</FieldLabel>
          <Input
            id="group-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Goa trip"
            maxLength={40}
            autoComplete="off"
            aria-invalid={!!error}
          />
          <FieldError>{error}</FieldError>
        </Field>
      </FieldGroup>
      <DrawerFooter>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Spinner data-icon="inline-start" />}
          {initial ? 'Save' : 'Create group'}
        </Button>
        <DrawerClose asChild>
          <Button type="button" variant="ghost" size="lg">
            Cancel
          </Button>
        </DrawerClose>
      </DrawerFooter>
    </form>
  )
}
