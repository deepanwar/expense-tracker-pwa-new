import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { ErrorAlert } from '@/components/ErrorAlert'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldTitle } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { friendlyError } from '@/lib/errors'
import { isValidUpiId, UPI_APPS } from '@/lib/upi'
import { useMyProfile, useSaveUpiSettings, type UpiSettings } from './hooks'

export function UpiSettingsPage() {
  const profile = useMyProfile()

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title="UPI" backTo="/settings" />
      {profile.isPending && (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      )}
      {profile.isError && (
        <ErrorAlert title="Couldn’t load your profile" error={profile.error} onRetry={() => profile.refetch()} />
      )}
      {profile.data && (
        <UpiForm initial={{ upi_id: profile.data.upi_id, preferred_upi_app: profile.data.preferred_upi_app }} />
      )}
    </section>
  )
}

function UpiForm({ initial }: { initial: UpiSettings }) {
  const save = useSaveUpiSettings()
  const [upiId, setUpiId] = useState(initial.upi_id ?? '')
  const [app, setApp] = useState(initial.preferred_upi_app ?? 'none')
  const [submitted, setSubmitted] = useState(false)

  const error = upiId.trim() && !isValidUpiId(upiId) ? 'That doesn’t look like a UPI ID, e.g. name@okaxis.' : null

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (error) return
    save.mutate(
      { upi_id: upiId.trim() || null, preferred_upi_app: app === 'none' ? null : app },
      {
        onSuccess: () => toast.success('UPI settings saved'),
        onError: (err) => toast.error(friendlyError(err)),
      },
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
      <FieldGroup>
        <Field data-invalid={submitted && !!error}>
          <FieldLabel htmlFor="upi-id">Your UPI ID</FieldLabel>
          <Input
            id="upi-id"
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            placeholder="name@okaxis"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="off"
            aria-invalid={submitted && !!error}
          />
          {submitted && error ? (
            <FieldError>{error}</FieldError>
          ) : (
            <FieldDescription>People in your groups pay you here when they settle up.</FieldDescription>
          )}
        </Field>

        <Field>
          <FieldTitle>App you pay with</FieldTitle>
          <ToggleGroup
            type="single"
            variant="outline"
            value={app}
            onValueChange={(next) => next && setApp(next)}
            aria-label="Preferred UPI app"
            className="grid w-full grid-cols-2"
          >
            {UPI_APPS.map((a) => (
              <ToggleGroupItem key={a.id} value={a.id}>
                {a.label}
              </ToggleGroupItem>
            ))}
            <ToggleGroupItem value="none" className="col-span-2">
              Ask each time
            </ToggleGroupItem>
          </ToggleGroup>
          <FieldDescription>On Android, “Pay” opens this app directly.</FieldDescription>
        </Field>
      </FieldGroup>

      <Button type="submit" size="lg" disabled={save.isPending}>
        {save.isPending && <Spinner data-icon="inline-start" />}
        Save
      </Button>
    </form>
  )
}
