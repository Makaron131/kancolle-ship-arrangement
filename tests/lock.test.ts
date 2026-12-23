import { describe, expect, it } from 'vitest'
import { boxOfUnit, compositeUnits, sanitize, totalAssigned } from '../src/lib/lock'
import {
  buildUnits,
  countUnitsByCategory,
  defaultFormOfUnit,
  groupUnitsByCategory,
} from '../src/lib/units'
import { shipData } from '../src/generated/shipData'

const validCards = new Set(['赤城', '长门', '俾斯麦'])

describe('sanitize', () => {
  it('正常数据原样保留', () => {
    const raw = { a: ['赤城'], b: [], c: [], d: [] }
    const { value, dropped } = sanitize(raw, ['a', 'b', 'c', 'd'], validCards)
    expect(value.a).toEqual(['赤城'])
    expect(dropped).toBe(0)
  })

  it('丢掉未知框 / 未知船 / 同船重复 / 非字符串', () => {
    const raw = {
      a: ['不存在的船', { card: '赤城', form: '006' }],
      b: ['赤城', '赤城'],
      zzz: ['长门'],
    }
    const { value, dropped } = sanitize(raw, ['a', 'b', 'c', 'd'], validCards)
    expect(value.a).toEqual([])
    expect(value.b).toEqual(['赤城'])
    expect(dropped).toBe(3)
    expect(Object.keys(value).sort()).toEqual(['a', 'b', 'c', 'd'])
  })

  it('空/坏数据不炸', () => {
    for (const raw of [null, undefined, 'x', 42, {}]) {
      const { value } = sanitize(raw, ['a', 'b'], validCards)
      expect(value).toEqual({ a: [], b: [] })
    }
  })
})

describe('boxOfUnit / totalAssigned', () => {
  const a = { a: ['赤城'], b: ['长门'] }
  it('能查到 unit 所在框', () => {
    expect(boxOfUnit(a, '赤城')).toBe('a')
    expect(boxOfUnit(a, '俾斯麦')).toBeNull()
  })
  it('计数', () => {
    expect(totalAssigned(a)).toBe(2)
  })
})

describe('compositeUnits', () => {
  const a = {
    a: ['赤城'],
    b: ['长门'],
    c: ['俾斯麦'],
    d: ['赤城'], // 同一艘不可能出现在两个框，这里只测并集逻辑
  }

  it('E7 = 所有已贴条船 - E5 框', () => {
    const out = compositeUnits(a, ['d'])
    expect(out.sort()).toEqual(['俾斯麦', '长门', '赤城'].sort())
  })

  it('exclude 为空时就是全部已贴条船', () => {
    expect(compositeUnits(a, []).sort()).toEqual(['俾斯麦', '长门', '赤城'].sort())
  })

  it('没贴条时为空', () => {
    expect(compositeUnits({}, ['d'])).toEqual([])
  })
})

describe('buildUnits / defaultFormOfUnit', () => {
  const units = buildUnits(shipData.cards)
  const byKey = new Map(units.map((u) => [u.key, u]))

  it('普通船 1 个 unit，4 艘双形态船各 2 个', () => {
    expect(units).toHaveLength(shipData.stats.cards + 4)
    expect(byKey.get('千岁#千岁航')?.label).toBe('千岁航')
    expect(byKey.get('大鲸#龙凤')?.forms.map((f) => f.name)).toEqual([
      '龙凤',
      '龙凤改',
      '龙凤改二戊',
      '龙凤改二',
    ])
    expect(byKey.get('U-511#吕500')?.forms.map((f) => f.name)).toEqual(['吕500'])
  })

  it('默认形态 = 该 unit 的最后一条形态', () => {
    expect(defaultFormOfUnit(byKey.get('长门')!)?.name).toBe('长门改二')
    expect(defaultFormOfUnit(byKey.get('北上')!)?.name).toBe('北上改三')
    expect(defaultFormOfUnit(byKey.get('俾斯麦')!)?.name).toBe('俾斯麦 drei')
    expect(defaultFormOfUnit(byKey.get('千岁')!)?.name).toBe('千岁甲')
    expect(defaultFormOfUnit(byKey.get('千岁#千岁航')!)?.name).toBe('千岁航改二')
    for (const u of units) expect(defaultFormOfUnit(u)?.id).toBe(u.forms[u.forms.length - 1].id)
  })
})

describe('groupUnitsByCategory', () => {
  const units = buildUnits(shipData.cards)
  const byKey = new Map(units.map((u) => [u.key, u]))
  const categoryOf = (k: string) => defaultFormOfUnit(byKey.get(k)!)?.category
  const order = shipData.categories.map((c) => c.name)

  it('按当前形态的类别分组，类别按数据顺序，组内按图鉴号', () => {
    const g = groupUnitsByCategory(['岛风', '赤城', '长门', '陆奥'], byKey, categoryOf, order)
    expect(g.map((x) => x.category)).toEqual(['战舰(BB)', '正规空母(CV)', '驱逐舰(DD)'])
    expect(g[0].items).toEqual(['长门', '陆奥'])
    expect(g[2].items).toEqual(['岛风'])
  })

  it('只有一个类别时不加组标题', () => {
    expect(groupUnitsByCategory(['长门', '陆奥'], byKey, categoryOf, order)).toEqual([
      { category: '', items: ['长门', '陆奥'] },
    ])
  })

  it('空框返回空数组', () => {
    expect(groupUnitsByCategory([], byKey, categoryOf, order)).toEqual([
      { category: '', items: [] },
    ])
  })
})

describe('countUnitsByCategory', () => {
  const units = buildUnits(shipData.cards)
  const byKey = new Map(units.map((u) => [u.key, u]))
  const categoryOf = (k: string) => defaultFormOfUnit(byKey.get(k)!)?.category
  const order = shipData.categories.map((c) => c.name)

  it('按类别顺序统计，只返回有数据的类别', () => {
    const rows = countUnitsByCategory(['岛风', '长门', '陆奥', '赤城'], byKey && categoryOf, order)
    expect(rows).toEqual([
      { category: '战舰(BB)', count: 2 },
      { category: '正规空母(CV)', count: 1 },
      { category: '驱逐舰(DD)', count: 1 },
    ])
  })

  it('空数组返回空', () => {
    expect(countUnitsByCategory([], categoryOf, order)).toEqual([])
  })
})
