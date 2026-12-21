import { describe, expect, it } from 'vitest'
import { boxOfCard, compositeCards, sanitize, totalAssigned } from '../src/lib/lock'

const validCards = new Set(['赤城', '长门', '俾斯麦'])
const validForms = new Set(['006', '006a', '001', '171'])

describe('sanitize', () => {
  it('正常数据原样保留', () => {
    const raw = { a: [{ card: '赤城', form: '006a' }], b: [], c: [], d: [] }
    const { value, dropped } = sanitize(raw, ['a', 'b', 'c', 'd'], validCards, validForms)
    expect(value.a).toEqual([{ card: '赤城', form: '006a' }])
    expect(dropped).toBe(0)
  })

  it('丢掉未知框 / 未知船 / 未知形态 / 同船重复', () => {
    const raw = {
      a: [
        { card: '不存在的船', form: '006' },
        { card: '赤城', form: 'xxx' },
      ],
      b: [
        { card: '赤城', form: '006' },
        { card: '赤城', form: '006a' },
      ],
      zzz: [{ card: '长门', form: '001' }],
    }
    const { value, dropped } = sanitize(raw, ['a', 'b', 'c', 'd'], validCards, validForms)
    expect(value.a).toEqual([])
    expect(value.b).toEqual([{ card: '赤城', form: '006' }])
    expect(dropped).toBe(3)
    expect(Object.keys(value).sort()).toEqual(['a', 'b', 'c', 'd'])
  })

  it('空/坏数据不炸', () => {
    for (const raw of [null, undefined, 'x', 42, {}]) {
      const { value } = sanitize(raw, ['a', 'b'], validCards, validForms)
      expect(value).toEqual({ a: [], b: [] })
    }
  })
})

describe('boxOfCard / totalAssigned', () => {
  const a = { a: [{ card: '赤城', form: '006' }], b: [{ card: '长门', form: '001' }] }
  it('能查到船所在框', () => {
    expect(boxOfCard(a, '赤城')).toBe('a')
    expect(boxOfCard(a, '俾斯麦')).toBeNull()
  })
  it('计数', () => {
    expect(totalAssigned(a)).toBe(2)
  })
})

describe('compositeCards', () => {
  const a = {
    a: [{ card: '赤城', form: '006' }],
    b: [{ card: '长门', form: '001' }],
    c: [{ card: '俾斯麦', form: '171' }],
    d: [{ card: '赤城', form: '006' }], // 同一艘不可能出现在两个框，这里只测并集逻辑
  }

  it('E7 = 所有已贴条船 - E5 框', () => {
    const out = compositeCards(a, ['d'])
    expect(out.sort()).toEqual(['俾斯麦', '长门', '赤城'].sort())
  })

  it('exclude 为空时就是全部已贴条船', () => {
    expect(compositeCards(a, []).sort()).toEqual(['俾斯麦', '长门', '赤城'].sort())
  })

  it('没贴条时为空', () => {
    expect(compositeCards({}, ['d'])).toEqual([])
  })
})
