/** Turn a Supabase/Postgres error into a message that can be shown to the user. */
export function friendlyError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error && typeof error === 'object') {
    const { code, message } = error as { code?: string; message?: string }
    if (code === '23505') return 'That name is already in use.'
    if (code === '23503') return 'This is still used elsewhere, so it can’t be changed that way.'
    if (code === '42501') return 'You don’t have permission to do that.'
    if (typeof message === 'string' && message) return message
  }
  return fallback
}
