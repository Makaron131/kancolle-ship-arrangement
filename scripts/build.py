#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
从舰娘百科（zh.kcwiki.cn）抓取「舰娘类别」页，产出：

  data.json                  同一份数据的纯 JSON，脚本/测试用
  src/generated/shipData.ts  前端数据模块（Vue 直接 import，file:// 也能跑）
  public/img/*.png           每个形态的 160x40 头像（HDBanner 缩略图）

用法:
  python3 scripts/build.py              # 抓数据 + 下载缺失图片
  python3 scripts/build.py --no-images  # 只抓数据
  python3 scripts/build.py --offline    # 用 scripts/cache/ 里的缓存，不联网

类别 / 型号 / 条目来自 舰娘类别 页面的 wikitext；
系别只存在于 Template:舰娘导航，从它的渲染 HTML 的 navbox 层级解析。
"""
import argparse
import json
import os
import re
import subprocess
import sys
import time
import unicodedata
import urllib.parse
import urllib.request

API = "https://zh.kcwiki.cn/api.php"
PAGE = "舰娘类别"
NAV = "Template:舰娘导航"
HEADERS = {"User-Agent": "kcwiki-ship-table-builder/1.0 (personal use)"}

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "scripts", "cache")
IMG_DIR = os.path.join(ROOT, "public", "img")

# 类别合并：wiki 按历史舰种把金刚型等放在「巡洋战舰(BC)」，玩家口径里它们都是战舰(BB)。
# 海防战舰(CD)、海雾舰队不在合并范围内。
CATEGORY_MERGE = {"巡洋战舰(BC)": "战舰(BB)"}

# 同型但两处写法不同，需人工对齐（键为导航模板写法，值为类别页写法）
SERIES_ALIAS = {
    "北卡罗莱纳级": "北卡罗来纳级",
}

TSUGOU_TOKENS = ("战舰", "巡洋战舰", "航空战舰", "正规空母", "装甲空母", "轻空母",
                 "护卫空母", "重巡洋舰", "航空巡洋舰", "轻巡洋舰", "重雷装巡洋舰",
                 "练习巡洋舰", "驱逐舰", "海防舰", "海防战舰", "潜水舰", "潜水空母",
                 "水上机母舰", "补给舰", "扬陆舰", "潜水母舰", "工作舰", "海雾舰队")


# ---------------------------------------------------------------- http helpers

def http_get(url, retries=3):
    last = None
    for i in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.5 * (i + 1))
    raise RuntimeError("请求失败: %s (%s)" % (url, last))


def fetch_json(params, cache_name, offline=False):
    path = os.path.join(CACHE, cache_name)
    if offline:
        with open(path, "rb") as f:
            return json.loads(f.read().decode("utf-8"))
    params = dict(params, format="json", formatversion="2")
    raw = http_get(API + "?" + urllib.parse.urlencode(params))
    data = json.loads(raw.decode("utf-8"))
    os.makedirs(CACHE, exist_ok=True)
    with open(path, "wb") as f:
        f.write(json.dumps(data, ensure_ascii=False).encode("utf-8"))
    return data


# ---------------------------------------------------------------- 类别页解析

def split_sections(wikitext):
    """按 ==标题== 切分，返回 [(标题, 正文)]。第一段是页首（含导航模板）。"""
    parts = re.split(r"^==\s*(.*?)\s*==\s*$", wikitext, flags=re.M)
    return list(zip(parts[1::2], parts[2::2]))


def parse_categories(wikitext):
    cats = []
    for title, body in split_sections(wikitext):
        if title == PAGE:  # 页首那段是导航模板，不是类别
            continue
        m = re.match(r"^(.*?)\(([A-Z]+)\)$", title)
        name, code = (m.group(1), m.group(2)) if m else (title, "")
        cats.append({"name": title, "code": code, "anchor": title})
    return cats


def parse_entries(wikitext):
    """返回条目列表: 每条 = 一个图鉴形态（id 如 006 / 006a）

    表格结构: 每个「型」占两行 —— 图行(带 rowspan 型名) + 名字行，同列对齐。
    海雾舰队那张表是「型名+图」重复三组挤在一行，所以型名要跟着单元格位置走。
    """
    entries, warnings = [], []
    for title, body in split_sections(wikitext):
        cur_class, pending = None, []
        for row in re.split(r"\n\s*\|-", body):
            seq = []
            for c in re.split(r"\n\s*(?=[|!])", row):
                c = c.strip()
                if not c or c[0] in "{}":
                    continue
                c = c.lstrip("|!").strip()
                mm = re.match(r'\s*rowspan="\d+"\s*\|\s*(.*)', c)
                if mm:
                    cur_class = re.sub(r"<br\s*/?>", "", mm.group(1)).strip() or cur_class
                    continue
                if c:
                    seq.append((cur_class, c))
            if not seq:
                continue
            if any("KanMusu" in c for _, c in seq):
                pending = []
                for cls, c in seq:
                    # 图片可能被 {{Hide|内容=...}} 包裹，或写成 File: / .jpg
                    m = re.search(r"KanMusu([0-9M][^|.\s]*?)(?:HD)?\.(?:png|jpg)", c)
                    pending.append({"class": cls, "id": m.group(1) if m else None})
                continue
            if not pending:
                continue
            for i, (_cls, c) in enumerate(seq):
                links = re.findall(r"\[\[([^|\]]+)\|([^\]]+)\]\]", c)
                if not links:
                    continue
                target, disp = links[0][0].strip(), links[0][1].strip()
                src = pending[i] if i < len(pending) else {"class": _cls, "id": None}
                if src["id"] is None:
                    warnings.append("无图鉴 id 的条目: %s/%s/%s" % (title, src["class"], disp))
                entries.append({
                    "id": src["id"],
                    "name": disp,
                    "wikiPage": target,
                    "category": title,
                    "class": src["class"],
                })
            pending = []
    return entries, warnings


