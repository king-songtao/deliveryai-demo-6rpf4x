import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'

interface ResetConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export function ResetConfirmDialog({ open, onOpenChange, onConfirm }: ResetConfirmDialogProps) {
  const { t } = useTranslation()
  const cancelRef = useRef<HTMLButtonElement>(null)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={t('reset_confirm.title')}
        className="md:max-w-md"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          cancelRef.current?.focus()
        }}
        onEscapeKeyDown={(event) => {
          event.preventDefault()
          onOpenChange(false)
        }}>
        <p className="mt-3 text-sm leading-6 text-charcoal-500">{t('reset_confirm.body')}</p>
        <p className="mt-2 text-xs leading-5 text-charcoal-500">{t('reset_confirm.hint')}</p>
        <div className="mt-5 flex gap-3">
          <Button variant="outline" className="flex-1" ref={cancelRef} onClick={() => onOpenChange(false)}>{t('reset_confirm.cancel')}</Button>
          <Button className="flex-1 bg-chili-600 hover:bg-chili-700" onClick={onConfirm}>{t('reset_confirm.ok')}</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
