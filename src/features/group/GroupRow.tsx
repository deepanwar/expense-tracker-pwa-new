import { Link } from '@tanstack/react-router'
import { UsersIcon } from 'lucide-react'
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item'
import type { Paise } from '@/lib/money'
import type { Group } from './api'
import { NetAmount } from './NetAmount'

/** A group with my balance in it; opens the group. */
export function GroupRow({ group, net }: { group: Group; net: Paise }) {
  const n = group.members.length
  return (
    <Item variant="outline" asChild>
      <Link to="/groups/$id" params={{ id: group.id }}>
        <ItemMedia variant="icon">
          <UsersIcon />
        </ItemMedia>
        <ItemContent className="min-w-0">
          <ItemTitle className="w-full">
            <span className="truncate">{group.name}</span>
          </ItemTitle>
          <ItemDescription>{n === 1 ? 'Only you so far' : `${n} members`}</ItemDescription>
        </ItemContent>
        <ItemActions>
          <NetAmount net={net} />
        </ItemActions>
      </Link>
    </Item>
  )
}
