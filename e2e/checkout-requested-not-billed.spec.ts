import { test, expect, type Page } from '@playwright/test'

const dishes = {
  p1: { zh: '鎏金番茄鸳鸯锅', en: 'Golden Tomato Dual-Flavor Pot' },
  p3: { zh: '琥珀嫩牛肉', en: 'Amber Tender Beef' },
  p5: { zh: '鲜虾滑', en: 'Fresh Shrimp Paste' },
  p6: { zh: '脆嫩毛肚', en: 'Crisp Beef Tripe' },
  p7: { zh: '田园蔬菜拼盘', en: 'Garden Veggie Platter' },
  p8: { zh: '山野菌菇拼盘', en: 'Wild Mushroom Platter' },
} as const

type ProductId = keyof typeof dishes
type Language = 'zh' | 'en'

async function enterMenu(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /A08/ }).first().click()
  await page.getByRole('button', { name: /进入点餐|Enter/ }).click()
}

async function currentLanguage(page: Page): Promise<Language> {
  const lang = await page.locator('html').getAttribute('lang')
  return lang === 'en' ? 'en' : 'zh'
}

async function addProduct(page: Page, productId: ProductId, options: { diner?: string; quantity?: number } = {}) {
  const language = await currentLanguage(page)
  await page.getByRole('textbox').first().fill(dishes[productId][language])
  const card = page.locator('article').filter({ has: page.getByRole('heading', { name: dishes[productId][language], exact: true }) })
  await expect(card).toHaveCount(1)
  await card.getByRole('button').last().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  if (options.diner) await dialog.getByRole('button', { name: options.diner, exact: true }).click()
  await dialog.getByRole('button', { name: /加入本桌购物车|Add to Table Cart/ }).click()
  await expect(dialog).not.toBeVisible()

  if (options.quantity && options.quantity > 1) {
    const desktopCart = page.locator('aside').locator('section').filter({ hasText: /本桌购物车|Table Cart/ })
    await expect(desktopCart).toBeVisible()
    const cartItem = desktopCart.locator('.group').filter({ hasText: dishes[productId][language] }).first()
    for (let index = 1; index < options.quantity; index += 1) {
      await cartItem.getByRole('button', { name: /增加|Increase/ }).click()
    }
    await expect(cartItem.getByText(String(options.quantity), { exact: true })).toBeVisible()
  }
}

