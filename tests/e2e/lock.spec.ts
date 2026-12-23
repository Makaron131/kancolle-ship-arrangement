import { expect, type Page, test } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

interface RawMap {
  lock: { kind: string; tag?: string; extraTags?: string[] }
}
interface RawEvent {
  id: string
  time?: string
  name: string
  start?: string
  maps: RawMap[]
}

const evDir = join(process.cwd(), 'src/data/events')
const events: RawEvent[] = readdirSync(evDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(evDir, f), 'utf-8')) as RawEvent)
/** 默认选中的是最新（开始时间最晚）活动 */
const latest = events.reduce((a, b) => ((a.start ?? '') >= (b.start ?? '') ? a : b))
const latestBoxCount = new Set(
  latest.maps
    .filter((m) => m.lock.kind === 'lock')
    .flatMap((m) => [m.lock.tag, ...(m.lock.extraTags ?? [])]),
).size

const STORAGE_KEY = 'kc.lock.2015summer.v4'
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

/** 逐个点开类别（没有「全部展开」按钮了） */
async function expandAllCats(page: Page) {
  const cats = page.locator('.tnode.cat')
  const n = await cats.count()
  for (let i = 0; i < n; i++) {
    await cats.nth(i).click()
    await page.waitForTimeout(30)
  }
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
    await expect(page.locator('.lock-box')).toHaveCount(latestBoxCount) // 默认最新活动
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
    await page.goto('/?page=lock&event=2015summer')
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
  })

  test('全部折叠按钮：把展开的类别一次收起', async ({ page }) => {
    await expandAllCats(page)
    // 337 艘 + 4 条双形态条目（千岁/千代田/大鲸/U-511）
    await expect(page.locator('.tnode.ship')).toHaveCount(341)

    await page.getByRole('button', { name: '全部折叠' }).click()
    await expect(page.locator('.tnode.ship')).toHaveCount(0)
    await expect(page.locator('.tnode.cat')).toHaveCount(22)
  })

  test('列表滚动时面板头部（搜索/筛选/折叠）保持可见', async ({ page }) => {
    await expandAllCats(page)
    await page.locator('.lock-list-body').evaluate((el) => (el.scrollTop = 2000))

    await expect(page.getByLabel('搜索舰船')).toBeVisible()
    await expect(page.getByLabel('按系别筛选')).toBeVisible()
    await expect(page.getByLabel('按型号筛选')).toBeVisible()
    await expect(page.getByRole('button', { name: '全部折叠' })).toBeVisible()
    // 头部在面板内，不在全局工具栏里
    await expect(page.locator('.bar .lock-list-head')).toHaveCount(0)
  })

  test('搜索会自动裁剪并展开命中类别', async ({ page }) => {
    await page.getByLabel('搜索舰船').fill('赤城')

    await expect(page.locator('.tnode.cat')).toHaveCount(1)
    await expect(page.locator('.tnode.cat')).toContainText('正规空母(CV)')
    await expect(page.locator('.tnode.ship')).toHaveCount(1)
    await expect(page.locator('.tnode.ship')).toContainText('赤城型 · 日系')

    await page.getByLabel('搜索舰船').fill('')
    await expect(page.locator('.tnode.ship')).toHaveCount(0)
    await expect(page.locator('.tnode.cat')).toHaveCount(22)
  })

  test('按系别 / 型号筛选', async ({ page }) => {
    await page.getByLabel('按系别筛选').selectOption('德系')
    await expect(page.locator('.tnode.ship')).toHaveCount(7)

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

    // 默认形态 = 改二（forms 最后一条）
    await expect(box(page, 0).locator('.lock-form')).toHaveValue('341')
    await expect(box(page, 0).locator('.lock-item')).toHaveCount(1)
    await expect(box(page, 0).locator('.lock-item-name')).toHaveText('长门')
    await expect(page.locator('.lock-count').first()).toHaveText('1')
    await expect(page.locator('.lock-composite .chip')).toHaveText(['长门'])

    const saved = await page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY)
    expect(JSON.parse(saved!)).toEqual({
      初动作战: ['长门'],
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
    await expect(page.locator('.tnode.ship')).toHaveCount(7)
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
    const dialog = page.locator('.dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('确定清空 1 艘船的分配')
    await page.getByRole('button', { name: '取消' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(box(page, 0).locator('.lock-item')).toHaveCount(1)

    await page.getByRole('button', { name: '清空全部' }).click()
    await page.getByRole('button', { name: '确认清空' }).click()
    await expect(page.locator('.dialog')).toHaveCount(0)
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
    await expect(page.locator('.sub')).toContainText('2015秋 突入！海上运输作战')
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
          初动作战: ['赤城', '不存在的船'],
          机动部队: ['赤城'],
          挺身部队: [],
          西部方面: [],
        }),
      )
    }, STORAGE_KEY)
    await page.goto('/?page=lock&event=2015summer')

    await expect(page.locator('.sub')).toContainText('已忽略 2 条失效记录')
    await expect(box(page, 0).locator('.lock-item')).toHaveCount(1)
    await expect(box(page, 1).locator('.lock-item')).toHaveCount(0)
  })
})

