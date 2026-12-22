import type { OrderItem } from '@/types'

export interface CheckoutLineAmount {
  uid: string
  notBilled: boolean
  lineTotal: number
}

export interface CheckoutTotals {
  lines: CheckoutLineAmount[]
  subtotal: number
  discount: number
  payable: number
}

export function calculateCheckout(items: readonly OrderItem[]): CheckoutTotals {
  const lines = items.map((item) => {
    const notBilled = item.cancelState === 'requested'
    return {
      uid: item.uid,
      notBilled,
      lineTotal: notBilled ? 0 : item.price * item.quantity,
    }
  })

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0)
  const discount = subtotal >= 100 ? 30 : 0
  const payable = Math.max(subtotal - discount, 0)

  return { lines, subtotal, discount, payable }
}
