import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calculateCheckout } from '../src/lib/checkout.ts'
import type { OrderItem } from '../src/types.ts'

function orderItem(uid: string, price: number, quantity = 1, cancelState?: OrderItem['cancelState']): OrderItem {
  return {
    uid,
    productId: uid,
    name: uid,
    price,
    quantity,
    image: '',
    spec: '',
    orderedBy: 'tester',
    stage: 'submitted',
    cancelState,
  }
}

test('REQ-001/REQ-002: requested 整项排除，其他状态及缺失状态继续计费', () => {
  const items = [
    orderItem('regular', 68),
    orderItem('requested', 42, 2, 'requested'),
    orderItem('approved', 16, 1, 'approved'),
  ]
  const snapshot = structuredClone(items)
  const result = calculateCheckout(items)

  assert.deepEqual(result.lines, [
    { uid: 'regular', notBilled: false, lineTotal: 68 },
    { uid: 'requested', notBilled: true, lineTotal: 0 },
    { uid: 'approved', notBilled: false, lineTotal: 16 },
  ])
  assert.equal(result.subtotal, 84)
  assert.equal(result.discount, 0)
  assert.equal(result.payable, 84)
  assert.deepEqual(items, snapshot)
})

test('REQ-002: 68 + requested 42 得到小计 68、优惠 0、应付 68', () => {
  const result = calculateCheckout([
    orderItem('p1', 68),
    orderItem('p3', 42, 1, 'requested'),
  ])

  assert.deepEqual({ subtotal: result.subtotal, discount: result.discount, payable: result.payable }, {
    subtotal: 68,
    discount: 0,
    payable: 68,
  })
})

test('REQ-002: 120 + requested 39 仍满足满 100 减 30', () => {
  const result = calculateCheckout([
    orderItem('p6-a', 46),
    orderItem('p6-b', 46),
    orderItem('p7', 28),
    orderItem('p5', 39, 1, 'requested'),
  ])

  assert.equal(result.subtotal, 120)
  assert.equal(result.discount, 30)
  assert.equal(result.payable, 90)
})

test('REQ-002/REQ-005: 计费小计恰好 100 时优惠 30、应付 70', () => {
  const result = calculateCheckout([orderItem('p1', 68), orderItem('p8', 32)])

  assert.equal(result.subtotal, 100)
  assert.equal(result.discount, 30)
  assert.equal(result.payable, 70)
})

test('REQ-005: 全部 requested 时小计、优惠、应付均为 0', () => {
  const result = calculateCheckout([
    orderItem('p3', 42, 2, 'requested'),
    orderItem('p5', 39, 1, 'requested'),
  ])

  assert.equal(result.lines.length, 2)
  assert.ok(result.lines.every((line) => line.notBilled && line.lineTotal === 0))
  assert.equal(result.subtotal, 0)
  assert.equal(result.discount, 0)
  assert.equal(result.payable, 0)
})

test('REQ-002: 无 requested 时保持原有满减结果', () => {
  const result = calculateCheckout([orderItem('p1', 68), orderItem('p3', 42)])

  assert.equal(result.subtotal, 110)
  assert.equal(result.discount, 30)
  assert.equal(result.payable, 80)
  assert.ok(result.lines.every((line) => !line.notBilled))
})