test.describe('形态默认与记忆', () => {
  test('默认选最新形态，手动改过之后记住', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('__cleared')) {
        localStorage.clear()
        sessionStorage.setItem('__cleared', '1')
      }
    })
    await page.goto('/?page=lock&event=2015summer')

    await dragInto(page, '长门', 0)
    await expect(box(page, 0).locator('.lock-form')).toHaveValue('341') // 长门改二

    // 列表里的名字和头像也跟着当前形态走
    await page.getByLabel('搜索舰船').fill('长门')
    await expect(page.locator('.tnode.ship .tnode-label').first()).toHaveText('长门改二')
    await expect(page.locator('.tnode.ship img.banner').first()).toHaveAttribute('src', /341\.png$/)

    // 手动改成初始形态 → 记住
    await box(page, 0).locator('.lock-form').selectOption('001')
    await expect(box(page, 0).locator('.lock-form')).toHaveValue('001')
    await expect(page.locator('.tnode.ship .tnode-label').first()).toHaveText('长门')
    await expect(page.locator('.tnode.ship img.banner').first()).toHaveAttribute('src', /001\.png$/)
    const pref = await page.evaluate(() => localStorage.getItem('kc.formPref.v1'))
    expect(JSON.parse(pref!)).toEqual({ 长门: '001' })

    // 移除后再拖进来，用记住的形态
    await page.locator('.lock-x').first().click()
    await expect(box(page, 0).locator('.lock-item')).toHaveCount(0)
    await dragInto(page, '长门', 0)
    await expect(box(page, 0).locator('.lock-form')).toHaveValue('001')
  })
})

test.describe('形态偏好在活动之间共用', () => {
  test('15 夏改的形态，切到 2016 春照样生效', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('__cleared')) {
        localStorage.clear()
        sessionStorage.setItem('__cleared', '1')
      }
    })
    await page.goto('/?page=lock&event=2015summer')

    await dragInto(page, '长门', 0)
    await box(page, 0).locator('.lock-form').selectOption('001') // 手动改成初始形态

    await page.getByLabel('选择活动').selectOption('2016spring')
    await page.getByLabel('搜索舰船').fill('长门')
    await expect(page.locator('.tnode.ship .tnode-label').first()).toHaveText('长门')
  })
})

test.describe('双形态船', () => {
  test('千岁拆成两条 unit，可分别贴到不同框', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('__cleared')) {
        localStorage.clear()
        sessionStorage.setItem('__cleared', '1')
      }
    })
    await page.goto('/?page=lock&event=2015summer')
    await page.getByLabel('搜索舰船').fill('千岁')

    // 「千岁」还会命中同型的千代田，一共 4 条 unit
    const rows = page.locator('.tnode.ship')
    await expect(rows).toHaveCount(4)
    // 类别顺序：轻空母(CVL) 在前，水上机母舰(AV) 在后
    await expect(page.locator('.tnode.ship .tnode-label')).toHaveText([
      '千岁航改二',
      '千代田航改二',
      '千岁甲',
      '千代田甲',
    ])

    await box(page, 1).scrollIntoViewIfNeeded()
    await rows.nth(2).dragTo(box(page, 0)) // 千岁甲（水母）
    await rows.nth(0).dragTo(box(page, 1)) // 千岁航改二（轻母）

    await expect(box(page, 0).locator('.lock-item-name')).toHaveText('千岁')
    await expect(box(page, 1).locator('.lock-item-name')).toHaveText('千岁航')
    await expect(page.locator('.lock-composite .chip')).toHaveText(['千岁', '千岁航'])
  })
})

