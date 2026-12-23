import { describe, expect, it } from 'vitest'
import { buildShipTree, cardSearchText } from '../src/lib/shipTree'
import { buildUnits } from '../src/lib/units'
import { shipData } from '../src/generated/shipData'
import type { Card, CategoryNode } from '../src/types'

function form(p: Partial<Card['forms'][number]> = {}) {
  return {
    id: '001',
    no: '001',
    name: '长门',
    category: '战舰(BB)',
    rawCategory: '战舰(BB)',
    series: '日系',
    class: '长门型',
    wikiPage: '长门',
    banner: null,
    img: null,
    ...p,
  }
}

const categories: CategoryNode[] = [
  {
    name: '战舰(BB)',
    code: 'BB',
    anchor: '战舰(BB)',
    classes: [
      { name: '长门型', series: '日系' },
      { name: '大和型', series: '日系' },
      { name: '俾斯麦级', series: '德系' },
    ],
  },
  {
    name: '航空战舰(BBV)',
    code: 'BBV',
    anchor: '航空战舰(BBV)',
    classes: [{ name: '大和型', series: '日系' }],
  },
]

const cards: Card[] = [
  { card: '长门', forms: [form()] },
  {
    card: '俾斯麦',
    forms: [
      form({
        id: '171',
        no: '171',
        name: '俾斯麦',
        class: '俾斯麦级',
        series: '德系',
        wikiPage: '俾斯麦',
      }),
    ],
  },
  {
    card: '大和',
    forms: [
      form({ id: '131', no: '131', name: '大和', class: '大和型', wikiPage: '大和' }),
      form({
        id: '516',
        no: '516',
        name: '大和改二重',
        category: '航空战舰(BBV)',
        class: '大和型',
        wikiPage: '大和',
      }),
    ],
  },
]

const units = buildUnits(cards)

describe('buildShipTree', () => {
  it('两级：类别 -> 船，型号与系别只作展示', () => {
    const { tree, matched } = buildShipTree(categories, units)
    expect(matched).toBe(3)
    const bb = tree.find((c) => c.name === '战舰(BB)')!
    expect(bb.ships.map((s) => s.card.card)).toEqual(['长门', '俾斯麦'])
    expect(bb.ships[0].class).toBe('长门型')
    expect(bb.ships[0].series).toBe('日系')
  })

  it('一艘船只出现一次，按当前形态所在类别归组：大和默认改二重 → 只在 BBV', () => {
    const { tree } = buildShipTree(categories, units)
    const bbv = tree.find((c) => c.name === '航空战舰(BBV)')!
    expect(bbv.ships).toHaveLength(1)
    expect(bbv.ships[0].card.card).toBe('大和')
    expect(bbv.ships[0].form.name).toBe('大和改二重')
    const bb = tree.find((c) => c.name === '战舰(BB)')!
    expect(bb.ships.map((s) => s.card.card)).not.toContain('大和')
  })

  it('搜索裁剪到命中的类别', () => {
    const { tree, matched } = buildShipTree(categories, units, { query: '大和' })
    expect(matched).toBe(1)
    expect(tree.map((c) => c.name)).toEqual(['航空战舰(BBV)'])
    expect(tree[0].ships.map((s) => s.card.card)).toEqual(['大和'])
  })

  it('按系别 / 型号筛选', () => {
    expect(
      buildShipTree(categories, units, { series: '德系' }).tree[0].ships.map((s) => s.card.card),
    ).toEqual(['俾斯麦'])
    expect(buildShipTree(categories, units, { class: '大和型' }).tree.map((c) => c.name)).toEqual([
      '航空战舰(BBV)',
    ])
    expect(
      buildShipTree(categories, units, { class: '长门型' }).tree[0].ships.map((s) => s.card.card),
    ).toEqual(['长门'])
    expect(buildShipTree(categories, units, { series: '德系', class: '长门型' }).tree).toEqual([])
  })

  it('无命中返回空树', () => {
    expect(buildShipTree(categories, units, { query: '不存在的船' })).toEqual({
      tree: [],
      matched: 0,
    })
  })
})

