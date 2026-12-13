import { createFileRoute } from '@tanstack/react-router'
import { RecurringPage } from '@/features/recurring/RecurringPage'

export const Route = createFileRoute('/_app/settings/recurring/')({ component: RecurringPage })
