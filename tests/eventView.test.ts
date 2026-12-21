import { describe, expect, it } from 'vitest'
import { findEvent, lockEvents, type LockEvent } from '../src/data/events'
import { boxesOf, excludesOf, freesOf, mapRowsOf } from '../src/lib/eventView'

const summer = findEvent('2015summer')
const autumn = findEvent('2015autumn')

describe('事件数据健全性', () => {
  it.each(lockEvents.map((e) => [e.name, e] as [string, LockEvent]))('%s 定义自洽', (_name, ev) => {
    // id 唯一
    expect(new Set(ev.tags.map((t) => t.id)).size).toBe(ev.tags.length)
    expect(new Set(ev.maps.map((m) => m.id)).size).toBe(ev.maps.length)
    expect(new Set(ev.maps.map((m) => m.label)).size).toBe(ev.maps.length)

    const tagIds = new Set(ev.tags.map((t) => t.id))
    for (const m of ev.maps) {
      if (m.lock.kind === 'lock') {
        expect(tagIds.has(m.lock.tag), `${m.label} 引用了不存在的贴条 ${m.lock.tag}`).toBe(true)
      } else if (m.lock.kind === 'exclude') {
        expect(m.lock.tags.length, `${m.label} 的排除条为空`).toBeGreaterThan(0)
        for (const t of m.lock.tags) expect(tagIds.has(t)).toBe(true)
      }
    }
    // 每个贴条至少被一个关卡用到
    for (const t of ev.tags) {
      expect(
        ev.maps.some((m) => m.lock.kind === 'lock' && m.lock.tag === t.id),
        `贴条 ${t.name} 没被用到`,
      ).toBe(true)
    }
  })
})

describe('boxesOf', () => {
  it('15 夏：4 个框，关卡按贴条归位', () => {
    const boxes = boxesOf(summer)
    expect(boxes.map((b) => b.label)).toEqual(['①', '②', '③', '④'])
    expect(boxes.map((b) => b.maps)).toEqual([['E1', 'E2'], ['E3', 'E6'], ['E4'], ['E5']])
  })

  it('15 秋：2 个框，E1-E3 共用 ①', () => {
    const boxes = boxesOf(autumn)
    expect(boxes.map((b) => b.label)).toEqual(['①', '②'])
    expect(boxes.map((b) => b.maps)).toEqual([['E1', 'E2', 'E3'], ['E4']])
  })
})

describe('excludesOf / freesOf', () => {
  it('15 夏 E7 是组合关，禁用 ④', () => {
    const ex = excludesOf(summer)
    expect(ex).toHaveLength(1)
    expect(ex[0].label).toBe('E7')
    expect(ex[0].exclude).toEqual(['d'])
    expect(ex[0].excludedLabels).toEqual(['④'])
  })

  it('15 秋 E5 是自由关', () => {
    expect(excludesOf(autumn)).toEqual([])
    expect(freesOf(autumn).map((f) => f.label)).toEqual(['E5'])
    expect(freesOf(summer)).toEqual([])
  })
})

describe('mapRowsOf', () => {
  it('锁船文案', () => {
    expect(mapRowsOf(summer).map((r) => r.lockText)).toEqual([
      '①',
      '①',
      '②',
      '③',
      '④',
      '②',
      '禁用 ④',
    ])
    expect(mapRowsOf(autumn).map((r) => r.lockText)).toEqual(['①', '①', '①', '②', '不锁'])
  })

  it('缺 name / fleet 时给空串，界面显示占位', () => {
    const row = mapRowsOf(summer)[0]
    expect(row.name).toBe('')
    expect(row.fleet).toBe('')
  })
})