# ---------------------------------------------------------------- 系别解析

def norm_series_key(s):
    s = unicodedata.normalize("NFKC", s).strip()
    s = re.sub(r"[（(][^)）]*[)）]", "", s).strip()
    s = s.replace(" ", "").replace("\u3000", "")
    return SERIES_ALIAS.get(s, s)


def parse_series(nav_html, known_classes):
    """navbox 单元格顺序天然是 类别组 -> 系 -> 型，逐个走一遍即可。"""
    cells = [re.sub(r"<[^>]+>", "", c).strip()
             for c in re.findall(r'<td class="navbox-group"[^>]*>(.*?)</td>', nav_html, re.S)]
    known = {norm_series_key(c) for c in known_classes}
    series_of, cur, unclassified, conflicts = {}, None, [], []
    for cell in cells:
        flat = cell.replace("\n", "")
        if re.fullmatch(r"[\u4e00-\u9fff]{1,3}系", flat) or flat == "苍蓝":
            cur = flat
            continue
        key = norm_series_key(flat)
        if key in known:
            if cur is None:
                unclassified.append(flat)
            elif key in series_of and series_of[key] != cur:
                conflicts.append((flat, series_of[key], cur))
            else:
                series_of[key] = cur
        elif "(" in flat or flat.startswith(TSUGOU_TOKENS):
            continue  # 类别组（如 “战舰(BB)巡洋战舰(BC)航空战舰(BBV)”）
        else:
            unclassified.append(flat)
    return series_of, unclassified, conflicts


# ---------------------------------------------------------------- 组装

def id_no(fid):
    if not fid:
        return None
    m = re.match(r"\d+", fid)
    return m.group() if m else fid


def sort_key(fid):
    m = re.match(r"(\d+)([a-z]*)", fid or "")
    return (int(m.group(1)) if m else 9999, m.group(2) if m else "")


def banner_name(fid):
    return "KanMusu%sHDBanner.png" % fid


