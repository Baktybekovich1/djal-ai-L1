"use strict";
const $ = id => document.getElementById(id);
const SY = {P:"♟\uFE0E",N:"♞\uFE0E",B:"♝\uFE0E",R:"♜\uFE0E",Q:"♛\uFE0E",K:"♚\uFE0E"};
const VAL = {P:100,N:320,B:330,R:500,Q:900,K:0};
const D_N = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
const D_B = [[1,1],[1,-1],[-1,1],[-1,-1]], D_R = [[1,0],[-1,0],[0,1],[0,-1]];
const R = i => i >> 3, C = i => i & 7;
const opp = c => c === "w" ? "b" : "w";
const inb = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
const name = i => "abcdefgh"[C(i)] + (8 - R(i));

/* ================= ПРАВИЛА ================= */
function start(){
  const b = Array(64).fill(null), back = "RNBQKBNR";
  for (let c = 0; c < 8; c++){
    b[c] = "b" + back[c]; b[8 + c] = "bP"; b[48 + c] = "wP"; b[56 + c] = "w" + back[c];
  }
  return {b, t:"w", c:{wK:1,wQ:1,bK:1,bQ:1}, ep:-1, hm:0};
}

function attacked(b, sq, by){
  const r = R(sq), c = C(sq), pr = r + (by === "w" ? 1 : -1);
  for (const dc of [-1, 1]) if (inb(pr, c + dc) && b[pr * 8 + c + dc] === by + "P") return true;
  for (const [dr, dc] of D_N) if (inb(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === by + "N") return true;
  for (const [dr, dc] of [...D_B, ...D_R]) if (inb(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === by + "K") return true;
  for (const [ds, ts] of [[D_B, "BQ"], [D_R, "RQ"]])
    for (const [dr, dc] of ds){
      let rr = r + dr, cc = c + dc;
      while (inb(rr, cc)){
        const p = b[rr * 8 + cc];
        if (p){ if (p[0] === by && ts.includes(p[1])) return true; break; }
        rr += dr; cc += dc;
      }
    }
  return false;
}

function pseudo(s, i){
  const b = s.b, p = b[i], col = p[0], t = p[1], r = R(i), c = C(i), out = [];
  const add = (to, x = {}) => out.push({f:i, t:to, ...x});
  if (t === "P"){
    const d = col === "w" ? -1 : 1, sr = col === "w" ? 6 : 1, pr = col === "w" ? 0 : 7;
    const mv = (to, x) => {
      if (R(to) === pr) for (const q of "QRBN") add(to, {...x, p:q}); else add(to, x);
    };
    if (inb(r + d, c) && !b[(r + d) * 8 + c]){
      mv((r + d) * 8 + c, {});
      if (r === sr && !b[(r + 2 * d) * 8 + c]) add((r + 2 * d) * 8 + c, {dp:1});
    }
    for (const dc of [-1, 1]){
      if (!inb(r + d, c + dc)) continue;
      const to = (r + d) * 8 + c + dc;
      if (b[to] && b[to][0] !== col) mv(to, {});
      else if (to === s.ep) add(to, {e:1});
    }
  } else if (t === "N" || t === "K"){
    for (const [dr, dc] of t === "N" ? D_N : [...D_B, ...D_R]){
      if (!inb(r + dr, c + dc)) continue;
      const to = (r + dr) * 8 + c + dc;
      if (!b[to] || b[to][0] !== col) add(to);
    }
    if (t === "K"){
      const row = col === "w" ? 7 : 0, o = opp(col), k = row * 8;
      if (i === k + 4 && !attacked(b, i, o)){
        if (s.c[col + "K"] && !b[k + 5] && !b[k + 6] && b[k + 7] === col + "R" && !attacked(b, k + 5, o)) add(k + 6, {ca:"K"});
        if (s.c[col + "Q"] && !b[k + 3] && !b[k + 2] && !b[k + 1] && b[k] === col + "R" && !attacked(b, k + 3, o)) add(k + 2, {ca:"Q"});
      }
    }
  } else {
    for (const [dr, dc] of t === "B" ? D_B : t === "R" ? D_R : [...D_B, ...D_R]){
      let rr = r + dr, cc = c + dc;
      while (inb(rr, cc)){
        const to = rr * 8 + cc;
        if (!b[to]) add(to); else { if (b[to][0] !== col) add(to); break; }
        rr += dr; cc += dc;
      }
    }
  }
  return out;
}

function apply(s, m){
  const b = s.b.slice(), p = b[m.f], col = p[0], c = {...s.c};
  const capture = b[m.t] || m.e;
  b[m.t] = m.p ? col + m.p : p; b[m.f] = null;
  if (m.e) b[m.t + (col === "w" ? 8 : -8)] = null;
  if (m.ca){
    const k = (col === "w" ? 7 : 0) * 8;
    if (m.ca === "K"){ b[k + 5] = b[k + 7]; b[k + 7] = null; } else { b[k + 3] = b[k]; b[k] = null; }
  }
  if (p[1] === "K"){ c[col + "K"] = 0; c[col + "Q"] = 0; }
  for (const q of [m.f, m.t]){ if (q === 63) c.wK = 0; if (q === 56) c.wQ = 0; if (q === 7) c.bK = 0; if (q === 0) c.bQ = 0; }
  return {b, t:opp(s.t), c, ep:m.dp ? (m.f + m.t) / 2 : -1, hm:(p[1] === "P" || capture) ? 0 : s.hm + 1};
}

const kingSq = (b, col) => b.indexOf(col + "K");
const inCheck = s => attacked(s.b, kingSq(s.b, s.t), opp(s.t));
function legal(s, capsOnly){
  const out = [];
  for (let i = 0; i < 64; i++){
    const p = s.b[i];
    if (!p || p[0] !== s.t) continue;
    for (const m of pseudo(s, i)){
      if (capsOnly && !s.b[m.t] && !m.e && !m.p) continue;
      const n = apply(s, m);
      if (!attacked(n.b, kingSq(n.b, s.t), n.t)) out.push(m);
    }
  }
  return out;
}

function insufficient(b){
  const rest = b.filter(p => p && p[1] !== "K");
  if (!rest.length) return true;
  if (rest.length === 1 && "NB".includes(rest[0][1])) return true;
  if (rest.length === 2 && rest.every(p => p[1] === "B")){
    const sq = b.map((p, i) => p && p[1] === "B" ? (R(i) + C(i)) % 2 : -1).filter(x => x >= 0);
    return sq[0] === sq[1];
  }
  return false;
}
const posKey = s => s.b.map(p => p || ".").join("") + s.t + s.c.wK + s.c.wQ + s.c.bK + s.c.bQ + s.ep;

/* ================= КОМПЬЮТЕР ================= */
function evalS(s){
  let v = 0, mat = 0, bishops = {w:0, b:0};
  for (const p of s.b) if (p && p[1] !== "K" && p[1] !== "P") mat += VAL[p[1]];
  const endgame = mat < 2600;
  for (let i = 0; i < 64; i++){
    const p = s.b[i]; if (!p) continue;
    const w = p[0] === "w", t = p[1];
    const cen = 7 - Math.abs(3.5 - C(i)) - Math.abs(3.5 - R(i));
    const adv = w ? 7 - R(i) : R(i);
    let x = VAL[t];
    if (t === "P") x += cen * 3 + adv * adv * 2;
    else if (t === "N") x += cen * 6;
    else if (t === "B"){ x += cen * 4; bishops[p[0]]++; }
    else if (t === "R") x += (adv === 6 ? 25 : 0);
    else if (t === "Q") x += cen;
    else x += endgame ? cen * 8 : ((w ? R(i) === 7 : R(i) === 0) ? 20 : -adv * 10) - Math.abs(3.5 - C(i)) * 2 + (C(i) < 3 || C(i) > 5 ? 12 : 0);
    v += w ? x : -x;
  }
  if (bishops.w > 1) v += 30;
  if (bishops.b > 1) v -= 30;
  return v;
}
let useQ = false;
const sgn = s => s.t === "w" ? 1 : -1;
function order(s, ms){
  return ms.map(m => [m, (s.b[m.t] ? VAL[s.b[m.t][1]] * 10 - VAL[s.b[m.f][1]] : 0) + (m.p === "Q" ? 800 : 0) + (m.e ? 900 : 0)])
    .sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
function qs(s, a, b, q){
  const stand = sgn(s) * evalS(s);
  if (q >= 4 || stand >= b) return stand;
  if (stand > a) a = stand;
  for (const m of order(s, legal(s, true))){
    const v = -qs(apply(s, m), -b, -a, q + 1);
    if (v >= b) return v;
    if (v > a) a = v;
  }
  return a;
}
function nm(s, d, a, b, ply){
  const ms = legal(s);
  if (!ms.length) return inCheck(s) ? -1e5 + ply : 0;
  if (s.hm >= 100 || insufficient(s.b)) return 0;
  if (d <= 0) return useQ ? qs(s, a, b, 0) : sgn(s) * evalS(s);
  for (const m of order(s, ms)){
    const v = -nm(apply(s, m), d - 1, -b, -a, ply + 1);
    if (v >= b) return v;
    if (v > a) a = v;
  }
  return a;
}
const LEVELS = [{d:1, noise:260, q:false}, {d:2, noise:10, q:false}, {d:4, noise:0, q:true}];
function aiMove(s, lvl){
  const L = LEVELS[lvl];
  useQ = L.q;
  let ms = legal(s);
  ms.sort(() => Math.random() - .5);
  ms = order(s, ms);
  let best = null, bv = -Infinity;
  for (const m of ms){
    const child = apply(s, m);
    let v;
    if (!legal(child).length) v = inCheck(child) ? 1e5 : 0;
    else v = -nm(child, L.d - 1, -Infinity, L.noise ? Infinity : -bv + 1, 1);
    v += Math.random() * L.noise;
    if (v > bv){ bv = v; best = m; }
  }
  return best;
}

/* ================= ИНТЕРФЕЙС ================= */
let S, hist, last, sel, targets, moves, caps, keys, LM, over, busy, flipped, epoch = 0;
const mode = () => $("mode").value;
const aiColor = () => opp($("color").value);
const humanTurn = () => mode() === "two" || S.t === $("color").value;

function newGame(){
  epoch++; busy = false;
  S = start(); hist = []; last = null; sel = -1; targets = []; moves = []; caps = []; keys = [posKey(S)];
  flipped = mode() === "ai" && $("color").value === "b";
  $("end").hidden = true;
  update();
}

function result(){
  LM = legal(S);
  if (!LM.length) return inCheck(S)
    ? {t:"Мат", x:`Победили ${S.t === "w" ? "чёрные" : "белые"}.`}
    : {t:"Пат", x:"Ходов нет, но король не под шахом. Ничья."};
  if (insufficient(S.b)) return {t:"Ничья", x:"Недостаточно фигур для мата."};
  if (S.hm >= 100) return {t:"Ничья", x:"Правило 50 ходов: ни взятий, ни ходов пешками."};
  if (keys.filter(k => k === keys[keys.length - 1]).length >= 3) return {t:"Ничья", x:"Позиция повторилась три раза."};
  return null;
}

function update(){
  const res = result();
  over = !!res;
  render();
  if (res){
    $("status").textContent = res.t + ". " + res.x;
    $("endTitle").textContent = res.t; $("endText").textContent = res.x;
    $("end").hidden = false; $("endNew").focus();
    return;
  }
  $("status").textContent = (inCheck(S) ? "Шах! " : "") + `Ход ${S.t === "w" ? "белых" : "чёрных"}`;
  maybeAI();
}

function capsView(color){ // фигуры, взятые игроком color
  const taken = caps.filter(p => p[0] === opp(color)).sort((a, b) => VAL[b[1]] - VAL[a[1]]);
  const sum = col => caps.filter(p => p[0] === opp(col)).reduce((n, p) => n + VAL[p[1]], 0);
  const diff = (sum(color) - sum(opp(color))) / 100;
  return taken.map(p => `<span class="pc ${p[0]}">${SY[p[1]]}</span>`).join("") + (diff > 0 ? `<small>+${diff}</small>` : "");
}

function render(){
  const ck = inCheck(S) ? kingSq(S.b, S.t) : -1, rows = [...Array(8).keys()], cols = rows.slice();
  if (flipped){ rows.reverse(); cols.reverse(); }
  let html = "";
  rows.forEach((r, vr) => cols.forEach((c, vc) => {
    const i = r * 8 + c, p = S.b[i], tg = targets.find(m => m.t === i);
    const cls = ["sq", (r + c) % 2 ? "d" : "l", last && (i === last.f || i === last.t) ? "last" : "",
      i === sel ? "sel" : "", i === ck ? "chk" : "", tg ? (p || tg.e ? "cap" : "dot") : ""].filter(Boolean).join(" ");
    html += `<div class="${cls}" data-i="${i}" tabindex="0" role="gridcell" aria-label="${name(i)}${p ? ", " + p : ""}">` +
      (vc === 0 ? `<span class="lab r">${8 - r}</span>` : "") + (vr === 7 ? `<span class="lab f">${"abcdefgh"[c]}</span>` : "") +
      (p ? `<span class="pc ${p[0]}">${SY[p[1]]}</span>` : "") + `</div>`;
  }));
  $("board").innerHTML = html;

  const bottom = flipped ? "b" : "w", top = opp(bottom), nm = c => {
    const n = c === "w" ? "Белые" : "Чёрные";
    return mode() === "ai" ? n + (c === aiColor() ? " (компьютер)" : " (вы)") : n;
  };
  $("topWho").textContent = nm(top); $("botWho").textContent = nm(bottom);
  $("topCaps").innerHTML = capsView(top); $("botCaps").innerHTML = capsView(bottom);

  $("moves").innerHTML = Array.from({length:Math.ceil(moves.length / 2)}, (_, k) =>
    `<li><b>${k + 1}.</b><span>${moves[2 * k]}</span><span>${moves[2 * k + 1] || ""}</span></li>`).join("");
  $("moves").scrollTop = 1e6;
  $("levelBox").hidden = $("colorBox").hidden = mode() === "two";
  $("undo").disabled = busy || !hist.length;
}

function san(p, m, cap){
  if (m.ca) return m.ca === "K" ? "0-0" : "0-0-0";
  return (p[1] === "P" ? "" : p[1]) + name(m.f) + (cap ? "x" : "–") + name(m.t) + (m.p ? "=" + m.p : "");
}

function play(m){
  hist.push({S, last, n:moves.length, k:keys.length, c:caps.length});
  const p = S.b[m.f], taken = m.e ? S.b[m.t + (p[0] === "w" ? 8 : -8)] : S.b[m.t];
  if (taken) caps.push(taken);
  const text = san(p, m, taken);
  S = apply(S, m); keys.push(posKey(S));
  last = m; sel = -1; targets = [];
  const hasMoves = legal(S).length > 0, chk = inCheck(S);
  moves.push(text + (chk ? (hasMoves ? "+" : "#") : ""));
  update();
}

function maybeAI(){
  if (over || mode() !== "ai" || S.t !== aiColor()) return;
  const ep = epoch; busy = true;
  $("status").textContent = "Компьютер думает…";
  $("undo").disabled = true;
  setTimeout(() => {
    if (ep !== epoch) return;
    const m = aiMove(S, +$("level").value);
    busy = false;
    if (m) play(m);
  }, 80);
}

function choosePromotion(options, color){
  return new Promise(res => {
    $("promoChoices").innerHTML = options.map(q =>
      `<button class="choice" data-q="${q}" aria-label="${q}"><span class="pc ${color}">${SY[q]}</span></button>`).join("");
    $("promo").hidden = false;
    $("promoChoices").firstChild.focus();
    $("promoChoices").onclick = e => {
      const b = e.target.closest(".choice"); if (!b) return;
      $("promo").hidden = true; res(b.dataset.q);
    };
  });
}

$("board").addEventListener("click", async e => {
  const el = e.target.closest(".sq");
  if (!el || over || busy || !humanTurn()) return;
  const i = +el.dataset.i, ms = targets.filter(x => x.t === i);
  if (ms.length){
    let m = ms[0];
    if (ms.length > 1){
      const q = await choosePromotion(ms.map(x => x.p), S.t);
      m = ms.find(x => x.p === q);
    }
    return play(m);
  }
  const p = S.b[i];
  if (p && p[0] === S.t && i !== sel){ sel = i; targets = LM.filter(x => x.f === i); }
  else { sel = -1; targets = []; }
  render();
});
$("board").addEventListener("keydown", e => {
  if (e.key === "Enter" || e.key === " "){ e.preventDefault(); e.target.click(); }
});

$("undo").addEventListener("click", () => {
  if (busy || !hist.length) return;
  let h = hist.pop();
  if (mode() === "ai" && h.S.t !== $("color").value && hist.length) h = hist.pop();
  S = h.S; last = h.last; moves.length = h.n; keys.length = h.k; caps.length = h.c;
  sel = -1; targets = []; epoch++;
  $("end").hidden = true;
  update();
});
$("flip").addEventListener("click", () => { flipped = !flipped; render(); });
$("newGame").addEventListener("click", newGame);
$("endNew").addEventListener("click", newGame);
$("endClose").addEventListener("click", () => { $("end").hidden = true; });
$("mode").addEventListener("change", newGame);
$("color").addEventListener("change", newGame);
newGame();
