import { describe, expect, it } from 'vitest'
import { findEvent, lockEvents, type LockEvent } from '../src/data/events'
import { boxesOf, excludesOf, freesOf, lockTagsOf, mapRowsOf } from '../src/lib/eventView'

const summer = findEvent('2015summer')
const autumn = findEvent('2015autumn')

describe('事件数据健全性', () => {
  it.each(lockEvents.map((e) => [e.name, e] as [string, LockEvent]))('%s 定义自洽', (_name, ev) => {
    // id / label 唯一
    expect(new Set(ev.maps.map((m) => m.id)).size).toBe(ev.maps.length)
    expect(new Set(ev.maps.map((m) => m.label)).size).toBe(ev.maps.length)

    // 贴条只来自关卡数据：exclude 引用的贴条必须在某关的 lock 里真实出现过
    const lockTags = ev.maps.flatMap((m) => lockTagsOf(m))
    for (const m of ev.maps) {
      if (m.lock.kind === 'lock' && m.lock.extraTags) {
        expect(m.lock.extraTags, `${m.label} extraTags 重复`).not.toContain(m.lock.tag)
        expect(new Set(m.lock.extraTags).size, `${m.label} extraTags 有重复`).toBe(
          m.lock.extraTags.length,
        )
      }
    }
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

  it('15 秋：2 个框，E1-E3 共用「输送作战」', () => {
    const boxes = boxesOf(autumn)
    expect(boxes.map((b) => b.label)).toEqual(['输送作战', '派遣作战'])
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

describe('2015 秋（突入！海上运输作战）', () => {
  const autumn = findEvent('2015autumn')

  it('贴条框：输送作战 / 派遣作战 两段，E5 自由', () => {
    const boxes = boxesOf(autumn)
    expect(boxes.map((b) => b.label)).toEqual(['输送作战', '派遣作战'])
    expect(boxes.map((b) => b.maps)).toEqual([['E1', 'E2', 'E3'], ['E4']])
    expect(freesOf(autumn).map((f) => f.label)).toEqual(['E5'])
  })

  it('联合舰队、反潜与难度', () => {
    const rows = mapRowsOf(autumn)
    expect(rows.map((r) => r.combinedText)).toEqual([
      '联合舰队',
      '单舰队',
      '联合舰队',
      '联合舰队',
      '单舰队',
    ])
    expect(rows.map((r) => r.aswText)).toEqual(['', '', '', '是', ''])
    expect(rows.map((r) => r.difficulty)).toEqual(['☆x6', '☆x8', '☆x9', '☆x12', '☆x14'])
  })
})

describe('2016 秋（发令！「舰队作战第三法」）', () => {
  const autumn = findEvent('2016autumn')

  it('贴条框：输送部队 / 迎击部队 / 增派部队 / 决战部队', () => {
    const boxes = boxesOf(autumn)
    expect(boxes.map((b) => b.label)).toEqual(['输送部队', '迎击部队', '增派部队', '决战部队'])
    expect(boxes.map((b) => b.maps)).toEqual([['E1'], ['E2', 'E3'], ['E4'], ['E5']])
    expect(freesOf(autumn)).toEqual([])
  })

  it('联合舰队、反潜与难度', () => {
    const rows = mapRowsOf(autumn)
    expect(rows.map((r) => r.combinedText)).toEqual([
      '单舰队',
      '单舰队',
      '联合舰队',
      '单舰队',
      '联合舰队',
    ])
    expect(rows.map((r) => r.aswText)).toEqual(['是', '', '', '', ''])
    expect(rows.map((r) => r.difficulty)).toEqual(['☆x7', '☆x9', '☆x11', '☆x12', '☆x14'])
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

describe('2017 年四场活动', () => {
  it('2017 冬：2 段贴条（E1/E3 同一段）', () => {
    const ev = findEvent('2017winter')
    expect(boxesOf(ev).map((b) => b.label)).toEqual(['作战部队', '海上护卫部队'])
    expect(boxesOf(ev).map((b) => b.maps)).toEqual([['E1', 'E3'], ['E2']])
    expect(freesOf(ev)).toEqual([])
  })

  it('2017 春：4 段贴条 + E5 自由', () => {
    const ev = findEvent('2017spring')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      '第五舰队先遣队',
      '千岛方面根据地队',
      '联合部队',
      '反登陆部队',
    ])
    expect(freesOf(ev).map((f) => f.label)).toEqual(['E5'])
  })

  it('2017 夏：5 段贴条 + E7 自由', () => {
    const ev = findEvent('2017summer')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      '前路警戒队',
      '西方作战部队',
      '红海派遣舰队',
      '第一特务舰队',
      '第二特务舰队',
    ])
    expect(boxesOf(ev).map((b) => b.maps)).toEqual([['E1'], ['E2', 'E3'], ['E4'], ['E5'], ['E6']])
    expect(freesOf(ev).map((f) => f.label)).toEqual(['E7'])
  })

  it('2017 秋：2 段贴条 + E4 不锁', () => {
    const ev = findEvent('2017autumn')
    expect(boxesOf(ev).map((b) => b.label)).toEqual(['游击部队', '主力部队'])
    expect(boxesOf(ev).map((b) => b.maps)).toEqual([['E1', 'E2'], ['E3']])
    expect(freesOf(ev).map((f) => f.label)).toEqual(['E4'])
  })
})

describe('2018 冬 / 2019 冬 / 2019 春（含一关两贴条）', () => {
  it('2018 冬：5 个框，E2/E4 同时属于西村与栗田，E6 志摩+栗田，E7 不锁', () => {
    const ev = findEvent('2018winter')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      '警戒部队',
      '西村舰队',
      '栗田舰队',
      '小沢舰队',
      '志摩舰队',
    ])
    expect(boxesOf(ev).map((b) => b.maps)).toEqual([
      ['E1'],
      ['E2', 'E4'],
      ['E2', 'E4', 'E6'],
      ['E3'],
      ['E5', 'E6'],
    ])
    expect(freesOf(ev).map((f) => f.label)).toEqual(['E7'])
    expect(mapRowsOf(ev)[1].lockText).toBe('西村舰队 / 栗田舰队')
  })

  it('2019 冬：E2 贴拉保尔舰队 / 联合舰队 两条', () => {
    const ev = findEvent('2019winter')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      '鼠运输部队',
      '拉保尔舰队',
      '联合舰队',
      '布因派遣队',
    ])
    expect(boxesOf(ev).map((b) => b.maps)).toEqual([['E1'], ['E2'], ['E2'], ['E3']])
  })

  it('2019 春：5 图 6 贴条，E4 机动部队 / 攻略部队', () => {
    const ev = findEvent('2019spring')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      '第百四战队',
      '第二舰队',
      '北方部队',
      '机动部队',
      '攻略部队',
      'ハワイ派遣部队',
    ])
    expect(boxesOf(ev)[3].maps).toEqual(['E4'])
    expect(boxesOf(ev)[4].maps).toEqual(['E4'])
  })
})

