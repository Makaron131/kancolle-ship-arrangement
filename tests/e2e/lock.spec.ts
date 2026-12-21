import { expect, type Page, test } from '@playwright/test'

const STORAGE_KEY = 'kc.lock.2015summer.v1'
const SHIP = (name: string) => `.ship-row:has(.ship-row-name:text-is("${name}"))`

async function dragInto(page: Page, ship: string, boxIndex: number) {
  await page.locator(SHIP(ship)).dragTo(page.locator('.lock-box').nth(boxIndex))
}

test.describe('锁船规划页（生产构建）', () => {
  test('生产构建里没有图鉴验证页签，page=catalog 也进不去', async ({ page }) => {
    await page.goto('/?page=catalog')
    await expect(page.locator('.tabs')).toHaveCount(0)
    await expect(page.locator('.lock-box')).toHaveCount(4)
    await expect(page.locator('.card')).toHaveCount(0)
  })

  test.beforeEach(async ({ page }) => {
    // 每个用例开头清一次 localStorage（reload 时不再清，否则测不出持久化）
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('__cleared')) {
        localStorage.clear()
        sessionStorage.setItem('__cleared', '1')
      }
    })
    await page.goto('/?page=lock')
  })

  test('四个贴条框 + 空列表状态', async ({ page }) => {
    await expect(page.locator('.lock-label')).toHaveText([
      '① E1·E2',
      '② E3·E6',
      '③ E4',
      '④ E5',
      'E7',
    ])
    await expect(page.locator('.ship-row')).toHaveCount(337)
    await expect(page.locator('.lock-count')).toHaveText(['0', '0', '0', '0', '0'])
    await expect(page.locator('.lock-composite')).toContainText('还没有贴条')
  })

  test('把「长门」拖进 ① 框：计数、置灰、写 localStorage', async ({ page }) => {
    await dragInto(page, '长门', 0)

    const box = page.locator('.lock-box').first()
    await expect(box.locator('.lock-item')).toHaveCount(1)
    await expect(box.locator('.lock-item-name')).toHaveText('长门')
    await expect(page.locator('.lock-count').first()).toHaveText('1')
    await expect(page.locator(SHIP('长门'))).toHaveClass(/locked/)
    await expect(page.locator('.lock-composite .chip')).toHaveText(['长门'])

    const saved = await page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY)
    expect(JSON.parse(saved!)).toEqual({ a: [{ card: '长门', form: '001' }], b: [], c: [], d: [] })
  })

  test('刷新后分配还在', async ({ page }) => {
    await dragInto(page, '长门', 0)
    await page.reload()

    await expect(page.locator('.lock-box').first().locator('.lock-item-name')).toHaveText('长门')
    await expect(page.locator('.lock-count').first()).toHaveText('1')
    await expect(page.locator(SHIP('长门'))).toHaveClass(/locked/)
  })

  test('E7 汇总排除 ④ 的船，其余保留', async ({ page }) => {
    await dragInto(page, '长门', 0) // ①
    await dragInto(page, '赤城', 1) // ②
    await dragInto(page, '俾斯麦', 3) // ④

    const e7 = page.locator('.lock-composite')
    await expect(e7).toContainText('不能用 ④ E5 的船')
    await expect(e7.locator('.chip')).toHaveText(['长门', '赤城'])
    await expect(e7.locator('.chip', { hasText: '俾斯麦' })).toHaveCount(0)
  })

  test('同一艘船拖到另一个框会从原框移走', async ({ page }) => {
    await dragInto(page, '长门', 0)
    await expect(page.locator('.lock-box').first().locator('.lock-item')).toHaveCount(1)

    // 已贴条的船在列表里不可再拖（draggable=false），所以只能先从框里移除再拖
    await expect(page.locator(SHIP('长门'))).toHaveAttribute('draggable', 'false')
    await page.locator('.lock-x').first().click()
    await expect(page.locator('.lock-box').first().locator('.lock-item')).toHaveCount(0)
    await dragInto(page, '长门', 2)
    await expect(page.locator('.lock-box').nth(2).locator('.lock-item-name')).toHaveText('长门')
  })

  test('localStorage 里的失效记录被丢弃并提示', async ({ page }) => {
    await page.addInitScript((k) => {
      localStorage.setItem(
        k,
        JSON.stringify({
          a: [{ card: '赤城', form: '006' }, { card: '不存在的船', form: '999' }],
          b: [{ card: '赤城', form: '006' }],
          c: [],
          d: [],
        }),
      )
    }, STORAGE_KEY)
    await page.goto('/?page=lock')

    await expect(page.locator('.sub')).toContainText('已忽略 2 条失效记录')
    await expect(page.locator('.lock-box').first().locator('.lock-item')).toHaveCount(1)
    await expect(page.locator('.lock-box').nth(1).locator('.lock-item')).toHaveCount(0)
  })
})