def build(offline=False, images=True, check=False, allow_shrink=False):
    wt = fetch_json({"action": "parse", "page": PAGE, "prop": "wikitext"},
                    "leibie_wikitext.json", offline)["parse"]["wikitext"]
    nav_html = fetch_json({"action": "parse", "page": NAV, "prop": "text"},
                          "nav_text.json", offline)["parse"]["text"]

    cats = parse_categories(wt)
    entries, warns = parse_entries(wt)

    # 类别合并（保留 rawCategory 便于回溯 wiki 原分类）
    for e in entries:
        e["rawCategory"] = e["category"]
        e["category"] = CATEGORY_MERGE.get(e["category"], e["category"])
    cats = [c for c in cats if c["name"] not in CATEGORY_MERGE]
    class_names = list(dict.fromkeys(e["class"] for e in entries if e["class"]))
    series_of, unclassified, conflicts = parse_series(nav_html, class_names)

    no_series = []
    for e in entries:
        e["series"] = series_of.get(norm_series_key(e["class"] or ""), "")
        if not e["series"]:
            no_series.append("%s / %s" % (e["class"], e["name"]))

    # 卡片 = wiki 原船页；形态 = 图鉴 id
    cards = {}
    for e in entries:
        card = e["wikiPage"]
        forms = cards.setdefault(card, [])
        m = re.match(r"^%s" % re.escape(card), e["name"])
        forms.append(e)

    card_list = []
    for card, forms in cards.items():
        forms.sort(key=lambda e: sort_key(e["id"]))
        card_list.append({
            "card": card,
            "forms": [{
                "id": f["id"],
                "no": id_no(f["id"]),
                "name": f["name"],
                "category": f["category"],
                "rawCategory": f["rawCategory"],
                "series": f["series"],
                "class": f["class"],
                "wikiPage": f["wikiPage"],
                "banner": banner_name(f["id"]) if f["id"] else None,
            } for f in forms],
        })
    card_list.sort(key=lambda c: min((sort_key(f["id"]) for f in c["forms"]), default=(9999, "")))

    # 类别 -> 型号（含系别），供树形浏览
    cls_series = {c: series_of.get(norm_series_key(c), "") for c in class_names}
    cat_tree = []
    for cat in cats:
        used = sorted({e["class"] for e in entries if e["category"] == cat["name"]},
                      key=lambda c: class_names.index(c))
        cat_tree.append(dict(cat, classes=[{"name": c, "series": cls_series[c]} for c in used]))

    # ------------------------------------------------ 头像
    ids = [f["id"] for c in card_list for f in c["forms"] if f["id"]]
    img_map, missing_img = fetch_images(ids, download=images)

    # 把本地图路径写回去
    for c in card_list:
        for f in c["forms"]:
            local = img_map.get(f["id"])
            f["img"] = local

    data = {
        "source": {
            "page": "https://zh.kcwiki.cn/wiki/" + urllib.parse.quote(PAGE),
            "nav": "https://zh.kcwiki.cn/wiki/" + urllib.parse.quote(NAV),
            "generatedAt": time.strftime("%Y-%m-%d %H:%M:%S"),
        },
        "stats": {
            "categories": len(cats),
            "classes": len(class_names),
            "forms": len(entries),
            "cards": len(card_list),
        },
        "categories": cat_tree,
        "cards": card_list,
    }

    os.makedirs(ROOT, exist_ok=True)
    prev = load_previous_stats()

    # ------------------------------------------------ 数据契约校验
    errors, notes = validate(data)
    notes = warns + notes
    if no_series:
        errors.append("缺系别 %d 条: %s" % (len(no_series), no_series[:10]))
    if unclassified:
        errors.append("navbox 未识别单元格 %d 个: %s" % (len(unclassified), unclassified[:10]))
    if conflicts:
        errors.append("系别冲突: %s" % conflicts[:10])
    if prev and not allow_shrink:
        for k in ("categories", "classes", "forms", "cards"):
            if data["stats"][k] < prev.get(k, 0):
                errors.append("%s 数量减少: %s -> %s（解析回归？）" % (k, prev.get(k), data["stats"][k]))
    if missing_img:
        notes.append("缺头像 %d 个: %s" % (len(missing_img), missing_img[:10]))

    print("类别 %d / 型号 %d / 形态 %d / 卡片 %d" % (
        data["stats"]["categories"], data["stats"]["classes"],
        data["stats"]["forms"], data["stats"]["cards"]))
    if prev and prev != data["stats"]:
        print("与上次相比: " + ", ".join(
            "%s %s -> %s" % (k, prev.get(k, "-"), data["stats"][k]) for k in data["stats"]))
    for n in notes:
        print("  [提示] " + n)
    if errors:
        print("\n[校验失败 %d 项]" % len(errors))
        for e in errors:
            print(" -", e)
        sys.exit(1)
    print("校验通过：结构完整 / id 唯一 / 系别齐全")

    if check:
        committed = os.path.join(ROOT, "data.json")
        if not os.path.exists(committed):
            print("没有已提交的 data.json 可比对")
            return data
        old = json.load(open(committed, encoding="utf-8"))
        a, b = normalize_for_diff(old), normalize_for_diff(data)
        if a != b:
            print("\n[校验失败] 重新生成的数据与已提交的 data.json 不一致，请跑 python3 scripts/build.py 后提交")
            sys.exit(1)
        print("与已提交的 data.json 一致")
        gen_pinyin(check=True)
        return data

    # ------------------------------------------------ 落盘
    with open(os.path.join(ROOT, "data.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    gen_dir = os.path.join(ROOT, "src", "generated")
    os.makedirs(gen_dir, exist_ok=True)
    with open(os.path.join(gen_dir, "shipData.ts"), "w", encoding="utf-8") as f:
        f.write("// 由 scripts/build.py 自动生成，请勿手改\n")
        f.write("import type { KCData } from '../types'\n\n")
        f.write("export const shipData: KCData = ")
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")
    gen_pinyin()
    return data


def gen_pinyin(check=False):
    """拼音表跟着船数据一起生成（--check 时只比对，不一致就失败）。"""
    cmd = ["node", os.path.join(ROOT, "scripts", "gen-pinyin.mjs")]
    if check:
        cmd.append("--check")
    r = subprocess.run(cmd, capture_output=True, text=True)
    out = (r.stdout or "").strip()
    if out:
        print(out)
    if r.returncode != 0:
        sys.stderr.write((r.stderr or r.stdout or "").strip() + "\n")
        sys.exit(1)


def normalize_for_diff(data):
    d = json.loads(json.dumps(data))
    d.get("source", {}).pop("generatedAt", None)
    return d


def load_previous_stats():
    path = os.path.join(ROOT, "data.json")
    if not os.path.exists(path):
        return None
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f).get("stats")
    except Exception:  # noqa: BLE001
        return None


def validate(data):
    """结构性校验：任何一条不过都视为失败（退出码 1）。"""
    errors, notes = [], []
    cards, cats = data["cards"], data["categories"]

    if not cats:
        errors.append("没有任何类别")
    if not cards:
        errors.append("没有任何卡片")

    classes_of = {c["name"]: {k["name"] for k in c["classes"]} for c in cats}
    seen_ids = set()
    for card in cards:
        if not card["card"]:
            errors.append("卡片缺少 card 名")
        if not card["forms"]:
            errors.append("卡片 %s 没有形态" % card["card"])
        for fm in card["forms"]:
            for key in ("id", "no", "name", "category", "series", "class", "wikiPage"):
                if not fm.get(key):
                    errors.append("形态 %s/%s 缺字段 %s" % (card["card"], fm.get("id"), key))
            if fm.get("id") in seen_ids:
                errors.append("id 重复: %s" % fm["id"])
            seen_ids.add(fm.get("id"))
            if fm.get("category") not in classes_of:
                errors.append("形态 %s 的类别不在类别表里: %s" % (fm.get("id"), fm.get("category")))
            elif fm.get("class") not in classes_of[fm["category"]]:
                errors.append("形态 %s 的型号 %s 不属于类别 %s" %
                              (fm.get("id"), fm.get("class"), fm.get("category")))
            if fm.get("img") and not os.path.exists(os.path.join(ROOT, "public", fm["img"])):
                errors.append("图片文件不存在: %s" % fm["img"])

    forms = [fm for c in cards for fm in c["forms"]]
    expect = {
        "categories": len(cats),
        "classes": len({k["name"] for c in cats for k in c["classes"]}),
        "forms": len(forms),
        "cards": len(cards),
    }
    if data["stats"] != expect:
        errors.append("stats 与实际数量不一致: %s vs %s" % (data["stats"], expect))

    # 型号表里的每个型号都应该真的有船（否则是解析残渣）
    used = {(fm["category"], fm["class"]) for fm in forms}
    dangling = [(c["name"], k["name"]) for c in cats for k in c["classes"]
                if (c["name"], k["name"]) not in used]
    if dangling:
        notes.append("型号无对应船 %d 个: %s" % (len(dangling), dangling[:5]))
    return errors, notes


# ---------------------------------------------------------------- 头像下载

def fetch_images(ids, download=True):
    """本地已有的直接映射；download=True 时再用 API 补齐缺的（160px 缩略图）。"""
    os.makedirs(IMG_DIR, exist_ok=True)
    local, missing = {}, []
    todo = []
    for fid in ids:
        dst = os.path.join(IMG_DIR, "%s.png" % fid)
        if os.path.exists(dst) and os.path.getsize(dst) > 0:
            local[fid] = "img/%s.png" % fid
        else:
            todo.append(fid)

    if not download:
        missing = list(todo)
        return local, missing

    for i in range(0, len(todo), 40):
        chunk = todo[i:i + 40]
        titles = "|".join("File:" + banner_name(x) for x in chunk)
        d = fetch_json({"action": "query", "titles": titles, "prop": "imageinfo",
                        "iiprop": "url|size"}, "imageinfo_%03d.json" % (i // 40))
        pages = {p["title"]: p for p in d["query"]["pages"]}
        for fid in chunk:
            p = pages.get("File:" + banner_name(fid))
            if not p or "imageinfo" not in p:
                missing.append(fid)
                continue
            url = p["imageinfo"][0]["url"]
            thumb = url.replace("/commons/", "/commons/thumb/", 1) + "/160px-" + banner_name(fid)
            try:
                blob = http_get(thumb)
            except Exception:  # noqa: BLE001
                missing.append(fid)
                continue
            with open(os.path.join(IMG_DIR, "%s.png" % fid), "wb") as f:
                f.write(blob)
            local[fid] = "img/%s.png" % fid
            time.sleep(0.05)
    return local, missing


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true", help="使用 scripts/cache 缓存，不联网")
    ap.add_argument("--no-images", action="store_true", help="不下载头像（只映射本地已有的）")
    ap.add_argument("--check", action="store_true", help="只校验，并与已提交的 data.json 比对")
    ap.add_argument("--allow-shrink", action="store_true", help="允许数量变少（做类别合并这类有意改动时用）")
    a = ap.parse_args()
    build(offline=a.offline, images=not a.no_images, check=a.check, allow_shrink=a.allow_shrink)


if __name__ == "__main__":
    main()