describe('真实数据', () => {
  const allUnits = buildUnits(shipData.cards)

  it('22 个类别都能在树里出现，卡数 337', () => {
    const { tree, matched } = buildShipTree(shipData.categories, allUnits)
    expect(matched).toBe(shipData.stats.cards)
    expect(tree).toHaveLength(shipData.stats.categories)
  })

  it('叶子数 = 337 艘 + 4 条双形态条目，且按图鉴号排序', () => {
    const tree = buildShipTree(shipData.categories, allUnits).tree
    const leaves = tree.reduce((n, c) => n + c.ships.length, 0)
    expect(leaves).toBe(shipData.stats.cards + 4)
    // 按 unit 的最低图鉴号排序（不随当前形态变化而跳动）
    const keys = tree[0].ships.map((s) => Math.min(...s.unit.forms.map((f) => Number(f.no))))
    expect([...keys].sort((a, b) => a - b)).toEqual(keys)
  })

  it('双形态的船拆成两条 unit', () => {
    const tree = buildShipTree(shipData.categories, allUnits).tree
    const leaves = tree.flatMap((c) => c.ships.map((s) => `${c.name}|${s.unit.key}`))
    expect(leaves).toContain('水上机母舰(AV)|千岁')
    expect(leaves).toContain('轻空母(CVL)|千岁#千岁航')
    expect(leaves).toContain('潜水母舰(AS)|大鲸')
    expect(leaves).toContain('护卫空母(CVE)|大鲸#龙凤')
  })

  it('按型号筛选后只剩该型号所在的类别', () => {
    const { tree } = buildShipTree(shipData.categories, allUnits, { class: '赤城型' })
    expect(tree.map((c) => c.name)).toEqual(['正规空母(CV)'])
    expect(tree[0].ships.map((s) => s.card.card)).toEqual(['赤城'])
  })

  it('可搜索文本含船名与图鉴号', () => {
    const akagi = shipData.cards.find((c) => c.card === '赤城')!
    const text = cardSearchText(akagi)
    expect(text).toContain('赤城')
    expect(text).toContain('409')
  })

  it('可搜索文本含拼音（全拼 + 首字母）', () => {
    const nagato = shipData.cards.find((c) => c.card === '长门')!
    const text = cardSearchText(nagato)
    expect(text).toContain('changmen')
    expect(text).toContain('cm')
  })

  it('拼音搜索：全拼、首字母、带空格都能命中', () => {
    for (const q of ['changmen', 'chang men', 'cm']) {
      const { matched } = buildShipTree(shipData.categories, allUnits, { query: q })
      expect(matched, q).toBeGreaterThan(0)
    }
    const { tree } = buildShipTree(shipData.categories, allUnits, { query: 'changmen' })
    expect(tree.flatMap((c) => c.ships.map((s) => s.card.card))).toContain('长门')
  })

  it('按类别筛选只保留该类别', () => {
    const { tree } = buildShipTree(shipData.categories, allUnits, { category: '驱逐舰(DD)' })
    expect(tree.map((c) => c.name)).toEqual(['驱逐舰(DD)'])
    expect(tree[0].ships).toHaveLength(133)
  })
})

describe('当前形态', () => {
  const allUnits = buildUnits(shipData.cards)

  it('没有偏好时显示 unit 的最后一条形态（默认形态）', () => {
    const tree = buildShipTree(shipData.categories, allUnits).tree
    const bb = tree.find((c) => c.name === '战舰(BB)')!
    expect(bb.ships.find((s) => s.card.card === '长门')!.form.name).toBe('长门改二')
  })

  it('偏好变了，展示形态和所归的类别都跟着变', () => {
    const pref = (unit: string) => (unit === '长门' ? '001' : undefined)
    const tree = buildShipTree(shipData.categories, allUnits, {}, pref).tree
    const bb = tree.find((c) => c.name === '战舰(BB)')!
    expect(bb.ships.find((s) => s.card.card === '长门')!.form.name).toBe('长门')

    // 扶桑默认是 改二补(BBV)，改成初始(026, BB) 就会回到 BB 组
    const pref2 = (unit: string) => (unit === '扶桑' ? '026' : undefined)
    const tree2 = buildShipTree(shipData.categories, allUnits, {}, pref2).tree
    const bb2 = tree2.find((c) => c.name === '战舰(BB)')!
    expect(bb2.ships.find((s) => s.card.card === '扶桑')!.form.name).toBe('扶桑')
    const bbv2 = tree2.find((c) => c.name === '航空战舰(BBV)')!
    expect(bbv2.ships.find((s) => s.card.card === '扶桑')).toBeUndefined()
  })
})
