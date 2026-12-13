import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { accountTypeMeta } from './accountTypes'
import { useAccounts } from './hooks'

type Props = {
  id?: string
  value: string | null
  onChange: (accountId: string) => void
  invalid?: boolean
  'aria-label'?: string
}

/** Picker for one of my accounts. Lists active accounts, plus the current one if since archived. */
export function AccountSelect({ id, value, onChange, invalid, 'aria-label': ariaLabel }: Props) {
  const accounts = useAccounts()
  const options = (accounts.data ?? []).filter((a) => !a.is_archived || a.id === value)

  return (
    <Select value={value ?? ''} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full" aria-invalid={invalid} aria-label={ariaLabel}>
        <SelectValue placeholder="Choose an account" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {options.map((a) => {
            const Icon = accountTypeMeta(a.type).icon
            return (
              <SelectItem key={a.id} value={a.id}>
                <Icon />
                {a.name}
              </SelectItem>
            )
          })}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
