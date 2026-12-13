import { PlusIcon, TagIcon } from 'lucide-react'
import { useState } from 'react'
import { useUser } from '@/auth/useSession'
import { ErrorAlert } from '@/components/ErrorAlert'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { Category, CategoryKind } from './api'
import { CategoryFormDrawer } from './CategoryFormDrawer'
import { CategoryIcon } from './CategoryIcon'
import { useCategories } from './hooks'

export function CategoriesPage() {
  const user = useUser()
  const categories = useCategories()
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [drawer, setDrawer] = useState<{ open: boolean; category?: Category }>({ open: false })

  // Flatmate's categories are visible through RLS but not managed here.
  const mine = (k: CategoryKind) =>
    (categories.data ?? [])
      .filter((c) => c.kind === k && c.user_id === user.id)
      .sort((a, b) => Number(a.is_archived) - Number(b.is_archived))
  const system = (k: CategoryKind) => (categories.data ?? []).filter((c) => c.kind === k && c.user_id === null)

  return (
    <section className="flex flex-col gap-4">
      <PageHeader
        title="Categories"
        backTo="/settings"
        action={
          <Button onClick={() => setDrawer({ open: true })}>
            <PlusIcon data-icon="inline-start" />
            Add
          </Button>
        }
      />

      <Tabs value={kind} onValueChange={(v) => setKind(v as CategoryKind)}>
        <TabsList className="w-full">
          <TabsTrigger value="expense">Expense</TabsTrigger>
          <TabsTrigger value="income">Income</TabsTrigger>
        </TabsList>

        {(['expense', 'income'] as const).map((k) => (
          <TabsContent key={k} value={k} className="mt-4 flex flex-col gap-6">
            {categories.isPending && <ListSkeleton />}
            {categories.isError && (
              <ErrorAlert
                title="Couldn’t load categories"
                error={categories.error}
                onRetry={() => categories.refetch()}
              />
            )}
            {categories.isSuccess && (
              <>
                <section className="flex flex-col gap-2">
                  <h2 className="text-sm font-medium text-muted-foreground">Yours</h2>
                  {mine(k).length === 0 ? (
                    <Empty className="border border-dashed p-6">
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <TagIcon />
                        </EmptyMedia>
                        <EmptyTitle>No custom categories</EmptyTitle>
                        <EmptyDescription>Tap Add to create one, e.g. “Coffee” or “Freelance”.</EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  ) : (
                    <CategoryList categories={mine(k)} onSelect={(c) => setDrawer({ open: true, category: c })} />
                  )}
                </section>

                <section className="flex flex-col gap-2">
                  <h2 className="text-sm font-medium text-muted-foreground">Defaults</h2>
                  <CategoryList categories={system(k)} />
                </section>
              </>
            )}
          </TabsContent>
        ))}
      </Tabs>

      <CategoryFormDrawer
        open={drawer.open}
        kind={kind}
        category={drawer.category}
        onOpenChange={(open) => setDrawer((d) => ({ ...d, open }))}
      />
    </section>
  )
}

/** With onSelect, rows are tappable (my categories); without, read-only (defaults). */
function CategoryList({ categories, onSelect }: { categories: Category[]; onSelect?: (c: Category) => void }) {
  return (
    <ItemGroup className="gap-1">
      {categories.map((c) => {
        const body = (
          <>
            <ItemMedia>
              <CategoryIcon icon={c.icon} color={c.color} />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>
                {c.name}
                {c.is_archived && <Badge variant="secondary">Archived</Badge>}
              </ItemTitle>
            </ItemContent>
          </>
        )
        return onSelect ? (
          <Item key={c.id} asChild className={c.is_archived ? 'opacity-60' : undefined}>
            <button type="button" onClick={() => onSelect(c)} className="text-left">
              {body}
            </button>
          </Item>
        ) : (
          <Item key={c.id}>{body}</Item>
        )
      })}
    </ItemGroup>
  )
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-14 w-full rounded-lg" />
      ))}
    </div>
  )
}
