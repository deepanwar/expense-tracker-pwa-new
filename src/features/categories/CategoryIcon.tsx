import { Avatar, AvatarFallback } from '@/components/ui/avatar'

type Props = {
  icon: string | null
  color: string | null
  size?: 'sm' | 'default' | 'lg'
}

/** Category emoji in an Avatar, tinted with the category's color (~15% alpha). */
export function CategoryIcon({ icon, color, size = 'lg' }: Props) {
  return (
    <Avatar size={size} aria-hidden="true">
      <AvatarFallback className="text-lg" style={color ? { backgroundColor: `${color}26` } : undefined}>
        {icon || '📦'}
      </AvatarFallback>
    </Avatar>
  )
}
