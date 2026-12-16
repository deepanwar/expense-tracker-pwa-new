export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')
}

/** The other people in a group, short: "Rahul, Amit", "Rahul, Amit +2", "only you". */
export function othersLabel(names: readonly string[]): string {
  if (names.length === 0) return 'only you'
  const shown = names.slice(0, 2).map(firstName).join(', ')
  return names.length > 2 ? `${shown} +${names.length - 2}` : shown
}
