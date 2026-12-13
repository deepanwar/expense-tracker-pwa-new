import { createFileRoute } from '@tanstack/react-router'
import { SettlePage } from '@/features/settle/SettlePage'

export const Route = createFileRoute('/_app/settle')({ component: SettlePage })
