import type { SaveTransactionPayload } from './payload'

/**
 * Turns a transaction form into a recurring-rule template editor: no date
 * field (each run sets it), no delete, and the built payload goes to
 * `onSubmit` instead of save_transaction.
 */
export type TemplateMode = {
  submitLabel: string
  pending: boolean
  onSubmit: (payload: SaveTransactionPayload) => void
}
