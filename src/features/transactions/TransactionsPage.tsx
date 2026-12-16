import { Link } from '@tanstack/react-router'
import { PlusIcon, ReceiptIcon, SearchXIcon } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { FilterBar } from './FilterBar'
import { hasFilters, type TxnFilters } from './filters'
import { TransactionList } from './TransactionList'

type Props = {
  filters: TxnFilters
  onFiltersChange: (next: TxnFilters) => void
}

export function TransactionsPage({ filters, onFiltersChange }: Props) {
  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Activity"
        action={
          <Button asChild>
            <Link to="/add">
              <PlusIcon data-icon="inline-start" />
              Add
            </Link>
          </Button>
        }
      />

      <FilterBar filters={filters} onChange={onFiltersChange} />

      <TransactionList
        filters={filters}
        empty={
          hasFilters(filters) ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchXIcon />
                </EmptyMedia>
                <EmptyTitle>No matching transactions</EmptyTitle>
                <EmptyDescription>Try a different search or fewer filters.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="outline" onClick={() => onFiltersChange({})}>
                  Clear filters
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ReceiptIcon />
                </EmptyMedia>
                <EmptyTitle>No transactions yet</EmptyTitle>
                <EmptyDescription>Add your first expense or income.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild>
                  <Link to="/add">
                    <PlusIcon data-icon="inline-start" />
                    Add expense
                  </Link>
                </Button>
              </EmptyContent>
            </Empty>
          )
        }
      />
    </section>
  )
}
