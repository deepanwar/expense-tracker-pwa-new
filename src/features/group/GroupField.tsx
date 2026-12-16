import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { Group } from './api'

type Props = { id: string; groups: readonly Pick<Group, 'id' | 'name'>[]; value: string; onChange: (groupId: string) => void }

/** "Group" field for the shared and loan forms. Hidden when there is nothing to choose. */
export function GroupField({ id, groups, value, onChange }: Props) {
  if (groups.length < 2) return null
  return (
    <Field>
      <FieldLabel htmlFor={id}>Group</FieldLabel>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {groups.map((g) => (
              <SelectItem key={g.id} value={g.id}>
                {g.name}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  )
}
