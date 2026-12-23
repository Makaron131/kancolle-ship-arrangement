# 舰队锁船编排

舰队 Collection 活动的**锁船编排**工具：把每个活动的贴条规则、关卡名、推荐编成、带路、反潜、联合舰队类型整理成数据，页面里拖船进贴条框、自动去重、存本地。

数据规模：22 类别 · 140 型号 · 337 张卡 · 877 个形态 · 874 张 160×40 头像（`巡洋战舰(BC)` 已按玩家口径并入 `战舰(BB)`）。

## 页面

- **锁船规划**：线上唯一页面（`?page=lock`，也是默认页）。
- **图鉴验证**：只在本地 `pnpm dev` 可见（`?page=catalog`），生产构建里连代码都不打进去。

## 锁船规划怎么用

- **活动下拉**：切换活动；选中顺序 = querystring `?event=` > 上次选择（`kc.lock.lastEvent`）> 最新活动。
- **贴条框**：一个贴条一个框（框头写贴条名 + 覆盖的关卡 + 数量），把左边的船拖进去；框内可换形态、可 × 移除。船只能在一个框，拖到别的框自动从原框移走；列表里已贴条的船置灰并标出所在框。
- **框内编成提示**：每个框顶部列出该贴条各关的「关卡号 关卡名 ｜ 推荐编成（编成类型）」，文字被省略时 hover 出全文（AppTooltip）。
- **组合关 / 自由关**：`exclude` 的关（如 15 夏 E7）显示「全部已贴条 unit − 某贴条」的可用船；`free` 的关（如 15 夏 E5）全员可用；整个活动都没贴条时显示「本活动没有锁船机制」。
- **关卡一览**：默认展开的表格，列：关卡 / 关卡名 / 推荐编成（含配装要点小字）/ 带路 / 反潜 / 编成（单舰队·联合舰队）/ 锁船 / 难度。
- **工具栏**：活动选择 → 各类船统计（按当前形态的完整类别名）→ 关卡一览开关 → 「共 N 艘」（有筛选时追加「· 命中 N」）→ 清空全部（二次确认）。
- **搜索 / 筛选**：搜索框支持 船名 / 图鉴号 / 型号 / 系别 / 类别 / **拼音（全拼与首字母，`changmen`、`cm`、`chang men` 都能搜到长门）**；另有「按类别 / 按系别 / 按型号」三个下拉，可叠加（取交集）。
- **列表折叠**：默认全部折叠，点类别行展开；面板按钮只有**「全部折叠」**（没有全部展开）。
- **贴条框内按类别分组**：一条船一块，类别标签（如 `正规空母(CV) 3`）与该类第一行垂直居中，船项换行。

### localStorage

| 键                     | 内容                                         |
| ---------------------- | -------------------------------------------- |
| `kc.lock.<eventId>.v4` | 该活动的分配：`{ 贴条id: [unit key, …] }`    |
| `kc.formPref.v1`       | 形态偏好 `{ unit key: 形态 id }`，跨活动共用 |
| `kc.lock.lastEvent`    | 上次选的活动 id                              |

读到失效记录（unit / 形态不存在）会丢弃并在页头提示「已忽略 N 条」。

## 可分配单元 unit

贴条的最小单位是 **unit**，不是卡：

- 普通船 = 1 个 unit（key 就是船名）。
- 会留 2 号机保留双形态的 4 艘船（`src/data/dualForms.json`）各拆成 2 个 unit，例如 `千岁`(水母形态) / `千岁#千岁航`(轻母形态)、`大鲸` / `大鲸#龙凤`、`U-511` / `U-511#吕500`、`千代田`。

分配只存 unit key；**展示哪个形态只看全局映射 `kc.formPref.v1`**，没有记录就取该 unit 的 `forms` 最后一条（按图鉴编号升序，一般是改二那档）。选船列表的头像、名字、归组类别都跟着当前形态走。

## 活动数据

数据在 `src/data/events/*.json`，由 `src/data/events.ts` 汇总：

