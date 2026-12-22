import { test, expect, type Page } from '@playwright/test'

const resetTitle = '确定要重置演示吗？'
const resetBody = '桌台、购物车、订单和服务记录会被清空，语言和老人模式会保留。'

/** 进入菜单并加入一份商品，使重置前后的数据变化可观察。 */
async function prepareCartAndOpenConsole(page: Page) {
  await page.goto('/?preview=menu')
  await expect(page.getByRole('heading', { name: '鎏金番茄鸳鸯锅' })).toBeVisible()
  await page.locator('article').first().locator('button').last().click()
  await page.getByRole('button', { name: '加入本桌购物车' }).click()
  await expect(page.getByText('本桌购物车').first()).toBeVisible()
  await page.getByRole('button', { name: '演示控制台' }).click()
  await expect(page.getByRole('heading', { name: '演示控制台' })).toBeVisible()
  await page.getByRole('button', { name: '一键重置演示' }).click()
  await expect(page.getByRole('heading', { name: resetTitle })).toBeVisible()
}

async function expectDataUnchanged(page: Page) {
  await expect(page.getByRole('heading', { name: resetTitle })).not.toBeVisible()
  await expect(page.getByRole('heading', { name: '演示控制台' })).toBeVisible()
  await page.getByRole('button', { name: '完成设置' }).click()
  await expect(page.getByText('本桌购物车').first()).toBeVisible()
  await expect(page.locator('aside').getByText('¥110.00', { exact: true }).last()).toBeVisible()
}

test.describe('重置演示二次确认', () => {
  test('RESET-R1/R2/R5: 点击重置先展示完整中文确认内容，取消按钮默认聚焦', async ({ page }) => {
    await prepareCartAndOpenConsole(page)
    await expect(page.getByText(resetBody)).toBeVisible()
    await expect(page.getByText('重置后需要重新选择桌台。')).toBeVisible()
    await expect(page.getByRole('button', { name: '取消' })).toBeVisible()
    await expect(page.getByRole('button', { name: '确认重置' })).toBeVisible()
    await expect(page.getByRole('button', { name: '取消' })).toBeFocused()
    await expect(page.getByRole('button', { name: '确认重置' })).toHaveClass(/bg-chili-600/)
  })

  test('RESET-R3: 点击取消仅关闭确认弹窗，数据不变', async ({ page }) => {
    await prepareCartAndOpenConsole(page)
    await page.getByRole('button', { name: '取消' }).click()
    await expectDataUnchanged(page)
  })

  test('RESET-R3: 按 Esc 仅关闭确认弹窗，数据不变', async ({ page }) => {
    await prepareCartAndOpenConsole(page)
    await page.keyboard.press('Escape')
    await expectDataUnchanged(page)
  })

  test('RESET-R3: 点击遮罩仅关闭确认弹窗，数据不变', async ({ page }) => {
    await prepareCartAndOpenConsole(page)
    // 最后一个 open overlay 属于确认弹窗；强制点击角落以模拟点击弹窗外遮罩。
    const overlay = page.locator('[data-state="open"][aria-hidden="true"]').last()
    await overlay.click({ force: true, position: { x: 5, y: 5 } })
    await expectDataUnchanged(page)
  })

  test('RESET-R4: 确认后执行原重置，关闭确认弹窗和控制台', async ({ page }) => {
    await prepareCartAndOpenConsole(page)
    await page.getByRole('button', { name: '确认重置' }).click()
    await expect(page.getByRole('heading', { name: resetTitle })).not.toBeVisible()
    await expect(page.getByRole('heading', { name: '演示控制台' })).not.toBeVisible()
    await expect(page.getByRole('button', { name: /A08/ }).first()).toBeVisible()
    await expect(page).toHaveURL(/#\/home$/)
    await expect(page.getByRole('button', { name: /A08/ }).last()).toBeVisible()
  })

  test('RESET-R5: 英文确认文案齐全', async ({ page }) => {
    await page.goto('/?preview=menu')
    await page.getByRole('button', { name: /切换语言/ }).click()
    await page.getByRole('button', { name: 'Demo Console' }).click()
    await page.getByRole('button', { name: 'Reset Demo' }).click()
    await expect(page.getByRole('heading', { name: 'Reset the demo?' })).toBeVisible()
    await expect(page.getByText('Tables, cart, orders and service records will be cleared. Language and elderly mode will be kept.')).toBeVisible()
    await expect(page.getByText('You will need to pick a table again.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Reset Demo', exact: true })).toBeVisible()
  })
})
