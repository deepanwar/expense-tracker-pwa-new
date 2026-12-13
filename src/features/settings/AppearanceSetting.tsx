import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react'
import { useTheme } from 'next-themes'
import { Field, FieldTitle } from '@/components/ui/field'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const options = [
  { value: 'light', label: 'Light', icon: SunIcon },
  { value: 'dark', label: 'Dark', icon: MoonIcon },
  { value: 'system', label: 'System', icon: MonitorIcon },
]

export function AppearanceSetting() {
  const { theme, setTheme } = useTheme()

  return (
    <Field>
      <FieldTitle id="appearance-label">Appearance</FieldTitle>
      <ToggleGroup
        type="single"
        variant="outline"
        value={theme ?? 'system'}
        onValueChange={(v) => v && setTheme(v)}
        aria-labelledby="appearance-label"
        className="grid w-full grid-cols-3"
        spacing={0}
      >
        {options.map(({ value, label, icon: Icon }) => (
          <ToggleGroupItem key={value} value={value}>
            <Icon /> {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </Field>
  )
}
