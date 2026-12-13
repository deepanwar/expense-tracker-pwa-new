import type { Category, CategoryKind } from './api'

/** Picker options: my active categories of `kind` first, then system defaults. Flatmate's are excluded. */
export function pickable(categories: Category[], kind: CategoryKind, myId: string): Category[] {
  const visible = categories.filter(
    (c) => c.kind === kind && !c.is_archived && (c.user_id === null || c.user_id === myId),
  )
  return [...visible.filter((c) => c.user_id === myId), ...visible.filter((c) => c.user_id === null)]
}
