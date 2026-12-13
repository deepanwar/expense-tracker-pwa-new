import { Link, useNavigate } from '@tanstack/react-router'
import { Trash2Icon, UsersIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useUser } from '@/auth/useSession'
import { PageHeader } from '@/components/PageHeader'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useMyGroup } from '@/features/group/hooks'
import { emptyValues } from '@/features/transactions/formValues'
import type { SaveTransactionPayload } from '@/features/transactions/payload'
import { SharedExpenseForm } from '@/features/transactions/SharedExpenseForm'
import { emptySharedValues } from '@/features/transactions/sharedForm'
import type { TemplateMode } from '@/features/transactions/templateMode'
import { TransactionForm } from '@/features/transactions/TransactionForm'
import { isISODate, todayISO } from '@/lib/dates'
import { friendlyError } from '@/lib/errors'
import type { Rule } from './api'
import { useDeleteRule, useRunDueRecurringNow, useSaveRule } from './hooks'
import { defaultStart, nextOccurrence, type Frequency } from './schedule'
import {
  asTemplate,
  personalValuesFromTemplate,
  ruleKind,
  sharedValuesFromTemplate,
  toTemplate,
  type RuleKind,
} from './template'

const FREQUENCIES: { value: Frequency; label: string; unit: [string, string] }[] = [
  { value: 'daily', label: 'Daily', unit: ['day', 'days'] },
  { value: 'weekly', label: 'Weekly', unit: ['week', 'weeks'] },
  { value: 'monthly', label: 'Monthly', unit: ['month', 'months'] },
  { value: 'yearly', label: 'Yearly', unit: ['year', 'years'] },
]

