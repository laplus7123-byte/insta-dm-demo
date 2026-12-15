#!/usr/bin/env python3
"""ツール本体の画面（../web/）から、GitHub Pages で見せるデモを作る。本体を直したらこれを実行して push する。

  python3 make_demo.py
"""
import json
import shutil
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "web"
BAR = ('<div class="demo-bar">デモ版です。架空のサンプルデータで動いています。「追加・探す」で地域を選んでリサーチ → '
       '候補を開いて「DMを送信」→ 数秒後に返信が届き、送ったDMと返信の有無を一覧で確認できます。'
       '（<a href="zero.html">何も入っていない状態から始める</a>）</div>')
BAR_ZERO = ('<div class="demo-bar">デモ版（ゼロから）です。候補もDMもまだない状態です。「追加・探す」で地域を選んで'
            '「最新のリストを作る」→ 候補リストに追加 → 候補を開いて「DMを送信」の順にお試しください。'
            '（<a href="./">サンプルが入った状態を見る</a>）</div>')

shutil.copy(WEB / "app.js", HERE / "app.js")
shutil.copy(WEB / "app.css", HERE / "app.css")
html = (WEB / "index.html").read_text(encoding="utf-8")
v = time.strftime("%Y%m%d%H%M%S")
html = html.replace('href="/web/app.css"', f'href="app.css?v={v}"')
html = html.replace('<script src="/web/app.js"></script>', f'<script src="demo.js?v={v}"></script>\n<script src="app.js?v={v}"></script>')
html = html.replace('href="/api/export.csv"', 'href="#" onclick="toast(\'デモではCSVは書き出せません\');return false"')
html = html.replace("<title>インスタDM営業｜La plus</title>", "<title>インスタDM営業（デモ）｜La plus</title>")
FUNNEL = '<section class="funnel" id="funnel"></section>'
(HERE / "index.html").write_text(html.replace(FUNNEL, BAR + "\n" + FUNNEL), encoding="utf-8")
zero = html.replace(FUNNEL, BAR_ZERO + "\n" + FUNNEL)
zero = zero.replace(f'<script src="demo.js?v={v}"></script>', f'<script>window.DEMO_EMPTY = true;</script>\n<script src="demo.js?v={v}"></script>')
zero = zero.replace("（デモ）｜La plus", "（デモ・ゼロから）｜La plus")
(HERE / "zero.html").write_text(zero, encoding="utf-8")

# list.html：ツールに入っている実際の候補リストとリサーチ結果（スナップショット）
sys.path.insert(0, str(HERE.parent))
from lib import regions, store  # noqa: E402

infl = store.all_influencers()
for x in infl:
    x.setdefault("profile", {})
    if not x["profile"].get("picture"):
        x["profile"]["picture"] = f"https://influencer.tri-as.co.jp/images/pfp/{x['username']}.jpg"
    x.pop("dm", None)
res = {}
for p in sorted((store.DATA / "research").glob("*.json")):
    d = json.loads(p.read_text(encoding="utf-8"))
    res[d["pref"]] = d
data = {"at": store.now(), "influencers": infl, "research": res, "prefs": [p for p in regions.PREFS if p in res]}
(HERE / "data.js").write_text("window.DEMO_DATA = " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
BAR_LIST = (f'<div class="demo-bar">実際の候補リスト（{data["at"][:10]}時点・{len(infl)}件）とリサーチ結果を見られる閲覧用ページです。'
            'フォロワー数・ERは公開データ（インフルエンサーサーチ）の値。DM送信・返信はこのページ上の模擬です。'
            '（<a href="./">サンプル</a>／<a href="zero.html">ゼロから</a>）</div>')
lst = html.replace(FUNNEL, BAR_LIST + "\n" + FUNNEL)
lst = lst.replace(f'<script src="demo.js?v={v}"></script>', f'<script src="data.js?v={v}"></script>\n<script src="demo.js?v={v}"></script>')
lst = lst.replace("（デモ）｜La plus", "（候補リスト）｜La plus")
lst = lst.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex, nofollow">')
(HERE / "list.html").write_text(lst, encoding="utf-8")
print("デモを作りました:", HERE / "index.html", HERE / "zero.html", HERE / "list.html", f"（実データ {len(infl)}件・リサーチ {len(res)}都道府県）")
