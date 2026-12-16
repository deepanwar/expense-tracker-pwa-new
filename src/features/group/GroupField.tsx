import { Link } from '@tanstack/react-router'
import { UserPlusIcon } from 'lucide-react'
import { useUser } from '@/auth/useSession'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { othersLabel } from './names'

type Choice = { id: string; name: string; members: readonly { id: string; name: string }[] }
type Props = { id: string; groups: readonly Choice[]; value: string; onChange: (groupId: string) => void }

/**
 * "Group" field for the shared and loan forms. Always shown, even with one
 * group, so it is clear where the bill goes. A group with only me in it can be
 * picked, but asks to add people first (the form keeps Save off).
 */
export function GroupField({ id, groups, value, onChange }: Props) {
  const me = useUser().id
  if (groups.length === 0) return null
  const others = (g: Choice) => g.members.filter((m) => m.id !== me).map((m) => m.name)
  const selected = groups.find((g) => g.id === value)

  return (
    <>
      <Field>
        <FieldLabel htmlFor={id}>Group</FieldLabel>
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger id={id} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {groups.map((g) => (
                // Names the people too: two groups can have the same name.
                <SelectItem key={g.id} value={g.id}>
                  {g.name} · {othersLabel(others(g))}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      {selected && others(selected).length === 0 && (
        <Alert>
          <UserPlusIcon />
          <AlertTitle>Only you are in this group</AlertTitle>
          <AlertDescription>Add someone to share with, or pick another group.</AlertDescription>
          <AlertAction>
            <Button asChild size="sm" variant="outline">
              <Link to="/groups/$id/settings" params={{ id: selected.id }}>
                Add people
              </Link>
            </Button>
          </AlertAction>
        </Alert>
      )}
    </>
  )
}
