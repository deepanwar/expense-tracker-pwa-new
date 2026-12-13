import { Link } from '@tanstack/react-router'
import { CircleAlertIcon } from 'lucide-react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

export function NoAccountsAlert() {
  return (
    <Alert>
      <CircleAlertIcon />
      <AlertTitle>Add an account first</AlertTitle>
      <AlertDescription>Money you pay or receive goes through one of your accounts.</AlertDescription>
      <AlertAction>
        <Button asChild size="sm" variant="outline">
          <Link to="/settings/accounts">Add</Link>
        </Button>
      </AlertAction>
    </Alert>
  )
}
