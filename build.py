#!/usr/bin/env python3
"""Собирает сайт-аркаду со всеми играми группы (задание 03) в папку dist/.

    python3 games-arcade/build.py

Берёт игры из Ученики/<Имя>/03-игра-html-css/, копирует каждую в
dist/games/<латинский-адрес>/ и делает dist/index.html — плеер со списком игр.
Папку dist/ можно целиком выложить на любой статический хостинг.
"""
import html
import json
import re
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
STUDENTS = ROOT / "Ученики"
TASK = "03-игра-html-css"
DIST = HERE / "dist"
GROUP = "Djal ai-1"
# На публичном сайте показываем только имя ученика (без фамилии) — это дети
PUBLIC_FIRST_NAME_ONLY = True

TRANSLIT = dict(zip(
    "абвгдеёжзийклмнопрстуфхцчшщъыьэюя",
    ["a", "b", "v", "g", "d", "e", "yo", "zh", "z", "i", "y", "k", "l", "m", "n", "o", "p", "r", "s", "t",
     "u", "f", "kh", "ts", "ch", "sh", "shch", "", "y", "", "e", "yu", "ya"],
))
ASSET_EXT = {".html", ".htm", ".css", ".js", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".mp3", ".wav",
             ".ogg", ".mp4", ".json", ".woff", ".woff2", ".ttf", ".ico"}


def slugify(text):
    text = "".join(TRANSLIT.get(c, c) for c in text.lower())
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-") or "game"


def title_of(page):
    m = re.search(r"<title>(.*?)</title>", page.read_text(encoding="utf-8", errors="ignore"), re.S | re.I)
    return re.sub(r"\s+", " ", html.unescape(m.group(1))).strip() if m else page.stem


def student_name(folder):
    readme = folder / "README.md"
    if readme.exists():
        return readme.read_text(encoding="utf-8").splitlines()[0].lstrip("# ").strip()
    return folder.name.replace("_", " ")


def local_refs(text):
    """Локальные файлы, на которые ссылается html/css (src, href, url())."""
    text = re.sub(r'(["\'])data:.*?\1', "", text, flags=re.S)  # встроенные data:-картинки не проверяем
    refs = re.findall(r'(?:src|href)\s*=\s*["\']([^"\'#?]+)', text, re.I)
    refs += re.findall(r'url\(\s*["\']?([^"\')#?]+)', text, re.I)
    return [r for r in refs if not re.match(r"^(https?:|data:|mailto:|//|javascript:)", r, re.I)]


def fix_case(game_dir, warnings, label):
    """На сервере имена файлов чувствительны к регистру: Script.js ≠ script.js.
    Если страница ссылается на файл, который есть только в другом регистре, кладём копию с нужным именем."""
    names = {p.name.lower(): p for p in game_dir.rglob("*") if p.is_file()}
    for page in list(game_dir.rglob("*.html")) + list(game_dir.rglob("*.css")):
        for ref in local_refs(page.read_text(encoding="utf-8", errors="ignore")):
            target = (page.parent / ref).resolve()
            if target.exists():
                continue
            # ищем файл с тем же именем в другом регистре — сначала в той же папке
            same_dir = {p.name.lower(): p for p in target.parent.glob("*") if p.is_file()} if target.parent.is_dir() else {}
            twin = same_dir.get(target.name.lower()) or names.get(Path(ref).name.lower())
            if twin and twin.exists():
                shutil.copy2(twin, target)
                warnings.append(f"{label}: «{ref}» есть только как «{twin.name}» — добавил копию с правильным регистром")
            else:
                warnings.append(f"{label}: не найден файл «{ref}» (страница {page.name})")


def collect():
    games, warnings = [], []
    shutil.rmtree(DIST / "games", ignore_errors=True)
    for folder in sorted(p for p in STUDENTS.iterdir() if p.is_dir()):
        src = folder / TASK
        pages = sorted(src.glob("*.html"), key=lambda p: (p.name.lower() != "index.html", p.name.lower())) if src.is_dir() else []
        pages += sorted(src.glob("*/index.html")) if src.is_dir() else []  # отдельные игры в подпапках
        skipped = [p for p in pages if not re.search(r"<body|<html", p.read_text(encoding="utf-8", errors="ignore"), re.I)]
        for p in skipped:
            warnings.append(f"{folder.name}: {p.relative_to(src).as_posix()} — неполная страница (нет <html>/<body>), в аркаду не добавлена")
        pages = [p for p in pages if p not in skipped]
        if not pages:
            continue
        who = student_name(folder)
        if PUBLIC_FIRST_NAME_ONLY:
            who = who.split()[0]
        base = slugify(who)
        while (DIST / "games" / base).exists():
            base += "-2"
        dest = DIST / "games" / base
        dest.mkdir(parents=True)
        for f in src.rglob("*"):
            if f.is_file() and f.suffix.lower() in ASSET_EXT:
                (dest / f.relative_to(src)).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(f, dest / f.relative_to(src))
        for p in skipped:  # неполные игры в подпапках не выкладываем
            if p.parent != src:
                shutil.rmtree(dest / p.parent.relative_to(src), ignore_errors=True)
        fix_case(dest, warnings, who)
        for i, page in enumerate(pages):
            entry = page.relative_to(src).as_posix()
            key = page.parent.name if page.name.lower() == "index.html" and page.parent != src else page.stem
            games.append({
                "id": base if i == 0 else f"{base}-{slugify(key)}",
                "student": who,
                "title": title_of(page),
                "url": f"games/{base}/{entry}",
            })
    return games, warnings


