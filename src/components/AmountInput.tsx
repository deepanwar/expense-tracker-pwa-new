import type { ComponentProps } from 'react'
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group'
import { parseRupees, type Paise } from '@/lib/money'

type AmountInputProps = Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type' | 'inputMode'> & {
  /** The text as typed. Keep it in state; use paiseToInput() for an initial value. */
  value: string
  /** Called with the new text and its value in paise (null when empty or invalid). */
  onValueChange: (text: string, paise: Paise | null) => void
}

/**
 * Rupee amount field. Holds text, never a float; the caller gets paise via parseRupees.
 * Only digits, commas and one decimal point can be typed.
 */
export function AmountInput({ value, onValueChange, className, ...props }: AmountInputProps) {
  return (
    <InputGroup className={className}>
      <InputGroupAddon>
        <InputGroupText>₹</InputGroupText>
      </InputGroupAddon>
      <InputGroupInput
        {...props}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder={props.placeholder ?? '0'}
        value={value}
        onChange={(e) => {
          const text = e.target.value.replace(/[^\d.,]/g, '')
          if ((text.match(/\./g) ?? []).length > 1) return
          onValueChange(text, parseRupees(text))
        }}
      />
    </InputGroup>
  )
}
