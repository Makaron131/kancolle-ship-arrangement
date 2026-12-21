import { describe, expect, it } from 'vitest'
import { buildShipTree, cardSearchText } from '../src/lib/shipTree'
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

describe('buildShipTree', () => {
  it('两级：类别 -> 船，型号与系别只作展示', () => {
    const { tree, matched } = buildShipTree(categories, cards)
    expect(matched).toBe(3)
    const bb = tree.find((c) => c.name === '战舰(BB)')!
    expect(bb.ships.map((s) => s.card.card)).toEqual(['长门', '大和', '俾斯麦'])
    expect(bb.ships[0].class).toBe('长门型')
    expect(bb.ships[0].series).toBe('日系')
  })

  it('跨类别的船在两边都出现，各用该类别下的形态', () => {
    const { tree } = buildShipTree(categories, cards)
    const bbv = tree.find((c) => c.name === '航空战舰(BBV)')!
    expect(bbv.ships).toHaveLength(1)
    expect(bbv.ships[0].card.card).toBe('大和')
    expect(bbv.ships[0].form.name).toBe('大和改二重')
  })

  it('搜索裁剪到命中的类别', () => {
    const { tree, matched } = buildShipTree(categories, cards, { query: '大和' })
    expect(matched).toBe(1)
    expect(tree.map((c) => c.name)).toEqual(['战舰(BB)', '航空战舰(BBV)'])
    expect(tree[0].ships.map((s) => s.card.card)).toEqual(['大和'])
  })

  it('按系别 / 型号筛选', () => {
    expect(
      buildShipTree(categories, cards, { series: '德系' }).tree[0].ships.map((s) => s.card.card),
    ).toEqual(['俾斯麦'])
    expect(buildShipTree(categories, cards, { class: '大和型' }).tree.map((c) => c.name)).toEqual([
      '战舰(BB)',
      '航空战舰(BBV)',
    ])
    expect(
      buildShipTree(categories, cards, { class: '长门型' }).tree[0].ships.map((s) => s.card.card),
    ).toEqual(['长门'])
    expect(buildShipTree(categories, cards, { series: '德系', class: '长门型' }).tree).toEqual([])
  })

  it('无命中返回空树', () => {
    expect(buildShipTree(categories, cards, { query: '不存在的船' })).toEqual({
      tree: [],
      matched: 0,
    })
  })
})

describe('真实数据', () => {
  it('22 个类别都能在树里出现，卡数 337', () => {
    const { tree, matched } = buildShipTree(shipData.categories, shipData.cards)
    expect(matched).toBe(shipData.stats.cards)
    expect(tree).toHaveLength(shipData.stats.categories)
  })

  it('叶子数大于卡数（跨类别的船重复出现），且按图鉴号排序', () => {
    const tree = buildShipTree(shipData.categories, shipData.cards).tree
    const leaves = tree.reduce((n, c) => n + c.ships.length, 0)
    expect(leaves).toBe(372)
    expect(leaves).toBeGreaterThan(shipData.stats.cards)
    const ids = tree[0].ships.map((s) => Number(s.form.no))
    expect([...ids].sort((a, b) => a - b)).toEqual(ids)
  })

  it('按型号筛选后只剩该型号所在的类别', () => {
    const { tree } = buildShipTree(shipData.categories, shipData.cards, { class: '赤城型' })
    expect(tree.map((c) => c.name)).toEqual(['正规空母(CV)'])
    expect(tree[0].ships.map((s) => s.card.card)).toEqual(['赤城'])
  })

  it('可搜索文本含船名与图鉴号', () => {
    const akagi = shipData.cards.find((c) => c.card === '赤城')!
    const text = cardSearchText(akagi)
    expect(text).toContain('赤城')
    expect(text).toContain('409')
  })
})
