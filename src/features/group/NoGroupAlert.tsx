import { Link } from '@tanstack/react-router'
import { UsersIcon } from 'lucide-react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

/** Shown where a bill or loan needs a group with someone else in it. */
export function NoGroupAlert() {
  return (
    <Alert>
      <UsersIcon />
      <AlertTitle>Create a group first</AlertTitle>
      <AlertDescription>Then add the people you share with.</AlertDescription>
      <AlertAction>
        <Button asChild size="sm" variant="outline">
          <Link to="/groups">Groups</Link>
        </Button>
      </AlertAction>
    </Alert>
  )
}