test.describe('省略文本的 tooltip', () => {
  test('长编成被省略时 hover 出全文，没省略就不出', async ({ page }) => {
    // 2016 春的 E1 编成很长，会被省略号截断
    await page.goto('/?page=lock&event=2016spring')
    const hint = page.locator('.lock-hint').first()
    await expect(hint).toBeVisible()
    await hint.hover()
    const tip = page.locator('.tooltip')
    await expect(tip).toBeVisible()
    await expect(tip).toContainText('①水打·重：一队 3BB + 2CA + 1CV')

    await page.mouse.move(0, 0)
    await expect(tip).toHaveCount(0)

    // 2015 夏的编成短，不会被截断 → 不给浮层
    await page.goto('/?page=lock&event=2015summer')
    const short = page.locator('.lock-hint').first()
    await short.hover()
    await expect(page.locator('.tooltip')).toHaveCount(0)
  })
})

test.describe('贴条框内按舰种分组', () => {
  test('同一框里有多类别时出现组标题，单类别不显示', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('__cleared')) {
        localStorage.clear()
        sessionStorage.setItem('__cleared', '1')
      }
    })
    await page.goto('/?page=lock&event=2015summer')

    await dragInto(page, '长门', 0)
    await expect(box(page, 0).locator('.lock-group-title')).toHaveCount(0)

    await dragInto(page, '赤城', 0)
    await dragInto(page, '岛风', 0)
    await expect(box(page, 0).locator('.lock-group')).toHaveCount(3)
    await expect(box(page, 0).locator('.lock-group-title')).toHaveText([
      '战舰(BB)1',
      '正规空母(CV)1',
      '驱逐舰(DD)1',
    ])
  })
})

test.describe('工具栏的船类汇总', () => {
  test('锁船区有船后显示各类数量', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('__cleared')) {
        localStorage.clear()
        sessionStorage.setItem('__cleared', '1')
      }
    })
    await page.goto('/?page=lock&event=2015summer')
    await expect(page.locator('.bar-cat')).toHaveCount(0)

    await dragInto(page, '长门', 0)
    await dragInto(page, '赤城', 0)
    await dragInto(page, '岛风', 0)
    await expect(page.locator('.bar-cat')).toHaveText([
      '战舰(BB) 1',
      '正规空母(CV) 1',
      '驱逐舰(DD) 1',
    ])
  })
})

test.describe('默认选中的活动', () => {
  test('无 querystring 且无上次选择时默认最新；有 event 参数按参数', async ({ page }) => {
    await page.addInitScript(() => localStorage.removeItem('kc.lock.lastEvent'))
    await page.goto('/?page=lock')
    await expect(page.getByLabel('选择活动')).toHaveValue(latest.id)
    await expect(page.locator('.sub')).toContainText(`${latest.time} ${latest.name}`)

    await page.goto('/?page=lock&event=2015summer')
    await expect(page.getByLabel('选择活动')).toHaveValue('2015summer')
    await expect(page.locator('.lock-box')).toHaveCount(4)
  })

  test('记住上次选择：之后无 querystring 时回到上次那个', async ({ page }) => {
    await page.goto('/?page=lock')
    await page.getByLabel('选择活动').selectOption('2016winter')
    await page.goto('/?page=lock')
    await expect(page.getByLabel('选择活动')).toHaveValue('2016winter')
  })
})

test.describe('切换形态不打断选船列表', () => {
  test('改了框里的形态，左边展开状态不被折叠', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('__cleared')) {
        localStorage.clear()
        sessionStorage.setItem('__cleared', '1')
      }
    })
    await page.goto('/?page=lock&event=2015summer')
    await dragInto(page, '长门', 0)
    await expect(page.locator('.tnode.cat')).toHaveCount(22) // 等搜索清空后的完整树回来
    await expandAllCats(page)
    await expect(page.locator('.tnode.ship')).toHaveCount(341)

    await box(page, 0).locator('.lock-form').selectOption('001')
    await expect(page.locator('.tnode.ship')).toHaveCount(341)
  })
})