/** New rule, or edit `rule`. The transaction part reuses the transaction forms in template mode. */
export function RuleEditorPage({ rule }: { rule?: Rule }) {
  const me = useUser().id
  const navigate = useNavigate()
  const save = useSaveRule()
  const runNow = useRunDueRecurringNow()
  const today = todayISO()

  const template = rule ? asTemplate(rule.template) : null
  const [kind, setKind] = useState<RuleKind>((template && ruleKind(template)) ?? 'expense')
  const [frequency, setFrequency] = useState<Frequency>(rule?.frequency ?? 'monthly')
  const [everyText, setEveryText] = useState(String(rule?.interval_count ?? 1))
  const [startOn, setStartOn] = useState(rule?.start_on ?? defaultStart('monthly', today))
  const [startTouched, setStartTouched] = useState(!!rule)
  const [endOn, setEndOn] = useState(rule?.end_on ?? '')
  const [submitted, setSubmitted] = useState(false)

  const every = Number(everyText)
  const errors = {
    every: !Number.isInteger(every) || every < 1 || every > 365 ? 'Enter a whole number from 1 to 365.' : null,
    startOn: !isISODate(startOn) ? 'Choose a start date.' : null,
    endOn: endOn && (!isISODate(endOn) || endOn < startOn) ? 'The end date must be after the start date.' : null,
  }
  const show = (key: keyof typeof errors) => (submitted ? errors[key] : null)
  const unit = FREQUENCIES.find((f) => f.value === frequency)!.unit
  const startDay = Number(startOn.slice(8, 10))

  function handleFrequency(next: Frequency) {
    setFrequency(next)
    // Until the user picks a date, follow the default (monthly: the 1st).
    if (!startTouched) setStartOn(defaultStart(next, today))
  }

  function handleSubmit(payload: SaveTransactionPayload) {
    setSubmitted(true)
    if (Object.values(errors).some(Boolean)) {
      toast.error('Check the schedule above.')
      return
    }
    const scheduleChanged =
      !rule || rule.frequency !== frequency || rule.interval_count !== every || rule.start_on !== startOn
    // A new rule backfills from its start date. An edited schedule restarts from
    // today, so past dates of the new schedule are not filled in.
    const nextRunOn = !rule
      ? startOn
      : scheduleChanged
        ? nextOccurrence(startOn, frequency, every, today)
        : rule.next_run_on
    const endsBeforeNext = !!endOn && nextRunOn > endOn

    save.mutate(
      {
        id: rule?.id,
        input: {
          name: payload.description,
          group_id: payload.group_id,
          template: toTemplate(payload),
          frequency,
          interval_count: every,
          start_on: startOn,
          end_on: endOn || null,
          next_run_on: nextRunOn,
          is_active: rule ? rule.is_active && !endsBeforeNext : !endsBeforeNext,
        },
      },
      {
        onSuccess: async () => {
          let created = 0
          try {
            created = await runNow()
          } catch {
            // Runs again on the next app open.
          }
          toast.success(
            created > 0
              ? `Rule saved. Added ${created} transaction${created === 1 ? '' : 's'}.`
              : rule
                ? 'Rule updated'
                : 'Rule saved',
          )
          void navigate({ to: '/settings/recurring' })
        },
        onError: (err) => toast.error(friendlyError(err)),
      },
    )
  }

  const templateMode: TemplateMode = { submitLabel: rule ? 'Save rule' : 'Create rule', pending: save.isPending, onSubmit: handleSubmit }

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title={rule ? 'Edit recurring' : 'New recurring'} backTo="/settings/recurring" />

      <FieldSet>
        <FieldLegend>Repeats</FieldLegend>
        <ToggleGroup
          type="single"
          variant="outline"
          value={frequency}
          onValueChange={(next) => next && handleFrequency(next as Frequency)}
          aria-label="Frequency"
          className="grid w-full grid-cols-4"
          spacing={0}
        >
          {FREQUENCIES.map((f) => (
            <ToggleGroupItem key={f.value} value={f.value}>
              {f.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <FieldGroup>
          <Field data-invalid={!!show('every')}>
            <FieldLabel htmlFor="rule-every">Every</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="rule-every"
                inputMode="numeric"
                value={everyText}
                onChange={(e) => setEveryText(e.target.value.replace(/\D/g, ''))}
                aria-invalid={!!show('every')}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupText>{every === 1 ? unit[0] : unit[1]}</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
            <FieldError>{show('every')}</FieldError>
          </Field>

          <Field data-invalid={!!show('startOn')}>
            <FieldLabel htmlFor="rule-start">Starts on</FieldLabel>
            <Input
              id="rule-start"
              type="date"
              value={startOn}
              onChange={(e) => {
                setStartOn(e.target.value)
                setStartTouched(true)
              }}
              aria-invalid={!!show('startOn')}
            />
            {show('startOn') ? (
              <FieldError>{show('startOn')}</FieldError>
            ) : (
              <FieldDescription>
                {rule
                  ? 'Changing the schedule restarts it from today; past dates are not filled in.'
                  : startOn < today
                    ? 'Past dates are filled in when you save.'
                    : frequency === 'monthly' && startDay > 28
                      ? 'In shorter months it runs on the last day.'
                      : 'The first transaction is added on this date.'}
              </FieldDescription>
            )}
          </Field>

          <Field data-invalid={!!show('endOn')}>
            <FieldLabel htmlFor="rule-end">Ends on (optional)</FieldLabel>
            <Input
              id="rule-end"
              type="date"
              value={endOn}
              min={startOn}
              onChange={(e) => setEndOn(e.target.value)}
              aria-invalid={!!show('endOn')}
            />
            <FieldError>{show('endOn')}</FieldError>
          </Field>
        </FieldGroup>
      </FieldSet>

      <FieldSet>
        <FieldLegend>Transaction</FieldLegend>
        {!rule && (
          <ToggleGroup
            type="single"
            variant="outline"
            value={kind}
            onValueChange={(next) => next && setKind(next as RuleKind)}
            aria-label="Type"
            className="grid w-full grid-cols-3"
            spacing={0}
          >
            <ToggleGroupItem value="expense">Expense</ToggleGroupItem>
            <ToggleGroupItem value="shared">Shared</ToggleGroupItem>
            <ToggleGroupItem value="income">Income</ToggleGroupItem>
          </ToggleGroup>
        )}

        {kind === 'shared' ? (
          <SharedRuleForm me={me} template={template} templateMode={templateMode} />
        ) : (
          <TransactionForm
            key={kind}
            initial={template ? personalValuesFromTemplate(template, me) : emptyValues(kind)}
            template={templateMode}
          />
        )}
      </FieldSet>

      {rule && <DeleteRuleButton id={rule.id} />}
    </section>
  )
}

function SharedRuleForm({
  me,
  template,
  templateMode,
}: {
  me: string
  template: SaveTransactionPayload | null
  templateMode: TemplateMode
}) {
  const group = useMyGroup()
  if (group.isPending) return <Skeleton className="h-40 w-full" />
  const g = group.data
  if (!g || g.members.length < 2) {
    return (
      <Alert>
        <UsersIcon />
        <AlertTitle>Add your flatmate first</AlertTitle>
        <AlertDescription>Shared rules split each bill with your flatmate.</AlertDescription>
        <AlertAction>
          <Button asChild size="sm" variant="outline">
            <Link to="/settings/group">Set up</Link>
          </Button>
        </AlertAction>
      </Alert>
    )
  }
  const memberIds = g.members.map((m) => m.id)
  return (
    <SharedExpenseForm
      groupId={template?.group_id ?? g.id}
      members={g.members}
      initial={template ? sharedValuesFromTemplate(template, me, memberIds) : emptySharedValues(me, memberIds)}
      template={templateMode}
    />
  )
}

function DeleteRuleButton({ id }: { id: string }) {
  const navigate = useNavigate()
  const del = useDeleteRule()
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" size="lg">
          <Trash2Icon data-icon="inline-start" />
          Delete rule
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this rule?</AlertDialogTitle>
          <AlertDialogDescription>
            No more transactions are added. The ones already added stay in your activity.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={del.isPending}
            onClick={(e) => {
              e.preventDefault()
              del.mutate(id, {
                onSuccess: () => {
                  toast.success('Rule deleted')
                  void navigate({ to: '/settings/recurring' })
                },
                onError: (err) => toast.error(friendlyError(err)),
              })
            }}
          >
            {del.isPending && <Spinner data-icon="inline-start" />}
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
