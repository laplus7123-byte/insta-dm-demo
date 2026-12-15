#!/usr/bin/env python3
"""ツール本体の画面（../web/）から、GitHub Pages で見せるデモを作る。本体を直したらこれを実行して push する。

  python3 make_demo.py
"""
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "web"
BAR = ('<div class="demo-bar">デモ版です。架空のサンプルデータで動いています。「追加・探す」で地域を選んでリサーチ → '
       '候補を開いて「DMを送信」→ 数秒後に返信が届き、送ったDMと返信の有無を一覧で確認できます。</div>')

shutil.copy(WEB / "app.js", HERE / "app.js")
shutil.copy(WEB / "app.css", HERE / "app.css")
html = (WEB / "index.html").read_text(encoding="utf-8")
html = html.replace('href="/web/app.css"', 'href="app.css"')
html = html.replace('<script src="/web/app.js"></script>', '<script src="demo.js"></script>\n<script src="app.js"></script>')
html = html.replace('href="/api/export.csv"', 'href="#" onclick="toast(\'デモではCSVは書き出せません\');return false"')
html = html.replace("<title>インスタDM営業｜La plus</title>", "<title>インスタDM営業（デモ）｜La plus</title>")
html = html.replace('<section class="funnel" id="funnel"></section>', BAR + '\n<section class="funnel" id="funnel"></section>')
(HERE / "index.html").write_text(html, encoding="utf-8")
print("デモを作りました:", HERE / "index.html")
