import { CopyIcon } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

/** QR code of a upi://pay link plus the UPI ID with a copy button: the fallback when links are blocked. */
export function UpiQr({ link, upiId }: { link: string; upiId: string }) {
  return (
    <div className="flex flex-col items-center gap-3">
      {/* White quiet zone so scanners read it in dark mode too. */}
      <div className="rounded-xl bg-white p-3">
        <QRCodeSVG value={link} size={200} marginSize={0} title="UPI payment QR code" />
      </div>
      <div className="flex items-center gap-1">
        <span className="font-mono text-sm">{upiId}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Copy UPI ID"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(upiId)
              toast.success('UPI ID copied')
            } catch {
              toast.error('Couldn’t copy. Long-press the UPI ID instead.')
            }
          }}
        >
          <CopyIcon />
        </Button>
      </div>
    </div>
  )
}
