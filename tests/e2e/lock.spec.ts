import { expect, type Page, test } from '@playwright/test'

const STORAGE_KEY = 'kc.lock.2015summer.v2'
const leaf = (page: Page, ship: string) => page.locator('.tnode.ship', { hasText: ship }).first()
const box = (page: Page, i: number) => page.locator('.lock-box').nth(i)

// 关卡一览展开后贴条框会被推到视口外，先把目标滚进视口再拖（否则拖拽中滚动会打断 drag）
async function dragToBox(page: Page, ship: string, boxIndex: number) {
  const target = box(page, boxIndex)
  await target.scrollIntoViewIfNeeded()
  const l = leaf(page, ship)
  await expect(l).toBeVisible()
  await l.dragTo(target)
}

async function dragInto(page: Page, ship: string, boxIndex: number) {
  await page.getByLabel('搜索舰船').fill(ship)
  await dragToBox(page, ship, boxIndex)
  await page.getByLabel('搜索舰船').fill('')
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

  test('四个贴条框 + 默认全部折叠', async ({ page }) => {
    await expect(page.locator('.lock-label')).toHaveText([
      '初动作战',
      '机动部队',
      '挺身部队',
      '西部方面',
      'E7',
    ])
    await expect(page.locator('.lock-box .lock-maps')).toHaveText([
      'E1 · E2',
      'E3 · E6',
      'E4',
      'E5',
    ])
    await expect(page.locator('.lock-count')).toHaveText(['0', '0', '0', '0', '0'])
    await expect(page.locator('.lock-composite')).toContainText('还没有贴条')

    // 默认全部折叠：只有类别行，没有船
    await expect(page.locator('.tnode.cat')).toHaveCount(22)
    await expect(page.locator('.tnode.ship')).toHaveCount(0)
    await expect(page.locator('.count')).toContainText('列表 337 / 337 艘')
  })

  test('全部展开 / 全部收起（面板内切换按钮）', async ({ page }) => {
    await page.getByRole('button', { name: '全部展开' }).click()
    // 跨类别的船（大和 / 扶桑 / 千岁…）会在多个类别里各出现一次，所以船行数 > 337
    await expect(page.locator('.tnode.ship')).toHaveCount(372)

    await page.getByRole('button', { name: '全部收起' }).click()
    await expect(page.locator('.tnode.ship')).toHaveCount(0)
    await expect(page.locator('.tnode.cat')).toHaveCount(22)
    await expect(page.getByRole('button', { name: '全部展开' })).toBeVisible()
  })

  test('列表滚动时面板头部（搜索/筛选/展开）保持可见', async ({ page }) => {
    await page.getByRole('button', { name: '全部展开' }).click()
    await page.locator('.lock-list-body').evaluate((el) => (el.scrollTop = 2000))

    await expect(page.getByLabel('搜索舰船')).toBeVisible()
    await expect(page.getByLabel('按系别筛选')).toBeVisible()
    await expect(page.getByLabel('按型号筛选')).toBeVisible()
    await expect(page.getByRole('button', { name: '全部收起' })).toBeVisible()
    // 头部在面板内，不在全局工具栏里
    await expect(page.locator('.bar .lock-list-head')).toHaveCount(0)
  })

  test('搜索会自动裁剪并展开命中类别', async ({ page }) => {
    await page.getByLabel('搜索舰船').fill('赤城')

    await expect(page.locator('.tnode.cat')).toHaveCount(1)
    await expect(page.locator('.tnode.cat')).toContainText('正规空母(CV)')
    await expect(page.locator('.tnode.ship')).toHaveCount(1)
    await expect(page.locator('.tnode.ship')).toContainText('赤城型 · 日系')
    await expect(page.locator('.count')).toContainText('列表 1 / 337 艘')

    await page.getByLabel('搜索舰船').fill('')
    await expect(page.locator('.tnode.ship')).toHaveCount(0)
    await expect(page.locator('.tnode.cat')).toHaveCount(22)
  })

  test('按系别 / 型号筛选', async ({ page }) => {
    await page.getByLabel('按系别筛选').selectOption('德系')
    await expect(page.locator('.tnode.ship')).toHaveCount(6)
    await expect(page.locator('.count')).toContainText('列表 6 / 337 艘')

    await page.getByLabel('按系别筛选').selectOption('')
    await page.getByLabel('按型号筛选').selectOption('金刚型')
    await expect(page.locator('.tnode.ship')).toHaveCount(4)
    await expect(page.locator('.tnode.ship').first()).toContainText('金刚')

    await page.getByLabel('按型号筛选').selectOption('')
    await expect(page.locator('.tnode.ship')).toHaveCount(0)
    await expect(page.locator('.tnode.cat')).toHaveCount(22)
  })

  test('把「长门」拖进「初动作战」框：计数、置灰、写 localStorage', async ({ page }) => {
    await dragInto(page, '长门', 0)

    await expect(box(page, 0).locator('.lock-item')).toHaveCount(1)
    await expect(box(page, 0).locator('.lock-item-name')).toHaveText('长门')
    await expect(page.locator('.lock-count').first()).toHaveText('1')
    await expect(page.locator('.lock-composite .chip')).toHaveText(['长门'])

    const saved = await page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY)
    expect(JSON.parse(saved!)).toEqual({
      初动作战: [{ card: '长门', form: '001' }],
      机动部队: [],
      挺身部队: [],
      西部方面: [],
    })

    // 列表里已贴条的船置灰、标出所在框
    await page.getByLabel('搜索舰船').fill('长门')
    await expect(leaf(page, '长门')).toHaveClass(/locked/)
    await expect(leaf(page, '长门')).toHaveAttribute('draggable', 'false')
  })

  test('刷新后分配还在', async ({ page }) => {
    await dragInto(page, '长门', 0)
    await page.reload()

    await expect(box(page, 0).locator('.lock-item-name')).toHaveText('长门')
    await expect(page.locator('.lock-count').first()).toHaveText('1')
    await page.getByLabel('搜索舰船').fill('长门')
    await expect(leaf(page, '长门')).toHaveClass(/locked/)
  })

  test('E7 汇总排除 ④ 的船，其余保留', async ({ page }) => {
    await dragInto(page, '长门', 0) // ①
    await dragInto(page, '赤城', 1) // ②
    await dragInto(page, '俾斯麦', 3) // ④

    const e7 = page.locator('.lock-composite')
    await expect(e7).toContainText('− 西部方面 的船')
    await expect(e7.locator('.chip')).toHaveText(['长门', '赤城'])
    await expect(e7.locator('.chip', { hasText: '俾斯麦' })).toHaveCount(0)
  })

  test('筛选有值时箭头变叉，点了恢复全部', async ({ page }) => {
    await page.getByLabel('按系别筛选').selectOption('德系')
    await expect(page.locator('.tnode.ship')).toHaveCount(6)
    await expect(page.getByRole('button', { name: '清除系别筛选' })).toBeVisible()

    await page.getByRole('button', { name: '清除系别筛选' }).click()
    await expect(page.getByLabel('按系别筛选')).toHaveValue('')
    await expect(page.locator('.tnode.ship')).toHaveCount(0)
    await expect(page.locator('.tnode.cat')).toHaveCount(22)

    await page.getByLabel('按型号筛选').selectOption('金刚型')
    await expect(page.locator('.tnode.ship')).toHaveCount(4)
    await page.getByRole('button', { name: '清除型号筛选' }).click()
    await expect(page.getByLabel('按型号筛选')).toHaveValue('')
    await expect(page.locator('.tnode.ship')).toHaveCount(0)
  })

  test('已贴条的船不可再拖，移除后才能换框', async ({ page }) => {
    await dragInto(page, '长门', 0)
    await page.getByLabel('搜索舰船').fill('长门')
    await expect(leaf(page, '长门')).toHaveAttribute('draggable', 'false')

    await page.locator('.lock-x').first().click()
    await expect(box(page, 0).locator('.lock-item')).toHaveCount(0)
    await expect(leaf(page, '长门')).toHaveAttribute('draggable', 'true')

    await dragToBox(page, '长门', 2)
    await expect(box(page, 2).locator('.lock-item-name')).toHaveText('长门')
  })

  test('清空全部需要二次确认', async ({ page }) => {
    await dragInto(page, '长门', 0)

    await page.getByRole('button', { name: '清空全部' }).click()
    await expect(page.locator('.confirm-text')).toContainText('确定清空 1 艘船的分配')
    await page.getByRole('button', { name: '取消' }).click()
    await expect(box(page, 0).locator('.lock-item')).toHaveCount(1)

    await page.getByRole('button', { name: '清空全部' }).click()
    await page.getByRole('button', { name: '确认清空' }).click()
    await expect(box(page, 0).locator('.lock-item')).toHaveCount(0)
    await expect(page.getByRole('button', { name: '清空全部' })).toBeVisible()
  })

  test('关卡一览默认展开，列出推荐编成与锁船情况', async ({ page }) => {
    await expect(page.locator('.map-table tbody tr')).toHaveCount(7)
    await expect(page.locator('.map-table tbody tr').first()).toContainText('E1')
    await expect(page.locator('.map-table tbody tr').first()).toContainText('初动作战')
    await expect(page.locator('.map-table tbody tr').first()).toContainText('1CL 2DD 2BB 1CVL')
    await expect(page.locator('.map-table tbody tr').first()).toContainText('菊月')
    await expect(page.locator('.map-table tbody tr').last()).toContainText('禁用 西部方面')
    await page.getByRole('button', { name: '收起关卡一览' }).click()
    await expect(page.locator('.map-table')).toHaveCount(0)
    await page.getByRole('button', { name: '关卡一览' }).click()
    await expect(page.locator('.map-table tbody tr')).toHaveCount(7)
  })

  test('切换活动：框数与自由关跟着变，分配各自独立', async ({ page }) => {
    await dragInto(page, '长门', 0) // 15 夏的 ① 框
    await expect(page.locator('.lock-item')).toHaveCount(1)

    await page.getByLabel('选择活动').selectOption('2015autumn')
    await expect(page.locator('.sub')).toContainText('2015 年秋活')
    await expect(page.locator('.lock-box')).toHaveCount(2)
    await expect(page.locator('.lock-box .lock-maps')).toHaveText(['E1 · E2 · E3', 'E4'])
    await expect(page.locator('.lock-composite')).toContainText('不锁船：所有船都可以上')
    await expect(page.locator('.lock-item')).toHaveCount(0)
    await expect(page).toHaveURL(/event=2015autumn/)

    await dragInto(page, '赤城', 1) // 秋活 ② 框
    await expect(page.locator('.lock-item-name')).toHaveText('赤城')

    await page.getByLabel('选择活动').selectOption('2015summer')
    await expect(page.locator('.lock-box')).toHaveCount(4)
    await expect(page.locator('.lock-item-name')).toHaveText('长门')
  })

  test('无锁船活动：显示「本活动没有锁船机制」提示，关卡表有反潜列', async ({ page }) => {
    await page.getByLabel('选择活动').selectOption('2016winter')
    await expect(page.locator('.lock-box')).toHaveCount(0)
    await expect(page.locator('.lock-boards')).toContainText('本活动没有锁船机制')

    await expect(page.locator('.map-table tbody tr')).toHaveCount(3)
    await expect(page.locator('.map-table thead')).toContainText('反潜')
    const rows = page.locator('.map-table tbody tr')
    await expect(rows.nth(0)).toContainText('是')
    await expect(rows.nth(2)).toContainText('否')
    await expect(rows.nth(2)).toContainText('运输桶')
  })

  test('localStorage 里的失效记录被丢弃并提示', async ({ page }) => {
    await page.addInitScript((k) => {
      localStorage.setItem(
        k,
        JSON.stringify({
          初动作战: [
            { card: '赤城', form: '006' },
            { card: '不存在的船', form: '999' },
          ],
          机动部队: [{ card: '赤城', form: '006' }],
          挺身部队: [],
          西部方面: [],
        }),
      )
    }, STORAGE_KEY)
    await page.goto('/?page=lock')

    await expect(page.locator('.sub')).toContainText('已忽略 2 条失效记录')
    await expect(box(page, 0).locator('.lock-item')).toHaveCount(1)
    await expect(box(page, 1).locator('.lock-item')).toHaveCount(0)
  })
})