describe('2019 夏 / 2019 秋', () => {
  it('2019 夏：3 段贴条，各一关', () => {
    const ev = findEvent('2019summer')
    expect(boxesOf(ev).map((b) => b.label)).toEqual(['欧洲防卫舰队', '联合舰队', '地中海舰队'])
    expect(boxesOf(ev).map((b) => b.maps)).toEqual([['E1'], ['E2'], ['E3']])
    expect(freesOf(ev)).toEqual([])
  })

  it('2019 秋：6 段贴条，各一关', () => {
    const ev = findEvent('2019autumn')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      '攻略护卫队',
      '空袭部队',
      '兰印部队',
      '马来部队',
      '哨戒部队',
      '决战部队',
    ])
    expect(boxesOf(ev).map((b) => b.maps)).toEqual([['E1'], ['E2'], ['E3'], ['E4'], ['E5'], ['E6']])
  })
})

describe('2020 三场', () => {
  it('2020 迷你：一图、无贴条（不锁）', () => {
    const ev = findEvent('2020mini')
    expect(boxesOf(ev)).toEqual([])
    expect(freesOf(ev).map((f) => f.label)).toEqual(['E1'])
  })

  it('2020 梅雨夏：E7 一图三锁', () => {
    const ev = findEvent('2020rainysummer')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      '千島方面部隊',
      '沖縄方面部隊',
      '第二遊撃部隊',
      '小笠原方面部隊',
      '南東方面部隊',
      '第二艦隊',
      '機動部隊前衛',
      '機動部隊',
      '前進部隊',
    ])
    expect(
      boxesOf(ev)
        .slice(6)
        .map((b) => b.maps),
    ).toEqual([['E7'], ['E7'], ['E7']])
  })

  it('2020 秋冬：4 段贴条，各一关', () => {
    const ev = findEvent('2020autumnwinter')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      '地中海艦隊',
      '護衛R部隊',
      'PQ17船團',
      '南西方面艦隊',
    ])
    expect(boxesOf(ev).map((b) => b.maps)).toEqual([['E1'], ['E2'], ['E3'], ['E4']])
  })
})

