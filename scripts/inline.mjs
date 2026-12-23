// 把 dist/ 的 JS/CSS 内联进单个 index.html，产出 dist-single/（双击即可打开，file:// 也能跑）
// 用法: node scripts/inline.mjs   （先跑 vite build）
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()
const SRC = join(ROOT, 'dist')
const OUT = join(ROOT, 'dist-single')

if (!existsSync(join(SRC, 'index.html'))) {
  console.error('先执行 vite build 生成 dist/')
  process.exit(1)
}

let html = readFileSync(join(SRC, 'index.html'), 'utf-8')

html = html.replace(/<script[^>]*src="([^"]+)"[^>]*><\/script>/g, (_m, src) => {
  const js = readFileSync(join(SRC, src), 'utf-8').replace(/<\/script>/g, '<\\/script>')
  return `<script type="module">\n${js}\n</script>`
})

html = html.replace(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_m, href) => {
  const css = readFileSync(join(SRC, href), 'utf-8')
  return `<style>\n${css}\n</style>`
})

mkdirSync(OUT, { recursive: true })
writeFileSync(join(OUT, 'index.html'), html)
if (existsSync(join(SRC, 'img'))) cpSync(join(SRC, 'img'), join(OUT, 'img'), { recursive: true })
for (const f of ['favicon.png', 'apple-touch-icon.png']) {
  if (existsSync(join(SRC, f))) cpSync(join(SRC, f), join(OUT, f))
}

const size = (html.length / 1024).toFixed(0)
console.log(`dist-single/index.html 已生成（${size} KB 内联 + img/ 目录）`)