test.describe('类别筛选与拼音搜索', () => {
  test('按类别筛选：只剩该类别', async ({ page }) => {
    await page.goto('/?page=lock&event=2015summer')
    await page.getByLabel('按类别筛选').selectOption('驱逐舰(DD)')
    await expect(page.locator('.tnode.cat')).toHaveCount(1)
    await expect(page.locator('.tnode.cat')).toContainText('驱逐舰(DD)')
    await expect(page.locator('.tnode.ship')).toHaveCount(133)
  })

  test('拼音搜索：全拼能搜到船', async ({ page }) => {
    await page.goto('/?page=lock&event=2015summer')
    await page.getByLabel('搜索舰船').fill('changmen')
    await expect(page.locator('.tnode.cat')).toHaveCount(1)
    await expect(page.locator('.tnode.ship').first()).toContainText('长门')
  })
})

test.describe('分享锁船图片', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('__cleared')) {
        localStorage.clear()
        sessionStorage.setItem('__cleared', '1')
      }
    })
    await page.goto('/?page=lock&event=2015summer')
  })

  test('没有分配时按钮禁用，分配后可用', async ({ page }) => {
    const btn = page.getByRole('button', { name: '导出图片' })
    await expect(btn).toBeDisabled()
    // 禁用态有可见差异（灰底 + not-allowed）
    const st = await btn.evaluate((el) => {
      const cs = getComputedStyle(el)
      return { cursor: cs.cursor, bg: cs.backgroundColor }
    })
    expect(st.cursor).toBe('not-allowed')
    expect(st.bg).not.toBe('rgb(255, 255, 255)')
    await dragInto(page, '长门', 0)
    await expect(page.getByRole('button', { name: '导出图片' })).toBeEnabled()
  })

  test('复制到剪贴板并提示', async ({ page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await dragInto(page, '长门', 0)
    await page.getByRole('button', { name: '导出图片' }).click()

    const msg = page.locator('.app-message')
    await expect(msg).toHaveText('已复制锁船信息为图片，可粘贴使用')
    await expect(page.locator('.share-modal')).toHaveCount(0)
    // 导出用的标题只在出图时的屏幕外副本里，页面上没有
    await expect(page.locator('.lock-boards-title')).toHaveCount(0)
    // 成功提示：绿色打勾图标，2 秒后自动消失
    await expect(msg).toHaveClass(/app-message-success/)
    await expect(msg.locator('.app-message-icon')).toBeVisible()
    await expect(msg).toHaveCount(0, { timeout: 3500 })
    const types = await page.evaluate(async () =>
      (await navigator.clipboard.read()).flatMap((i) => i.types),
    )
    expect(types).toContain('image/png')
  })

  test('生成期间按钮进入 loading 态（spinner + 禁用）', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator.clipboard, 'write', {
        value: () => new Promise((r) => setTimeout(r, 800)),
      })
    })
    await page.reload()
    await dragInto(page, '长门', 0)
    await page.getByRole('button', { name: '导出图片' }).click()

    await expect(page.locator('.btn .spinner')).toBeVisible()
    await expect(page.getByRole('button', { name: '导出图片' })).toBeDisabled()
    await expect(page.locator('.app-message')).toHaveText('已复制锁船信息为图片，可粘贴使用')
  })

  test('剪贴板写入失败时弹预览，可下载（不自动下载）', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator.clipboard, 'write', {
        value: () => Promise.reject(new Error('blocked')),
      })
    })
    await page.reload()
    await dragInto(page, '长门', 0)
    await page.getByRole('button', { name: '导出图片' }).click()

    await expect(page.locator('.share-modal img')).toBeVisible()
    await expect(page.locator('.share-modal a[download]')).toHaveAttribute(
      'download',
      '2015夏-锁船.png',
    )
    await page.getByRole('button', { name: '关闭' }).click()
    await expect(page.locator('.share-modal')).toHaveCount(0)
  })
})