describe('2021 三场（多贴条共用）', () => {
  it('2021 春：5 图 9 贴条，共享贴条各出框', () => {
    const ev = findEvent('2021spring')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      '第三十一艦隊',
      '第三艦隊',
      '第六艦隊',
      '連合艦隊',
      '二水戰',
      '第八艦隊',
      '遊撃部隊',
      '輸送部隊',
      '第二艦隊',
    ])
    expect(boxesOf(ev).find((b) => b.label === '二水戰')?.maps).toEqual(['E3', 'E5'])
    expect(boxesOf(ev).find((b) => b.label === '第二艦隊')?.maps).toEqual(['E4', 'E5'])
  })

  it('2021 夏：3 图 7 贴条', () => {
    const ev = findEvent('2021summer')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      '第一特务舰队',
      '地中海舰队',
      '第二特务舰队',
      'H Force',
      'X Force',
      '第10潜水战队',
      'Z Force',
    ])
    expect(boxesOf(ev).find((b) => b.label === 'H Force')?.maps).toEqual(['E2', 'E3'])
  })

  it('2021 秋：4 贴条', () => {
    const ev = findEvent('2021autumn')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      '第百四战队',
      'Hi船团',
      '横须贺防备队',
      '联合舰队',
    ])
    expect(boxesOf(ev).map((b) => b.maps)).toEqual([['E1'], ['E2'], ['E3'], ['E3']])
  })
})

describe('2022 冬（5 图 8 贴条）', () => {
  it('8 个框，联合舰队被 E3/E5 共用', () => {
    const ev = findEvent('2022winter')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      '西南方面舰队',
      '第三十一战队',
      '联合舰队',
      '输送部队',
      'Shima船团护卫',
      '第十六战队',
      '游击部队',
      '决战舰队',
    ])
    expect(boxesOf(ev).find((b) => b.label === '联合舰队')?.maps).toEqual(['E3', 'E5'])
    expect(boxesOf(ev).find((b) => b.label === '西南方面舰队')?.maps).toEqual(['E1', 'E2', 'E4'])
  })
})

describe('2022 春夏（5 图 10 贴条）', () => {
  it('10 个框，第二舰队被 E4/E5 共用', () => {
    const ev = findEvent('2022springsummer')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      'R方面防卫部队',
      '进出第一阵',
      '进出第二阵',
      '方面护卫队',
      '机动部队',
      '吴防备战队',
      '第二舰队',
      '机动部队别动队',
      '佐世保配备舰队',
      '联合救援舰队',
    ])
    expect(boxesOf(ev).find((b) => b.label === '第二舰队')?.maps).toEqual(['E4', 'E5'])
    expect(boxesOf(ev).find((b) => b.label === 'R方面防卫部队')?.maps).toEqual(['E1', 'E3'])
  })
})

describe('2023 早春（6 图 8 贴条，E6 六条混编）', () => {
  it('8 个框，E6 含 6 条贴条', () => {
    const ev = findEvent('2023earlyspring')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      '横須賀防備戦隊',
      '第二水雷戦隊',
      '支援連合艦隊',
      '連合艦隊',
      '空母機動部隊',
      '伊号作戦部隊',
      '逆上陸部隊',
      '決戦連合艦隊',
    ])
    expect(boxesOf(ev).find((b) => b.label === '第二水雷戦隊')?.maps).toEqual([
      'E2',
      'E3',
      'E5',
      'E6',
    ])
    expect(mapRowsOf(ev)[5].lockText.split(' / ').length).toBe(6)
  })
})

describe('2022 夏初秋（火炬作战，8 个贴条）', () => {
  it('8 个框，地中海联合舰队 / 火炬作战派遣部队 被两关共用', () => {
    const ev = findEvent('2022summerearlyautumn')
    expect(boxesOf(ev).map((b) => b.label)).toEqual([
      '前路扫讨部队',
      '远征侦察部队',
      '地中海联合舰队',
      '火炬作战英军部队',
      '火炬作战派遣部队',
      '东方任务部队',
      '西方先遣部队',
      '西方任务决战部队',
    ])
    expect(boxesOf(ev).find((b) => b.label === '地中海联合舰队')?.maps).toEqual(['E3', 'E5'])
    expect(boxesOf(ev).find((b) => b.label === '火炬作战派遣部队')?.maps).toEqual(['E4', 'E6'])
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
    expect(mapRowsOf(autumn).map((r) => r.lockText)).toEqual([
      '输送作战',
      '输送作战',
      '输送作战',
      '派遣作战',
      '不锁',
    ])
  })

  it('缺 name / fleet / combined 时给空串，界面显示占位', () => {
    const bare: LockEvent = {
      id: 'x',
      name: 'x',
      maps: [{ id: 'E-1', label: 'E1', lock: { kind: 'free' } }],
    }
    const row = mapRowsOf(bare)[0]
    expect(row.name).toBe('')
    expect(row.fleet).toBe('')
    expect(row.combinedText).toBe('')
    expect(row.aswText).toBe('')
    expect(row.difficulty).toBe('')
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
