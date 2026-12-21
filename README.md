# 舰娘图鉴数据验证页

从[舰娘百科 · 舰娘类别](https://zh.kcwiki.cn/wiki/%E8%88%B0%E5%A8%98%E7%B1%BB%E5%88%AB)提取的三层类别（类别 / 系别 / 型号）+ 每个图鉴形态，做成一个静态页面，用于手工核对提取结果。

## 页面怎么用

直接双击 `index.html` 即可（无需服务器、无需构建）。

- **搜索**：名字子串、图鉴号（`006`）、型号、系别都能搜，如 `赤城`、`翔鹤`、`006a`。
- **筛选**：类别 / 系别 / 型号三个下拉，可叠加。
- **卡片**：一张卡 = 一艘船，卡片上的下拉切换形态（如 赤城 / 赤城改 / 赤城改二 / 赤城改二戊），切换后头像和 类别 / 系别 / 型号 同步变化。
- **类别树**：按 类别 → 系别 → 型号 展开，直接核对三层归属。
- 每条显示 160×40 头像、名称、id、图鉴号、类别、系别、型号，并从 wiki 原页面链接跳转核对。

## 数据

| 文件 | 说明 |
| --- | --- |
| `data.js` | 页面用数据（`window.KC_DATA`），由脚本生成，勿手改 |
| `data.json` | 同一份数据的纯 JSON |
| `img/` | 每个形态的 160×40 头像（877 个形态中 874 张，缺 3 张海雾舰队） |

规模：23 类别 / 140 型号 / 337 张卡 / 877 个形态。

字段：

```jsonc
{
  "card": "赤城",                    // 卡片分组键 = wiki 原船页
  "forms": [{
    "id": "006a",                    // 形态主键 = KanMusu 文件名里的 id
    "no": "006",                     // 图鉴号
    "name": "赤城改",                 // 中文名（页面显示名）
    "category": "正规空母(CV)",
    "series": "日系",
    "class": "赤城型",
    "wikiPage": "赤城",
    "banner": "KanMusu006aHDBanner.png",
    "img": "img/006a.png"            // 缺失时为 null
  }]
}
```

`categories` 字段另存一份 类别 → 型号（含系别）的树。

## 重新生成

```bash
python3 scripts/build.py              # 抓取 + 下载缺失头像
python3 scripts/build.py --no-images  # 只刷数据
python3 scripts/build.py --offline    # 用 scripts/cache 缓存，不联网
```

脚本只用标准库。运行完会打印校验结果：条数统计，以及缺系别 / 缺 id / id 重复 / 缺头像等异常；正常应输出「全部校验通过」。

系别只存在于 `Template:舰娘导航`，从它的渲染 HTML 的 navbox 层级读取；两边型号名有 5 处写法不同，已用归一化 + 别名表对齐（`scripts/build.py` 顶部 `SERIES_ALIAS`）。

## 部署到 GitHub Pages

```bash
git init && git add -A && git commit -m "kcwiki ship table + verify page"
git remote add origin git@github.com:<你>/<仓库>.git && git push -u origin main
```

然后在仓库 Settings → Pages → Source 选 `Deploy from a branch`，分支 `main`、目录 `/ (root)`，保存后访问
`https://<你>.github.io/<仓库>/`。数据与图片都是仓库内相对路径，无需任何配置。

## 已知问题

- 海雾舰队 3 条（`雾舰榛名` / `雾舰高雄` / `雾舰伊欧娜`）没有 HDBanner，页面显示「无头像」。
- `光荣(Glorious)` 有两个图鉴号（`612` 巡洋战舰 / `617` 正规空母），同名不同 id，按 id 区分；它们同属 wiki 原船页，所以归在同一张卡的不同形态里。
- 系别不在类别页表格内，改模板结构后需重跑并看校验输出。
