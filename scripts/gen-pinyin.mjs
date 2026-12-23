// 生成 src/generated/pinyin.ts：给每张卡的可搜文本补上拼音（全拼 + 首字母）
// 由 scripts/build.py 在生成 shipData.ts 之后调用；--check 只比对不写文件
import { readFileSync, writeFileSync } from 'node:fs'
import { pinyin } from 'pinyin-pro'

const ROOT = new URL('..', import.meta.url)
const data = JSON.parse(readFileSync(new URL('data.json', ROOT), 'utf8'))

/** 一个词的两串拼音：全拼 changmen + 首字母 cm */
function pinyinOf(word) {
  const full = pinyin(word, { toneType: 'none', type: 'array' }).join('')
  const initials = pinyin(word, { pattern: 'first', toneType: 'none', type: 'array' }).join('')
  return `${full} ${initials}`.toLowerCase()
}

const index = {}
for (const card of data.cards) {
  const words = new Set([card.card])
  for (const f of card.forms) {
    words.add(f.name)
    words.add(f.class)
    words.add(f.series)
    words.add(f.category)
  }
  index[card.card] = [...words].map(pinyinOf).join(' ')
}

const content = `// 由 scripts/gen-pinyin.mjs 自动生成，请勿手改
export const cardPinyin: Record<string, string> = ${JSON.stringify(index, null, 2)}
`

const target = new URL('src/generated/pinyin.ts', ROOT)
if (process.argv.includes('--check')) {
  let current = ''
  try {
    current = readFileSync(target, 'utf8')
  } catch {
    /* 文件不存在也算不一致 */
  }
  if (current !== content) {
    console.error(
      '拼音表已过期：请跑 python3 scripts/build.py（或 node scripts/gen-pinyin.mjs）重新生成',
    )
    process.exit(1)
  }
  console.log('拼音表一致性检查通过')
} else {
  writeFileSync(target, content)
  console.log(`已生成 src/generated/pinyin.ts（${Object.keys(index).length} 张卡）`)
}
