import { describe, expect, it, vi } from 'vitest'
import { EMPTY_FILTER, debounce, filterCards, matchForm } from '../src/lib/filter'
import { buildTree } from '../src/lib/tree'
import type { Card, CategoryNode, Form } from '../src/types'

function form(p: Partial<Form> = {}): Form {
  return {
    id: '001',
    no: '001',
    name: '长门',
    category: '战舰(BB)',
    rawCategory: '战舰(BB)',
    series: '日系',
    class: '长门型',
    wikiPage: '长门',
    banner: 'KanMusu001HDBanner.png',
    img: 'img/001.png',
    ...p,
  }
}

const cards: Card[] = [
  { card: '长门', forms: [form(), form({ id: '001a', name: '长门改' })] },
  {
    card: '赤城',
    forms: [
      form({
        id: '006',
        no: '006',
        name: '赤城',
        category: '正规空母(CV)',
        class: '赤城型',
        wikiPage: '赤城',
      }),
      form({
        id: '006a',
        no: '006',
        name: '赤城改',
        category: '正规空母(CV)',
        class: '赤城型',
        wikiPage: '赤城',
      }),
    ],
  },
  {
    card: '俾斯麦',
    forms: [form({ id: '171', no: '171', name: '俾斯麦', series: '德系', class: '俾斯麦级' })],
  },
]

describe('matchForm', () => {
  it('空筛选命中所有', () => {
    expect(matchForm(form(), EMPTY_FILTER)).toBe(true)
  })

  it('按名字 / 图鉴号 / 型号 / 原船页 搜', () => {
    expect(matchForm(form(), { ...EMPTY_FILTER, text: '长门' })).toBe(true)
    expect(matchForm(form(), { ...EMPTY_FILTER, text: '001' })).toBe(true)
    expect(matchForm(form(), { ...EMPTY_FILTER, text: '长门型' })).toBe(true)
    expect(matchForm(form(), { ...EMPTY_FILTER, text: 'あ' })).toBe(false)
  })

  it('类别 / 系别 / 型号 精确筛', () => {
    const f = form()
    expect(matchForm(f, { ...EMPTY_FILTER, category: '战舰(BB)' })).toBe(true)
    expect(matchForm(f, { ...EMPTY_FILTER, category: '驱逐舰(DD)' })).toBe(false)
    expect(matchForm(f, { ...EMPTY_FILTER, series: '德系' })).toBe(false)
    expect(matchForm(f, { ...EMPTY_FILTER, cls: '长门型' })).toBe(true)
  })

  it('搜索大小写不敏感', () => {
    const f = form({ name: '光荣(Glorious)', wikiPage: '光荣(Glorious)' })
    expect(matchForm(f, { ...EMPTY_FILTER, text: 'glorious' })).toBe(true)
  })
})

describe('filterCards', () => {
  it('返回命中的卡片与形态下标', () => {
    const r = filterCards(cards, { ...EMPTY_FILTER, text: '赤城' })
    expect(r).toHaveLength(1)
    expect(r[0].card.card).toBe('赤城')
    expect(r[0].hits).toEqual([0, 1])
  })

  it('只命中部分形态时下标正确', () => {
    const r = filterCards(cards, { ...EMPTY_FILTER, text: '长门改' })
    expect(r).toHaveLength(1)
    expect(r[0].hits).toEqual([1])
  })

  it('无结果返回空数组', () => {
    expect(filterCards(cards, { ...EMPTY_FILTER, text: '不存在的船' })).toEqual([])
  })
})

describe('buildTree', () => {
  const categories: CategoryNode[] = [
    {
      name: '战舰(BB)',
      code: 'BB',
      anchor: '战舰(BB)',
      classes: [{ name: '长门型', series: '日系' }],
    },
    {
      name: '正规空母(CV)',
      code: 'CV',
      anchor: '正规空母(CV)',
      classes: [{ name: '赤城型', series: '日系' }],
    },
  ]

  it('按 类别 -> 系别 -> 型号 归组', () => {
    const keep = new Set(['001', '006'])
    const t = buildTree(categories, cards, keep)
    expect(t.map((c) => c.name)).toEqual(['战舰(BB)', '正规空母(CV)'])
    expect(t[0].series[0].name).toBe('日系')
    expect(t[0].series[0].classes[0].forms.map((f) => f.name)).toEqual(['长门'])
    expect(t[1].total).toBe(1)
  })

  it('全部被过滤掉时返回空', () => {
    expect(buildTree(categories, cards, new Set())).toEqual([])
  })
})

describe('debounce', () => {
  it('150ms 内多次调用只执行一次', () => {
    vi.useFakeTimers()
    const fn = vi.fn()
    const d = debounce(fn, 150)
    d('a')
    d('b')
    vi.advanceTimersByTime(100)
    expect(fn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(60)
    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledWith('b')
    vi.useRealTimers()
  })
})