PAGE = """<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Аркада группы __GROUP__</title>
<meta name="description" content="Игры учеников группы __GROUP__ на HTML, CSS и JavaScript">
<meta property="og:title" content="Аркада группы __GROUP__">
<meta property="og:description" content="__COUNT__ игр, сделанных учениками на HTML, CSS и JavaScript">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%F0%9F%8E%AE%3C/text%3E%3C/svg%3E">
<style>
:root{--bg:#0f1117;--panel:#171a23;--panel2:#1f2330;--text:#eef0f6;--muted:#8a90a3;--line:#2a2f3d;--accent:#7c5cff;--accent2:#a78bfa}
@media (prefers-color-scheme:light){:root:not([data-theme=dark]){--bg:#f4f4f7;--panel:#fff;--panel2:#f0f0f5;--text:#16181f;--muted:#666b7a;--line:#e2e3ea;--accent:#6243f5;--accent2:#6243f5}}
*{box-sizing:border-box}
html,body{height:100%;margin:0}
body{background:var(--bg);color:var(--text);font:15px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;display:grid;grid-template-columns:300px 1fr;overflow:hidden}
aside{background:var(--panel);border-right:1px solid var(--line);display:flex;flex-direction:column;min-height:0}
.brand{padding:18px 18px 10px}
.brand h1{font-size:18px;margin:0}
.brand p{margin:4px 0 0;color:var(--muted);font-size:13px}
.search{margin:6px 14px 10px;padding:9px 12px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font:inherit;outline:none}
.search:focus{border-color:var(--accent)}
ol{list-style:none;margin:0;padding:0 8px 14px;overflow:auto;flex:1;counter-reset:n}
li button{all:unset;box-sizing:border-box;display:grid;grid-template-columns:28px 1fr;gap:2px 8px;width:100%;padding:9px 10px;border-radius:10px;cursor:pointer}
li button::before{counter-increment:n;content:counter(n);grid-row:span 2;align-self:center;color:var(--muted);font-size:12px;text-align:right;font-variant-numeric:tabular-nums}
li button:hover{background:var(--panel2)}
li button[aria-current=true]{background:color-mix(in srgb,var(--accent) 22%,transparent)}
li button[aria-current=true]::before{color:var(--accent2)}
.t{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.s{color:var(--muted);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
main{display:flex;flex-direction:column;min-width:0;min-height:0}
header{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--line);background:var(--panel)}
header .info{flex:1;min-width:0}
header .info b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
header .info span{color:var(--muted);font-size:13px}
.btn{all:unset;cursor:pointer;padding:8px 12px;border-radius:9px;background:var(--panel2);border:1px solid var(--line);font-size:14px;white-space:nowrap}
.btn:hover{border-color:var(--accent)}
.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
.menu{display:none}
.stage{flex:1;position:relative;background:#000}
iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff}
.hint{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);background:rgba(0,0,0,.72);color:#fff;padding:7px 12px;border-radius:9px;font-size:13px;pointer-events:none;transition:opacity .4s}
@media (max-width:820px){
  body{grid-template-columns:1fr}
  aside{position:fixed;inset:0 25% 0 0;z-index:5;transform:translateX(-102%);transition:transform .2s;box-shadow:0 0 40px rgba(0,0,0,.5)}
  body.open aside{transform:none}
  .menu{display:inline-block}
  .hide-sm{display:none}
}
</style>
</head>
<body>
<aside>
  <div class="brand"><h1>🎮 Аркада __GROUP__</h1><p>__COUNT__ игр учеников</p></div>
  <input class="search" id="q" type="search" placeholder="Поиск по игре или ученику" aria-label="Поиск">
  <ol id="list"></ol>
</aside>
<main>
  <header>
    <button class="btn menu" id="menu" aria-label="Список игр">☰</button>
    <div class="info"><b id="title"></b><span id="student"></span></div>
    <button class="btn" id="prev" title="Предыдущая игра (клавиша P)">← <span class="hide-sm">Пред.</span></button>
    <button class="btn" id="next" title="Следующая игра (клавиша N)"><span class="hide-sm">След.</span> →</button>
    <button class="btn" id="reload" title="Перезапустить игру (R)">↻</button>
    <button class="btn" id="full" title="Во весь экран (F)">⛶</button>
    <a class="btn primary hide-sm" id="open" target="_blank" rel="noopener">Открыть отдельно ↗</a>
  </header>
  <div class="stage">
    <iframe id="game" title="Игра" allow="fullscreen; autoplay; gamepad" allowfullscreen></iframe>
    <div class="hint" id="hint">Кликни по игре, чтобы управлять с клавиатуры</div>
  </div>
</main>
<script>
const GAMES = __GAMES__;
const $ = id => document.getElementById(id);
const list = $("list"), frame = $("game");
let current = 0;

GAMES.forEach((g, i) => {
  const li = document.createElement("li");
  const b = document.createElement("button");
  b.innerHTML = '<span class="t"></span><span class="s"></span>';
  b.querySelector(".t").textContent = g.title;
  b.querySelector(".s").textContent = g.student;
  b.onclick = () => { show(i); document.body.classList.remove("open"); };
  li.appendChild(b); list.appendChild(li); g.el = li;
});

function show(i) {
  current = (i + GAMES.length) % GAMES.length;
  const g = GAMES[current];
  frame.src = g.url;
  $("title").textContent = g.title;
  $("student").textContent = g.student + " · " + (current + 1) + " из " + GAMES.length;
  $("open").href = g.url;
  document.title = g.title + " — Аркада __GROUP__";
  GAMES.forEach((x, k) => x.el.querySelector("button").setAttribute("aria-current", k === current));
  g.el.scrollIntoView({block: "nearest"});
  if (location.hash.slice(1) !== g.id) history.replaceState(null, "", "#" + g.id);
  const hint = $("hint"); hint.style.opacity = 1; clearTimeout(show.t); show.t = setTimeout(() => hint.style.opacity = 0, 2500);
}
frame.addEventListener("load", () => { try { frame.contentWindow.focus(); } catch (e) {} });

$("prev").onclick = () => show(current - 1);
$("next").onclick = () => show(current + 1);
$("reload").onclick = () => show(current);
$("full").onclick = () => (frame.requestFullscreen || frame.webkitRequestFullscreen).call(frame);
$("menu").onclick = () => document.body.classList.toggle("open");
$("q").oninput = e => {
  const q = e.target.value.trim().toLowerCase();
  GAMES.forEach(g => g.el.hidden = q && !(g.title + " " + g.student).toLowerCase().includes(q));
};
document.addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT") return;
  const k = e.key.toLowerCase();
  if (k === "n" || k === "т") show(current + 1);
  else if (k === "p" || k === "з") show(current - 1);
  else if (k === "r" || k === "к") show(current);
  else if (k === "f" || k === "а") $("full").click();
});
window.addEventListener("hashchange", () => {
  const i = GAMES.findIndex(g => g.id === location.hash.slice(1));
  if (i >= 0 && i !== current) show(i);
});
const start = GAMES.findIndex(g => g.id === location.hash.slice(1));
show(start >= 0 ? start : 0);
</script>
</body>
</html>
"""

