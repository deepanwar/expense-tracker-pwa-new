import { ChevronDownIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { CategoryKind } from './api'
import { CategoryIcon } from './CategoryIcon'
import { useCategoryMap, useCategoryOptions } from './hooks'

type Props = {
  id?: string
  kind: CategoryKind
  value: string | null
  onChange: (categoryId: string) => void
  invalid?: boolean
}

/** Category field: a trigger showing the choice, opening a bottom drawer grid of categories. */
export function CategoryPicker({ id, kind, value, onChange, invalid }: Props) {
  const [open, setOpen] = useState(false)
  const { options, isPending } = useCategoryOptions(kind)
  const byId = useCategoryMap()
  const selected = value ? byId.get(value) : undefined
  // Keep an archived or flatmate's category visible when editing an old transaction.
  const choices = selected && !options.some((c) => c.id === selected.id) ? [selected, ...options] : options

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <Button id={id} type="button" variant="outline" className="w-full justify-start" aria-invalid={invalid}>
          {selected ? (
            <>
              <CategoryIcon icon={selected.icon} color={selected.color} size="sm" />
              {selected.name}
            </>
          ) : (
            <span className="text-muted-foreground">Choose a category</span>
          )}
          <ChevronDownIcon data-icon="inline-end" className="ml-auto" />
        </Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Category</DrawerTitle>
          <DrawerDescription>Add your own in Settings → Categories.</DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {isPending ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <ToggleGroup
              type="single"
              value={value ?? ''}
              onValueChange={(v) => {
                if (!v) return
                onChange(v)
                setOpen(false)
              }}
              className="grid w-full grid-cols-4"
              spacing={1}
            >
              {choices.map((c) => (
                <ToggleGroupItem key={c.id} value={c.id} className="h-auto min-w-0 flex-col gap-1 py-2">
                  <CategoryIcon icon={c.icon} color={c.color} />
                  <span className="w-full truncate text-xs">{c.name}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  )
}
