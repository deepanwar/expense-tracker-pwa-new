import { CircleAlertIcon } from 'lucide-react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { friendlyError } from '@/lib/errors'

type Props = {
  title: string
  error: unknown
  /** Shows a Retry button, e.g. `query.refetch`. */
  onRetry?: () => void
}

/** Destructive Alert for a failed load or action, with an optional retry. */
export function ErrorAlert({ title, error, onRetry }: Props) {
  return (
    <Alert variant="destructive">
      <CircleAlertIcon />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{friendlyError(error)}</AlertDescription>
      {onRetry && (
        <AlertAction>
          <Button variant="outline" size="sm" onClick={onRetry}>
            Retry
          </Button>
        </AlertAction>
      )}
    </Alert>
  )
}