```ts
interface LockEvent {
  id: string // 也是 localStorage 命名空间：kc.lock.<id>.v4
  time?: string // '2016夏'
  name: string // '迎击！第二次马来海战'
  start?: string
  end?: string
  maps: EventMap[]
}

interface EventMap {
  id: string
  label: string // 'E-1' / 'E1'
  name?: string // 关卡名：海域译名 · 作战名，合成一条
  difficulty?: number // 星级数（wiki 的大星星按 10 星算）
  combined?: boolean // 是否联合舰队
  fleet?: string // 推荐编成文字
  fleetNote?: string // 配装要点 / 削甲 / 运输等补充
  route?: string // 带路 / 路线
  asw?: boolean
  aswNote?: string
  lock:
    | { kind: 'lock'; tag: string } // 贴条（tag 直接用贴条名）
    | { kind: 'free' } // 不锁船，全员可用
    | { kind: 'exclude'; tags: string[] } // 不锁船，但禁用这些贴条
}
```

已有活动：2015 夏、2015 秋（占位未核对）、2016 冬、2016 春、2016 夏。贴条框、组合关、自由关、关卡一览表都从 `maps[].lock` 推导（见 `src/lib/eventView.ts`），不单独维护 `tags` 列表。

## 数据来源与结构

- 船数据：`舰娘类别` 页 wikitext（类别/型号/船）+ `Template:舰娘导航` 的 navbox 层级（系别），见「数据怎么来的」一节。
- 活动数据：编辑 wiki 的 `活动页` + `活动页/E-x` 海图页（海域译名、作战译名、难度、出击限制、攻略文字、海域点原名、敌方配置）+ `攻略:XXXX年XX季活动攻略`（当存在时）里的文字编成/带路。
- `data.json` / `src/generated/shipData.ts` / `src/generated/pinyin.ts` 都由 `scripts/build.py` 生成，勿手改。

