import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { shipData } from '../src/generated/shipData'
import type { KCData } from '../src/types'

const ROOT = join(import.meta.dirname, '..')
const json = JSON.parse(readFileSync(join(ROOT, 'data.json'), 'utf-8')) as KCData
const forms = json.cards.flatMap((c) => c.forms)

describe('data.json', () => {
  it('与 src/generated/shipData.ts 一致（同一次生成）', () => {
    expect(shipData).toEqual(json)
  })

  it('规模没有意外缩水', () => {
    expect(json.stats.categories).toBe(23)
    expect(json.stats.classes).toBeGreaterThanOrEqual(130)
    expect(json.stats.cards).toBeGreaterThanOrEqual(330)
    expect(json.stats.forms).toBeGreaterThanOrEqual(850)
  })

  it('stats 与实际数组一致', () => {
    expect(json.stats).toEqual({
      categories: json.categories.length,
      classes: new Set(json.categories.flatMap((c) => c.classes.map((k) => k.name))).size,
      forms: forms.length,
      cards: json.cards.length,
    })
  })

  it('形态字段齐全，id 唯一', () => {
    const ids = new Set<string>()
    for (const f of forms) {
      for (const k of ['id', 'no', 'name', 'category', 'series', 'class', 'wikiPage'] as const) {
        expect(f[k], `${f.name} 缺 ${k}`).toBeTruthy()
      }
      expect(ids.has(f.id), `id 重复: ${f.id}`).toBe(false)
      ids.add(f.id)
    }
  })

  it('每个形态的类别/型号都能在类别树里找到', () => {
    const index = new Map(
      json.categories.map((c) => [c.name, new Set(c.classes.map((k) => k.name))]),
    )
    for (const f of forms) {
      expect(index.get(f.category), `未知类别 ${f.category}`).toBeDefined()
      expect(
        index.get(f.category)!.has(f.class),
        `${f.id} 的型号 ${f.class} 不属于 ${f.category}`,
      ).toBe(true)
    }
  })

  it('图片文件存在（缺头像的形态除外）', () => {
    const missing = forms.filter((f) => !f.img).map((f) => f.name)
    expect(missing.sort()).toEqual(['雾舰榛名', '雾舰高雄', '雾舰伊欧娜'].sort())
    for (const f of forms) {
      if (!f.img) continue
      expect(existsSync(join(ROOT, 'public', f.img)), `缺文件 ${f.img}`).toBe(true)
    }
  })

  it('卡片形态按图鉴号有序', () => {
    for (const c of json.cards) {
      const nums = c.forms.map((f) => Number(f.no))
      expect([...nums].sort((a, b) => a - b)).toEqual(nums)
    }
  })
})
