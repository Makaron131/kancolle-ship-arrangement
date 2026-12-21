import { expect, test } from '@playwright/test'

test.describe('图鉴验证页（仅本地 dev）', () => {
  test('渲染全部 337 张卡', async ({ page }) => {
    await page.goto('/?page=catalog')
    await expect(page.locator('.card')).toHaveCount(337)
    await expect(page.locator('.count')).toContainText('匹配 337 张卡 / 877 个形态')
  })

  test('搜索「赤城」并用下拉切换形态', async ({ page }) => {
    await page.goto('/?page=catalog')
    await page.getByLabel('搜索舰船').fill('赤城')

    await expect(page.locator('.card')).toHaveCount(1)
    await expect(page.locator('.name')).toHaveText('赤城')
    await expect(page.locator('.id')).toContainText('id 006')
    await expect(page.locator('.card select option')).toHaveCount(4)

    // 形态下拉切到第 4 个（赤城改二戊）
    await page.locator('.card select').selectOption('3')
    await expect(page.locator('.name')).toHaveText('赤城改二戊')
    await expect(page.locator('.id')).toContainText('id 409')
    await expect(page.locator('.card .banner')).toHaveAttribute('src', 'img/409.png')
  })

  test('类别树按 类别 -> 系别 -> 型号 展开', async ({ page }) => {
    await page.goto('/?page=catalog')
    await page.getByRole('button', { name: '类别树' }).click()

    await expect(page.locator('.tree details')).toHaveCount(22)
    const first = page.locator('.tree details').first()
    await expect(first.locator('summary')).toContainText('战舰(BB)（79）')
    await first.locator('summary').click()
    await expect(first.locator('.series')).toHaveCount(7)
    await expect(first.locator('.ship')).toHaveCount(79)
  })

  test('类别筛选走 URL 参数', async ({ page }) => {
    await page.goto('/?page=catalog&category=' + encodeURIComponent('战舰(BB)'))
    await expect(page.locator('.count')).toContainText('匹配 32 张卡 / 79 个形态')
    await expect(page.locator('.card')).toHaveCount(32)
  })
})