async function submitOrder(page: Page) {
  const submit = page.getByRole('button', { name: /确认并提交订单|提交加菜|Confirm & Submit Order|Submit Additional/ })
  if (!await submit.isVisible()) {
    await page.getByRole('button', { name: /查看购物车|View Cart/ }).click()
  }
  await expect(submit).toBeVisible()
  await submit.click()
  await expect(page).toHaveURL(/#\/order$/)
}

async function requestCancelFor(page: Page, productId: ProductId) {
  const language = await currentLanguage(page)
  const item = page.locator('section').filter({ has: page.getByRole('heading', { name: /已点菜品|Ordered Dishes/ }) }).locator('.flex.gap-3').filter({ hasText: dishes[productId][language] }).first()
  await item.getByRole('button', { name: /退菜 \/ 取消|Cancel \/ Return/ }).click()
  await expect(item.getByText(/退菜申请审核中|Cancel request under review/)).toBeVisible()
}

async function goToCheckout(page: Page) {
  await page.getByRole('button', { name: /去结账|Checkout/, exact: true }).click()
  await expect(page).toHaveURL(/#\/checkout$/)
}

async function assertTotals(page: Page, subtotal: string, discount: string, payable: string) {
  await expect(page.getByTestId('checkout-subtotal')).toHaveText(subtotal)
  await expect(page.getByTestId('checkout-discount')).toHaveText(`-${discount}`)
  await expect(page.getByTestId('checkout-payable')).toHaveText(payable)
}

async function checkoutLine(page: Page, productId: ProductId) {
  const lines = page.getByTestId('checkout-lines').locator('[data-not-billed]')
  const count = await lines.count()
  for (let index = 0; index < count; index += 1) {
    const line = lines.nth(index)
    const text = await line.textContent()
    if (text?.includes(dishes[productId].zh) || text?.includes(dishes[productId].en)) return line
  }
  throw new Error(`Checkout line not found: ${productId}`)
}

async function assertPayAndSuccess(page: Page, payable: string) {
  const payButton = page.getByTestId('checkout-pay-button')
  await expect(payButton).toHaveText(new RegExp(payable.replace('¥', '\\¥')))
  await payButton.click()
  await expect(page.getByRole('heading', { name: /付款完成|Payment Complete/ })).toBeVisible()
  await expect(page.getByTestId('checkout-paid-amount')).toHaveText(payable)
}

test.describe('结账页 requested 菜品暂不计费', () => {
  test('REQ-001/002/003/004: 68 + requested 42 保留行、显示 ¥0，金额与支付一致', async ({ page }) => {
    await enterMenu(page)
    await addProduct(page, 'p1')
    await addProduct(page, 'p3')
    await submitOrder(page)
    await requestCancelFor(page, 'p3')
    await goToCheckout(page)

    const p1Line = await checkoutLine(page, 'p1')
    const p3Line = await checkoutLine(page, 'p3')
    await expect(p1Line).toBeVisible()
    await expect(p3Line).toBeVisible()
    await expect(p1Line).toContainText('× 1')
    await expect(p3Line).toContainText('× 1')
    await expect(p3Line.getByText('暂不计费', { exact: true })).toBeVisible()
    await expect(p3Line.getByText('¥0.00', { exact: true })).toBeVisible()
    await expect(p1Line.getByText('暂不计费', { exact: true })).toHaveCount(0)
    await expect(p1Line.getByText('¥68.00', { exact: true })).toBeVisible()
    await assertTotals(page, '¥68.00', '¥0.00', '¥68.00')
    await assertPayAndSuccess(page, '¥68.00')
  })

  test('REQ-002/004: 120 计费菜品 + requested 39，优惠 30、应付 90', async ({ page }) => {
    await enterMenu(page)
    await addProduct(page, 'p6', { diner: '姚乾' })
    await addProduct(page, 'p6', { diner: '林溪' })
    await addProduct(page, 'p7')
    await addProduct(page, 'p5')
    await submitOrder(page)
    await requestCancelFor(page, 'p5')
    await goToCheckout(page)

    await assertTotals(page, '¥120.00', '¥30.00', '¥90.00')
    await assertPayAndSuccess(page, '¥90.00')
  })

  test('REQ-002/005: 恰好 100 减 30 应付 70；无 requested 不显示标签', async ({ page }) => {
    await enterMenu(page)
    await page.getByRole('button', { name: /演示控制台|Demo Console/ }).click()
    const consoleDialog = page.getByRole('dialog')
    await consoleDialog.getByRole('button', { name: dishes.p8.zh, exact: true }).click()
    await consoleDialog.getByRole('button', { name: /完成设置|Done/ }).click()
    await addProduct(page, 'p1')
    await addProduct(page, 'p8')
    await submitOrder(page)
    await goToCheckout(page)

    await expect(page.getByText('暂不计费', { exact: true })).toHaveCount(0)
    await assertTotals(page, '¥100.00', '¥30.00', '¥70.00')
  })

  test('REQ-002/003/005: requested 数量为 2 时整项排除；普通行仍计费', async ({ page }) => {
    await enterMenu(page)
    await addProduct(page, 'p1')
    await addProduct(page, 'p3', { quantity: 2 })
    await submitOrder(page)
    await requestCancelFor(page, 'p3')
    await goToCheckout(page)

    const p3Line = await checkoutLine(page, 'p3')
    await expect(p3Line).toContainText('× 2')
    await expect(p3Line.getByText('¥0.00', { exact: true })).toBeVisible()
    await assertTotals(page, '¥68.00', '¥0.00', '¥68.00')
  })

  test('REQ-002/004/005: 全部 requested 时小计优惠应付为 0，可直接支付并显示 ¥0', async ({ page }) => {
    await enterMenu(page)
    await addProduct(page, 'p3')
    await addProduct(page, 'p5')
    await submitOrder(page)
    await requestCancelFor(page, 'p3')
    await requestCancelFor(page, 'p5')
    await goToCheckout(page)

    await expect(page.getByTestId('checkout-lines').locator('[data-not-billed="true"]')).toHaveCount(2)
    await assertTotals(page, '¥0.00', '¥0.00', '¥0.00')
    await assertPayAndSuccess(page, '¥0.00')
  })

  test('REQ-001/002/004: 无 requested 保持 110 减 30 为 80，成功页一致', async ({ page }) => {
    await enterMenu(page)
    await addProduct(page, 'p1')
    await addProduct(page, 'p3')
    await submitOrder(page)
    await goToCheckout(page)

    await expect(page.getByText('暂不计费', { exact: true })).toHaveCount(0)
    await assertTotals(page, '¥110.00', '¥30.00', '¥80.00')
    await assertPayAndSuccess(page, '¥80.00')
  })

  test('REQ-003/NFR: 英文案、390×844 移动端和老人模式下标签金额与按钮不溢出', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await enterMenu(page)
    await addProduct(page, 'p1')
    await addProduct(page, 'p3')
    await submitOrder(page)
    await requestCancelFor(page, 'p3')
    await goToCheckout(page)

    await page.getByRole('button', { name: /切换语言|Switch language/ }).click()
    await expect(page.getByText('Not billed for now', { exact: true })).toBeVisible()
    await expect(page.getByText('暂不计费', { exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: '切换至老人模式' }).click()
    await expect(page.getByRole('button', { name: '切换至常规模式' })).toBeVisible()
    await expect(page.getByTestId('checkout-subtotal')).toBeVisible()

    const p3Line = await checkoutLine(page, 'p3')
    await expect(p3Line.getByText('Not billed for now', { exact: true })).toBeVisible()
    await expect(p3Line.getByText('¥0.00', { exact: true })).toBeVisible()
    await expect(page.getByTestId('checkout-payable')).toBeVisible()
    const labelBox = await p3Line.getByText('Not billed for now', { exact: true }).boundingBox()
    const amountBox = await p3Line.getByText('¥0.00', { exact: true }).boundingBox()
    expect(labelBox).not.toBeNull()
    expect(amountBox).not.toBeNull()
    expect(labelBox!.x).toBeGreaterThanOrEqual(0)
    expect(labelBox!.x + labelBox!.width).toBeLessThanOrEqual(390)
    expect(amountBox!.x + amountBox!.width).toBeLessThanOrEqual(390)
    await expect(page.getByTestId('checkout-pay-button')).toBeVisible()
    await page.getByTestId('checkout-pay-button').scrollIntoViewIfNeeded()
    const payBox = await page.getByTestId('checkout-pay-button').boundingBox()
    expect(payBox!.x).toBeGreaterThanOrEqual(0)
    expect(payBox!.x + payBox!.width).toBeLessThanOrEqual(390)
  })

  test('NFR: 1280×720 桌面端标签、金额和支付按钮可读', async ({ page }) => {
    await enterMenu(page)
    await addProduct(page, 'p3')
    await submitOrder(page)
    await requestCancelFor(page, 'p3')
    await goToCheckout(page)

    const p3Line = await checkoutLine(page, 'p3')
    await expect(p3Line.getByText('暂不计费', { exact: true })).toBeVisible()
    await expect(p3Line.getByText('¥0.00', { exact: true })).toBeVisible()
    await expect(page.getByTestId('checkout-pay-button')).toBeVisible()
    const billBox = await page.getByTestId('checkout-payable').boundingBox()
    expect(billBox!.x).toBeGreaterThanOrEqual(0)
    expect(billBox!.x + billBox!.width).toBeLessThanOrEqual(1280)
  })
})
