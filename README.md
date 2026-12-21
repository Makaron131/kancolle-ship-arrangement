# 舰娘图鉴数据验证页

从[舰娘百科 · 舰娘类别](https://zh.kcwiki.cn/wiki/%E8%88%B0%E5%A8%98%E7%B1%BB%E5%88%AB)提取的三层分类数据（类别 / 系别 / 型号）+ 每个图鉴形态，配一个 Vue 3 单页做手工核对。

规模：22 类别 · 140 型号 · 337 张卡 · 877 个形态 · 874 张 160×40 头像（`巡洋战舰(BC)` 已按玩家口径并入 `战舰(BB)`）。

## 两个页面

- **锁船规划**：线上页面（`?page=lock`，也是默认页）。
- **图鉴验证**：只在本地 `pnpm dev` 可见（`?page=catalog`），生产构建里连代码都不打进去，页签也不会出现。

## 页面怎么用

- **搜索**：名字 / 图鉴号 / 型号 / 系别 / 原船页都能搜（`赤城`、`006a`、`glorious`），150ms 防抖。
- **筛选**：类别 / 系别 / 型号三个下拉，可叠加。
- **卡片**：一张卡 = 一艘船，卡片上的下拉切换形态（赤城 / 赤城改 / 赤城改二 / 赤城改二戊），切换后头像与 类别 / 系别 / 型号 同步变化。
- **类别树**：按 类别 → 系别 → 型号 展开，核对三层归属。
- **URL 参数**：筛选状态写进地址栏（`?text=赤城&category=…&view=tree`），刷新或分享链接可还原。
- **键盘**：`/` 聚焦搜索框，`Esc` 清空，`↑` `↓` 在卡片间移动。

## 锁船规划（`?page=lock`）

顶部页签切到「锁船规划」，MVP 用硬编码的 15 夏 4 段锁船规则（`src/data/events.ts`）：

- 左：舰娘列表（可搜索、按类别/系别/型号筛、可勾「只看未分配」），行可拖拽。
- 右：4 个贴条框 `① E1·E2`、`② E3·E6`、`③ E4`、`④ E5`，把船拖进框即可；框内可换形态、可 × 移除。
- 船只能在一个框：拖到别的框自动从原框移走；列表里已贴条的船置灰、标出所在框。
- 底部 `E7` 汇总区只读：可用船 = 所有已贴条船 − `④`。
- 分配存 localStorage（`kc.lock.2015summer.v1`），刷新/重开浏览器都还原；读到失效记录（船或形态已不存在）会丢弃并在页头提示。
- 拖的单位是「船」（卡片），不是形态 —— 锁船按船算，改/改二不算另一艘船；框里存的每条是 `{card, form}`，形态只影响显示与选用的立绘。

## 常用命令

```bash
pnpm install
pnpm dev            # 本地开发（Vite）
pnpm build          # vue-tsc 类型检查 + 打包到 dist/
pnpm build:single   # 额外产出 dist-single/index.html（JS/CSS 内联，双击即可打开）
pnpm test           # Vitest（单测）
pnpm test:e2e       # Playwright E2E（首次先跑 pnpm exec playwright install chromium）
pnpm verify         # 本地自查全套：数据校验 → lint → 类型 → 单测 → 构建 → E2E
pnpm lint           # ESLint

python3 scripts/build.py            # 重新抓数据 + 补齐缺失头像
python3 scripts/build.py --no-images  # 只刷数据，不动图片
python3 scripts/build.py --offline --no-images --allow-shrink  # 有意让数量变少（如类别合并）时
python3 scripts/build.py --offline    # 用 scripts/cache 的 wiki 快照离线复算
python3 scripts/build.py --offline --no-images --check   # 只校验并与已提交的 data.json 比对
```

## 目录

```
index.html               Vite 入口
src/
  App.vue                状态编排（筛选、视图、URL 同步、键盘）
  components/            StatsBar / SearchBar / FilterBar / ShipCard / CategoryTree / EmptyState
  lib/filter.ts          匹配与过滤（纯函数，可测）
  lib/tree.ts            类别 -> 系别 -> 型号 树
  lib/urlState.ts        URL 参数读写
  types.ts               KCData / Card / Form / CategoryNode 等类型
  generated/shipData.ts  由 build.py 生成的数据模块（勿手改）
data.json                同一份数据的纯 JSON（脚本与测试用）
public/img/              874 张 160×40 头像
scripts/build.py         抓取 + 校验 + 生成
scripts/inline.mjs       单文件版打包
scripts/cache/           wiki 原始快照（离线复算 / CI 用）
tests/                   data.test.ts（数据契约）、filter.test.ts（过滤）、lock.test.ts（锁船逻辑）
tests/e2e/               Playwright：catalog.spec.ts、lock.spec.ts
.github/workflows/ci.yml 校验 + 自动部署 Pages
```

## 活动数据（`src/data/events.ts`）

```ts
interface LockEvent {
  id: string // 也是 localStorage 命名空间：kc.lock.<id>.v1
  name: string
  tags: LockTag[] // 贴条定义（界面按顺序出框）
  maps: EventMap[] // 关卡：推荐编成 + 锁船情况
}
// 关卡的 lock：
//   { kind: 'lock', tag }      出击贴条，只能用这批船
//   { kind: 'free' }           不锁船，全部船可用（15 秋 E5）
//   { kind: 'exclude', tags }  不锁船，但禁用这些条的船（15 夏 E7）
```

贴条框、组合关、自由关、关卡一览表都是从 `tags` / `maps` 推导出来的（见 `src/lib/eventView.ts`），现在手写了 15 夏 / 15 秋两个活动，之后可换成 wiki 抓取生成。

## 数据结构

```jsonc
{
  "source": { "page": "…", "nav": "…", "generatedAt": "2026-12-21 10:20:00" },
  "stats": { "categories": 23, "classes": 140, "forms": 877, "cards": 337 },
  "categories": [
    {
      "name": "正规空母(CV)",
      "code": "CV",
      "anchor": "正规空母(CV)",
      "classes": [{ "name": "赤城型", "series": "日系" }],
    },
  ],
  "cards": [
    {
      "card": "赤城", // 卡片 = wiki 原船页
      "forms": [
        {
          "id": "006a", // 形态主键 = KanMusu 文件名里的 id
          "no": "006", // 图鉴号
          "name": "赤城改", // 中文名
          "category": "正规空母(CV)",
          "series": "日系",
          "class": "赤城型",
          "wikiPage": "赤城",
          "banner": "KanMusu006aHDBanner.png",
          "img": "img/006a.png",
        },
      ],
    },
  ],
}
```

类别 / 系别 / 型号记在**形态**上（大和改二 是 BC、大和改二重 是 BBV）；卡片只是分组键。

## 数据怎么来的

- 类别、型号、船：`舰娘类别` 页 wikitext，按 `==标题==` 切块、表格「图行 + 名字行」同列对齐取 id 与名。
- 系别：只存在于 `Template:舰娘导航`，从它渲染 HTML 的 navbox 层级（类别组 → 系 → 型）读。
- **类别合并**：wiki 按历史舰种把金刚型等放在「巡洋战舰(BC)」，玩家口径里都是战舰(BB)，所以生成时按 `CATEGORY_MERGE` 把 BC 并入 BB（形态的 `rawCategory` 保留原值）；`海防战舰(CD)`、`海雾舰队` 不参与合并。改这类结构时用 `python3 scripts/build.py --allow-shrink` 重新生成（会放行"数量变少"的校验）。
- 两边型号写法有 5 处不同，用归一化 + `SERIES_ALIAS` 对齐；`苍蓝` 是海雾舰队的系别，不是型号。
- `build.py` 每次跑完做契约校验（字段齐全、id 唯一、型号必须属于对应类别、图片文件存在、数量不得比上次少），不过就退出码 1。

## 测试与 CI 分工

- **本地**：`pnpm verify` 一条命令跑完（数据校验、`eslint`、`vue-tsc`、Vitest、`vite build`、Playwright）。不装 git 钩子，push 前跑一下即可。
- **GitHub Actions**（`.github/workflows/ci.yml`）：
  - `push main` → 数据校验 + lint + 类型/构建 + 单测（约 40–60 秒），通过后部署 Pages。
  - `pull_request` / 手动 `workflow_dispatch` → 额外跑 E2E（会安装 Chromium，慢一些），失败时保留 `test-results` 产物 7 天。
  - 构建失败就不部署。

## 部署

Pages 走 GitHub Actions 自动部署：Settings → Pages → Source 选 **GitHub Actions**，之后 push `main` 会自动校验并发布 `dist/`。

也可以手动：`pnpm build`，把 `dist/` 丢到任意静态托管；想让 Windows 上双击即用就跑 `pnpm build:single`，把 `dist-single/` 整个目录拷走，双击 `index.html`。

## 已知问题

- 海雾舰队 3 条（雾舰榛名 / 雾舰高雄 / 雾舰伊欧娜）本来就没有 HDBanner，页面标「无头像」。
- `光荣(Glorious)` 有两个图鉴号（`612` 巡洋战舰 / `617` 正规空母），同名不同 id，按 id 区分，同属一张卡的形态。
- `data.json` 的 `generatedAt` 每次生成都会变；`--check` 比对时已忽略该字段。