NOT_FOUND = """<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Страница не найдена</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f1117;color:#eef0f6;font:16px system-ui,sans-serif;text-align:center}a{color:#a78bfa}</style>
</head><body><div><h1>404</h1><p>Такой страницы нет.</p><p><a href="/">← В аркаду</a></p></div></body></html>
"""


def main():
    DIST.mkdir(exist_ok=True)
    games, warnings = collect()
    if not games:
        sys.exit("Игр не найдено")
    data = json.dumps(games, ensure_ascii=False, indent=1).replace("</", "<\\/")
    page = PAGE.replace("__GAMES__", data).replace("__GROUP__", html.escape(GROUP)).replace("__COUNT__", str(len(games)))
    (DIST / "index.html").write_text(page, encoding="utf-8")
    (DIST / "404.html").write_text(NOT_FOUND, encoding="utf-8")
    (DIST / ".nojekyll").write_text("", encoding="utf-8")
    (DIST / "robots.txt").write_text("User-agent: *\nAllow: /\n", encoding="utf-8")
    # служебные файлы Vercel (токены, настройки) не должны попасть на сайт
    (DIST / ".vercelignore").write_text(".env*\n.gitignore\n.vercel\n", encoding="utf-8")
    print(f"Собрано игр: {len(games)} → {DIST}")
    for g in games:
        print(f"  {g['student']:<26} {g['title']}  →  {g['url']}")
    if warnings:
        print("\nЗамечания:")
        for w in warnings:
            print("  •", w)


if __name__ == "__main__":
    main()
