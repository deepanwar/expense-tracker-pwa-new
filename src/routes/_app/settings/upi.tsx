import { createFileRoute } from '@tanstack/react-router'
import { UpiSettingsPage } from '@/features/profile/UpiSettingsPage'

export const Route = createFileRoute('/_app/settings/upi')({ component: UpiSettingsPage })