```jsonc
{
  "source": { "page": "…", "nav": "…", "generatedAt": "2026-12-21 10:20:00" },
  "stats": { "categories": 22, "classes": 140, "forms": 877, "cards": 337 },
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
      "card": "赤城",
      "forms": [
        {
          "id": "006a",
          "no": "006",
          "name": "赤城改",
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

### 数据怎么来的

- 类别、型号、船：`舰娘类别` 页 wikitext，按 `==标题==` 切块、表格「图行 + 名字行」同列对齐取 id 与名。
- 系别：只存在于 `Template:舰娘导航`，从它渲染 HTML 的 navbox 层级（类别组 → 系 → 型）读。
- **类别合并**：wiki 按历史舰种把金刚型等放在「巡洋战舰(BC)」，玩家口径里都是战舰(BB)，所以生成时按 `CATEGORY_MERGE` 把 BC 并入 BB（形态的 `rawCategory` 保留原值）；`海防战舰(CD)`、`海雾舰队` 不参与合并。改这类结构时用 `python3 scripts/build.py --allow-shrink` 重新生成。
- 两边型号写法有 5 处不同，用归一化 + `SERIES_ALIAS` 对齐；`苍蓝` 是海雾舰队的系别，不是型号。
- `build.py` 每次跑完做契约校验（字段齐全、id 唯一、型号必须属于对应类别、图片文件存在、数量不得比上次少），不过就退出码 1。
- 末尾会调 `node scripts/gen-pinyin.mjs` 生成拼音表；`--check` 时只比对，不一致就失败。

## 目录

```
index.html               Vite 入口
src/
  App.vue                页面框架
  views/LockView.vue     锁船规划页
  components/            AppSelect / LockBox / ShipTree / AppTooltip / SearchBar / FilterBar /
                         StatsBar / ShipCard / CategoryTree / EmptyState
  composables/useLockStore.ts   分配 + 形态偏好 + localStorage
  lib/eventView.ts       活动数据 → 贴条框 / 组合关 / 自由关 / 关卡一览
  lib/units.ts           可分配 unit（含双形态拆分）、分组与统计
  lib/shipTree.ts        类别 → 船 两级树、搜索文本（含拼音）
  lib/lock.ts            分配数据清洗与查询（纯函数）
  lib/filter.ts / tree.ts / urlState.ts
  data/events.ts         活动列表 + 类型
  data/events/*.json     各活动数据
  data/dualForms.json    双形态船（拆两条 unit）
  types.ts               KCData / Card / Form / CategoryNode 等类型
  generated/shipData.ts  由 build.py 生成（勿手改）
  generated/pinyin.ts    由 gen-pinyin.mjs 生成（勿手改）
data.json                同一份数据的纯 JSON（脚本与测试用）
public/img/              874 张 160×40 头像
scripts/build.py         抓取 + 校验 + 生成
scripts/gen-pinyin.mjs   生成拼音表（build.py 会自动调）
scripts/inline.mjs       单文件版打包
scripts/event-list.md    32 场活动清单（2015 夏起）
scripts/cache/           wiki 原始快照（离线复算 / CI 用）
tests/                   data / filter / lock / shipTree / eventView 单测
tests/e2e/               Playwright：catalog.spec.ts、lock.spec.ts
.github/workflows/ci.yml 校验 + 自动部署 Pages
```

## 常用命令

```bash
pnpm install
pnpm dev            # 本地开发（Vite）
pnpm build          # vue-tsc 类型检查 + 打包到 dist/
pnpm build:single   # 额外产出 dist-single/index.html（JS/CSS 内联，双击即可打开）
pnpm test           # Vitest（单测）
pnpm test:e2e       # Playwright E2E（首次先跑 pnpm exec playwright install chromium）
pnpm verify         # 本地自查全套：数据校验（含拼音表）→ lint → 类型 → 单测 → 构建 → E2E
pnpm lint           # ESLint

python3 scripts/build.py            # 重新抓数据 + 补齐缺失头像 + 生成拼音表
python3 scripts/build.py --no-images  # 只刷数据
python3 scripts/build.py --offline --no-images  # 用 scripts/cache 快照离线复算
python3 scripts/build.py --offline --no-images --allow-shrink  # 有意让数量变少时
python3 scripts/build.py --offline --no-images --check        # 只校验（含拼音表比对）
```

## 测试与 CI 分工

- **本地**：`pnpm verify` 一条命令跑完（数据校验、`eslint`、`vue-tsc`、Vitest、`vite build`、Playwright）。不装 git 钩子，push 前跑一下即可。
- **GitHub Actions**（`.github/workflows/ci.yml`）：
  - `push main` → 数据校验 + lint + 类型/构建 + 单测，通过后部署 Pages。
  - `pull_request` / 手动 `workflow_dispatch` → 额外跑 E2E（会安装 Chromium），失败时保留 `test-results` 产物 7 天。
  - 构建失败就不部署。

## 部署

Pages 走 GitHub Actions 自动部署：Settings → Pages → Source 选 **GitHub Actions**，push `main` 后自动校验并发布 `dist/`。

手动：`pnpm build` 后把 `dist/` 丢到任意静态托管；想双击即用就跑 `pnpm build:single`，拷走 `dist-single/`。

## 已知问题

- 2015 秋活动仍是占位数据（`src/data/events.ts` 里手写，`name: 2015 年秋活（未核对）`），等按 wiki 重新解析。
- 2016 春 / 2016 夏的贴条名 wiki 没给（只给颜色），用「贴条①/②/③」占位。
- 2016 夏 E3 的推荐编成是按分歧条件推的（水打 + 带路 7 艘分配），不是 wiki 原文。
- 海雾舰队 3 条（雾舰榛名 / 雾舰高雄 / 雾舰伊欧娜）本来就没有 HDBanner，页面标「无头像」。
- `光荣(Glorious)` 有两个图鉴号（`612` 巡洋战舰 / `617` 正规空母），同名不同 id，按 id 区分，同属一张卡的形态。
- `data.json` 的 `generatedAt` 每次生成都会变；`--check` 比对时已忽略该字段。
