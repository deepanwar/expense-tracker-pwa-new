import { DownloadIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useUser } from '@/auth/useSession'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { useAccounts } from '@/features/accounts/hooks'
import { useCategoryMap } from '@/features/categories/hooks'
import { useMemberNames } from '@/features/group/hooks'
import { listAllSettlements } from '@/features/settle/api'
import { listAllTransactions } from '@/features/transactions/api'
import { todayISO } from '@/lib/dates'
import { friendlyError } from '@/lib/errors'
import { settlementsCsv, transactionsCsv } from './csv'

function download(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** CSV backup of transactions and settlements, built in the browser. */
export function ExportCard() {
  const me = useUser().id
  const accounts = useAccounts()
  const categories = useCategoryMap()
  const names = useMemberNames()
  const [busy, setBusy] = useState<'transactions' | 'settlements' | null>(null)
  const nameOf = (id: string) => names.get(id) ?? 'Former member'

  async function run(kind: 'transactions' | 'settlements') {
    setBusy(kind)
    try {
      const date = todayISO()
      if (kind === 'transactions') {
        const txns = await listAllTransactions()
        const accountName = (id: string) => accounts.data?.find((a) => a.id === id)?.name
        download(
          `transactions-${date}.csv`,
          transactionsCsv(txns, me, nameOf, (id) => categories.get(id)?.name, accountName),
        )
        toast.success(`Exported ${txns.length} transactions`)
      } else {
        const rows = await listAllSettlements()
        download(`settlements-${date}.csv`, settlementsCsv(rows, me, nameOf))
        toast.success(`Exported ${rows.length} payments`)
      }
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Export</CardTitle>
        <CardDescription>A CSV backup that opens in Excel or Google Sheets.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <Button variant="outline" disabled={!!busy} onClick={() => run('transactions')}>
          {busy === 'transactions' ? <Spinner data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" />}
          Transactions
        </Button>
        <Button variant="outline" disabled={!!busy} onClick={() => run('settlements')}>
          {busy === 'settlements' ? <Spinner data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" />}
          Settle-up payments
        </Button>
      </CardContent>
    </Card>
  )
}
