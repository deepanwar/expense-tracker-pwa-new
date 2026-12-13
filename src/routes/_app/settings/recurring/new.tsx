import { createFileRoute } from '@tanstack/react-router'
import { RuleEditorPage } from '@/features/recurring/RuleEditorPage'

export const Route = createFileRoute('/_app/settings/recurring/new')({ component: () => <RuleEditorPage /> })
