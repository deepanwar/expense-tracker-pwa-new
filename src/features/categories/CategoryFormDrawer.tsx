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
import { Field, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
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
        <DrawerDescription>Your flatmate can see its name on shared expenses.</DrawerDescription>
      </DrawerHeader>

      <FieldGroup className="overflow-y-auto px-4">
        <div className="flex items-end gap-3">
          <CategoryIcon icon={icon} color={color} className="size-11 text-xl" />
          <Field data-invalid={submitted && !!nameError} className="flex-1">
            <FieldLabel htmlFor="category-name">Name</FieldLabel>
            <Input
              id="category-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={kind === 'income' ? 'Freelance' : 'Coffee'}
              maxLength={30}
              aria-invalid={submitted && !!nameError}
              className="h-11"
            />
          </Field>
        </div>
        {submitted && nameError && <FieldError>{nameError}</FieldError>}

        <FieldSet>
          <FieldLegend variant="label">Icon</FieldLegend>
          <ToggleGroup
            type="single"
            value={icon}
            onValueChange={(v) => v && setIcon(v)}
            className="grid w-full grid-cols-8 gap-1"
            spacing={1}
          >
            {emojis.map((e) => (
              <ToggleGroupItem key={e} value={e} aria-label={e} className="h-10 text-xl">
                {e}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend variant="label">Color</FieldLegend>
          <div role="radiogroup" aria-label="Color" className="flex flex-wrap gap-2">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                className="flex size-9 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                style={{ backgroundColor: c }}
              >
                {color === c && <CheckIcon className="size-4 text-white" />}
              </button>
            ))}
          </div>
        </FieldSet>

        {category && (
          <Field orientation="horizontal">
            <Switch id="category-archived" checked={archived} onCheckedChange={setArchived} />
            <FieldLabel htmlFor="category-archived" className="font-normal">
              Archived (hidden from pickers; past transactions keep it)
            </FieldLabel>
          </Field>
        )}
      </FieldGroup>

      <DrawerFooter>
        <Button type="submit" size="lg" className="h-11" disabled={save.isPending}>
          {save.isPending && <Spinner />}
          {category ? 'Save changes' : 'Add category'}
        </Button>
        <DrawerClose asChild>
          <Button type="button" variant="ghost" size="lg" className="h-11">
            Cancel
          </Button>
        </DrawerClose>
      </DrawerFooter>
    </form>
  )
}
