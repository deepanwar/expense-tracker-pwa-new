import { ChevronLeftIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, type LinkProps } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'

type PageHeaderProps = {
  title: string
  /** Shows a back button linking here. */
  backTo?: LinkProps['to']
  /** Path params for `backTo`, e.g. { id } for /groups/$id. */
  backParams?: Record<string, string>
  /** Right-aligned slot, e.g. an "Add" button. */
  action?: ReactNode
}

export function PageHeader({ title, backTo, backParams, action }: PageHeaderProps) {
  return (
    <header className="mb-4 flex min-h-10 items-center gap-1">
      {backTo && (
        <Button asChild variant="ghost" size="icon" className="-ml-2">
          <Link to={backTo} params={backParams as LinkProps['params']} aria-label="Back">
            <ChevronLeftIcon />
          </Link>
        </Button>
      )}
      <h1 className="flex-1 truncate text-2xl font-semibold">{title}</h1>
      {action}
    </header>
  )
}
