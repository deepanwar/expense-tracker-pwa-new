import { CheckIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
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
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { friendlyError } from '@/lib/errors'
import type { Category, CategoryKind } from './api'
import { CategoryIcon } from './CategoryIcon'
import { useSaveCategory } from './hooks'
import { CATEGORY_COLORS, CATEGORY_EMOJIS } from './presets'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Kind for a new category. Ignored when editing. */
  kind: CategoryKind
  /** One of my categories to edit; omit to create one. */
  category?: Category
}

export function CategoryFormDrawer({ open, onOpenChange, kind, category }: Props) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerContent>
        <CategoryForm
          key={category?.id ?? `new-${kind}`}
          kind={category?.kind ?? kind}
          category={category}
          onDone={() => onOpenChange(false)}
        />
      </DrawerContent>
    </Drawer>
  )
}

function CategoryForm({ kind, category, onDone }: { kind: CategoryKind; category?: Category; onDone: () => void }) {
  const save = useSaveCategory()
  const [name, setName] = useState(category?.name ?? '')
  const [icon, setIcon] = useState(category?.icon ?? CATEGORY_EMOJIS[0]!)
  const [color, setColor] = useState(category?.color ?? CATEGORY_COLORS[4]!)
  const [archived, setArchived] = useState(category?.is_archived ?? false)
  const [submitted, setSubmitted] = useState(false)

  const trimmed = name.trim()
  const nameError = !trimmed ? 'Enter a name.' : trimmed.length > 30 ? 'Keep it under 30 characters.' : null
  const showNameError = submitted && !!nameError
  // Keep a custom emoji the user had before, so it stays selectable.
  const emojis = CATEGORY_EMOJIS.includes(icon) ? CATEGORY_EMOJIS : [icon, ...CATEGORY_EMOJIS]

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (nameError) return
    save.mutate(
      { id: category?.id, input: { name: trimmed, kind, icon, color, is_archived: archived } },
      {
        onSuccess: () => {
          toast.success(category ? 'Category updated' : 'Category added')
          onDone()
        },
        onError: (err) => toast.error(friendlyError(err)),
      },
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-col">
      <DrawerHeader>
        <DrawerTitle>
          {category ? 'Edit category' : `New ${kind === 'income' ? 'income' : 'expense'} category`}
        </DrawerTitle>
        <DrawerDescription>People in your groups can see its name on shared expenses.</DrawerDescription>
      </DrawerHeader>

      <FieldGroup className="overflow-y-auto px-4">
        <Field data-invalid={showNameError}>
          <FieldLabel htmlFor="category-name">Name</FieldLabel>
          <InputGroup>
            <InputGroupAddon>
              <CategoryIcon icon={icon} color={color} size="sm" />
            </InputGroupAddon>
            <InputGroupInput
              id="category-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={kind === 'income' ? 'Freelance' : 'Coffee'}
              maxLength={30}
              aria-invalid={showNameError}
            />
          </InputGroup>
          {showNameError && <FieldError>{nameError}</FieldError>}
        </Field>

        <FieldSet>
          <FieldLegend variant="label">Icon</FieldLegend>
          <ToggleGroup
            type="single"
            value={icon}
            onValueChange={(v) => v && setIcon(v)}
            className="grid w-full grid-cols-8"
            spacing={0.5}
          >
            {emojis.map((e) => (
              <ToggleGroupItem key={e} value={e} aria-label={e} className="min-w-0 text-xl">
                {e}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend variant="label">Color</FieldLegend>
          <ToggleGroup
            type="single"
            value={color}
            onValueChange={(v) => v && setColor(v)}
            className="grid w-full grid-cols-5 justify-items-center"
            spacing={2}
          >
            {CATEGORY_COLORS.map((c) => (
              <ToggleGroupItem
                key={c}
                value={c}
                aria-label={c}
                className="rounded-full text-white data-[state=on]:ring-3 data-[state=on]:ring-ring/50"
                // The swatch color is user data, so it is the one inline style here.
                style={{ backgroundColor: c }}
              >
                {color === c && <CheckIcon />}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </FieldSet>

        {category && (
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel htmlFor="category-archived">Archived</FieldLabel>
              <FieldDescription>Hidden from pickers. Past transactions keep it.</FieldDescription>
            </FieldContent>
            <Switch id="category-archived" checked={archived} onCheckedChange={setArchived} />
          </Field>
        )}
      </FieldGroup>

      <DrawerFooter>
        <Button type="submit" size="lg" disabled={save.isPending}>
          {save.isPending && <Spinner data-icon="inline-start" />}
          {category ? 'Save changes' : 'Add category'}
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
