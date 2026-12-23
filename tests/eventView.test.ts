import { describe, expect, it } from 'vitest'
import { findEvent, lockEvents, type LockEvent } from '../src/data/events'
import { boxesOf, excludesOf, freesOf, mapRowsOf } from '../src/lib/eventView'

const summer = findEvent('2015summer')
const autumn = findEvent('2015autumn')

describe('事件数据健全性', () => {
  it.each(lockEvents.map((e) => [e.name, e] as [string, LockEvent]))('%s 定义自洽', (_name, ev) => {
    // id / label 唯一
    expect(new Set(ev.maps.map((m) => m.id)).size).toBe(ev.maps.length)
    expect(new Set(ev.maps.map((m) => m.label)).size).toBe(ev.maps.length)

    // 贴条只来自关卡数据：exclude 引用的贴条必须在某关的 lock 里真实出现过
    const lockTags = ev.maps
      .filter((m) => m.lock.kind === 'lock')
      .map((m) => (m.lock as { tag: string }).tag)
    for (const m of ev.maps) {
      if (m.lock.kind === 'exclude') {
        expect(m.lock.tags.length, `${m.label} 的排除条为空`).toBeGreaterThan(0)
        for (const t of m.lock.tags) {
          expect(lockTags, `${m.label} 引用了不存在的贴条 ${t}`).toContain(t)
        }
      }
    }
  })
})

describe('boxesOf', () => {
  it('15 夏：4 个框，关卡按贴条归位', () => {
    const boxes = boxesOf(summer)
    expect(boxes.map((b) => b.label)).toEqual(['初动作战', '机动部队', '挺身部队', '西部方面'])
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
    expect(ex[0].exclude).toEqual(['西部方面'])
    expect(ex[0].excludedLabels).toEqual(['西部方面'])
  })

  it('15 秋 E5 是自由关', () => {
    expect(excludesOf(autumn)).toEqual([])
    expect(freesOf(autumn).map((f) => f.label)).toEqual(['E5'])
    expect(freesOf(summer)).toEqual([])
  })
})

describe('2016 冬（礼号作战）', () => {
  const winter = findEvent('2016winter')

  it('无锁船：没有贴条框，3 关都是自由关', () => {
    expect(boxesOf(winter)).toEqual([])
    expect(excludesOf(winter)).toEqual([])
    expect(freesOf(winter).map((f) => f.label)).toEqual(['E1', 'E2', 'E3'])
  })

  it('反潜标记与依据', () => {
    const rows = mapRowsOf(winter)
    expect(rows.map((r) => r.aswText)).toEqual(['是', '否', '否'])
    expect(winter.maps[0].aswNote).toContain('潜水舰')
  })

  it('编成 / 配装要点 / 联合舰队', () => {
    const rows = mapRowsOf(winter)
    expect(rows[0].fleet).toBe('1BBV + 1CVL + CL/DD')
    expect(rows[1].fleet).toBe('3DD 1CL 2CA')
    expect(rows[2].fleet).toContain('2CAV + 4DD')
    expect(rows[2].fleetNote).toContain('运输桶')
    expect(rows.map((r) => r.combinedText)).toEqual(['单舰队', '单舰队', '联合舰队'])
  })
})

describe('2016 春（开设！基地航空队）', () => {
  const spring = findEvent('2016spring')

  it('贴条框按关卡顺序生成，E7 是自由关', () => {
    const boxes = boxesOf(spring)
    expect(boxes.map((b) => b.label)).toEqual(['贴条①', '贴条②', '贴条③', '贴条④'])
    expect(boxes.map((b) => b.maps)).toEqual([['E1', 'E4'], ['E2', 'E3'], ['E5'], ['E6']])
    expect(freesOf(spring).map((f) => f.label)).toEqual(['E7'])
  })

  it('联合舰队与反潜标记', () => {
    const rows = mapRowsOf(spring)
    expect(rows.map((r) => r.combinedText)).toEqual([
      '联合舰队',
      '单舰队',
      '联合舰队',
      '联合舰队',
      '单舰队',
      '联合舰队',
      '联合舰队',
    ])
    expect(rows.map((r) => r.aswText)).toEqual(['否', '否', '否', '否', '否', '否', '否'])
  })
})

describe('2016 夏（迎击！第二次马来海战）', () => {
  const summer = findEvent('2016summer')

  it('贴条框：贴条①②③ 各一段，E4 自由', () => {
    const boxes = boxesOf(summer)
    expect(boxes.map((b) => b.label)).toEqual(['贴条①', '贴条②', '贴条③'])
    expect(boxes.map((b) => b.maps)).toEqual([['E1'], ['E2'], ['E3']])
    expect(freesOf(summer).map((f) => f.label)).toEqual(['E4'])
  })

  it('联合舰队与反潜', () => {
    const rows = mapRowsOf(summer)
    expect(rows.map((r) => r.combinedText)).toEqual(['单舰队', '单舰队', '联合舰队', '联合舰队'])
    expect(rows.map((r) => r.aswText)).toEqual(['是', '否', '否', '否'])
    expect(rows.map((r) => r.difficulty)).toEqual(['☆x6', '☆x7', '☆x9', '☆x12'])
  })
})

describe('mapRowsOf', () => {
  it('锁船文案', () => {
    expect(mapRowsOf(summer).map((r) => r.lockText)).toEqual([
      '初动作战',
      '初动作战',
      '机动部队',
      '挺身部队',
      '西部方面',
      '机动部队',
      '禁用 西部方面',
    ])
    expect(mapRowsOf(autumn).map((r) => r.lockText)).toEqual(['①', '①', '①', '②', '不锁'])
  })

  it('缺 name / fleet 时给空串，界面显示占位（15 秋目前是占位数据）', () => {
    const row = mapRowsOf(autumn)[0]
    expect(row.name).toBe('')
    expect(row.fleet).toBe('')
    expect(row.combinedText).toBe('')
  })

  it('15 夏的编成 / 带路 / 难度都解析出来了', () => {
    const rows = mapRowsOf(summer)
    expect(rows.map((r) => r.combinedText)).toEqual([
      '单舰队',
      '联合舰队',
      '联合舰队',
      '单舰队',
      '单舰队',
      '联合舰队',
      '联合舰队',
    ])
    expect(rows[0].fleet).toBe('1CL 2DD 2BB 1CVL')
    expect(rows[0].route).toContain('菊月')
    expect(rows.map((r) => r.difficulty)).toEqual([
      '☆x7',
      '☆x9',
      '☆x12',
      '☆x13',
      '☆x13',
      '☆x14',
      '☆x15',
    ])
  })
})
