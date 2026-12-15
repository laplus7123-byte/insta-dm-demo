#!/usr/bin/env python3
"""候補リストの各アカウントについて、インフルエンサーサーチ（tri-as）の個別ページ /profile/<ユーザー名>.html から
投稿数・平均いいね・直近の投稿などを取り、../data/tri_profiles.json に保存する。make_demo.py が list.html に使う。

  python3 fetch_profiles.py          # まだ取っていないアカウントだけ
  python3 fetch_profiles.py --all    # 全部取り直す
"""
import html as H
import json
import re
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from lib import store  # noqa: E402

OUT = store.DATA / "tri_profiles.json"
BASE = "https://influencer.tri-as.co.jp/profile/{}.html"


def get(url):
    r = subprocess.run(["curl", "-s", "-w", "\n%{http_code}", "--max-time", "20", "-A", "Mozilla/5.0", url],
                       capture_output=True, text=True)
    body, _, code = r.stdout.rpartition("\n")
    return int(code or 0), body


def text(s):
    return H.unescape(re.sub(r"<[^>]+>", " ", s)).split()


def num(s):
    s = (s or "").replace(",", "")
    if not re.fullmatch(r"\d+(\.\d+)?", s):
        return None
    return float(s) if "." in s else int(s)


def parse(page):
    flat = " ".join(text(re.sub(r"<script.*?</script>|<style.*?</style>", "", page, flags=re.S)))

    def after(label, pat=r"([\d,.]+)"):
        m = re.search(re.escape(label) + r"\s*" + pat, flat)
        return m.group(1) if m else None

    posts = []
    i = page.find("直近の投稿データ")
    if i >= 0:
        body = page[i:page.find("</table>", i)]
        for tr in re.findall(r"<tr>(.*?)</tr>", body, re.S):
            td = re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)
            if len(td) < 4:
                continue
            link = re.search(r'href="([^"]+)"', tr)
            posts.append({"date": " ".join(text(td[0])), "likes": num(" ".join(text(td[1]))),
                          "comments": num(" ".join(text(td[2]))), "caption": " ".join(text(td[3])),
                          "permalink": link.group(1).replace("://instagram.com", "://www.instagram.com") if link else ""})
    bio = ""
    m = re.search(r"<h2[^>]*>\s*プロフィール\s*</h2>(.*?)<h2", page, re.S)
    if m:
        bio = H.unescape(re.sub(r"<br\s*/?>", "\n", re.sub(r"(?s)<(?!br)[^>]+>", "", m.group(1)))).strip()
    name = re.search(r"<h1[^>]*>(.*?)</h1>", page, re.S)
    return {
        "name": " ".join(text(name.group(1))).split("（@")[0].strip() if name else "",
        "followers": num(after("主要指標 フォロワー")),
        "follows": num(after("フォロー中")),
        "media_count": num(after("投稿数")),
        "er": num(after("エンゲージメント率", r"([\d.]+)%")),
        "likes_avg": num(after("平均いいね")),
        "likes_hidden": bool(re.search(r"平均いいね\s*非公開", flat)),
        "comments_avg": num(after("平均コメント")),
        "pace": after("投稿ペース（直近12投稿）", r"(\S+)"),
        "as_of": after("数値は", r"(\d{4}年\d{1,2}月)"),
        "bio": bio,
        "posts": posts,
    }


def main():
    cache = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    names = [x["username"] for x in store.all_influencers()]
    todo = names if "--all" in sys.argv else [u for u in names if u not in cache]
    print(f"{len(todo)}件を取りに行きます")
    for n, u in enumerate(todo, 1):
        code, page = get(BASE.format(u))
        if code == 200:
            cache[u] = {**parse(page), "fetched_at": store.now()}
            c = cache[u]
            print(f"{n}/{len(todo)} @{u}：投稿{len(c['posts'])}件・平均いいね {c['likes_avg']}")
        elif code == 404:
            cache[u] = {"missing": True, "fetched_at": store.now()}
            print(f"{n}/{len(todo)} @{u}：ページなし")
        else:
            print(f"{n}/{len(todo)} @{u}：HTTP {code}（あとで取り直し）")
            if code == 429:
                break
        OUT.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
        time.sleep(1)


if __name__ == "__main__":
    main()
