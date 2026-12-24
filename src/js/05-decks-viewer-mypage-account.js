/* ================= decks ================= */
S.deckEdit = { id: null, cards: {} };
function myDecks(){ return S.decks.filter(d => isMine(d, "owner")); }
function allDeckOptions(){ const sd = typeof sealedDeckObj === "function" ? sealedDeckObj() : null; return [...builtinDecks(), ...myDecks(), ...(sd ? [sd] : [])]; }
// デッキのマナ: false / true（毎ターン増える）/ "zone"（デュエマ式）/ "land"（MTG式）
const deckManaVal = d => !(d && d.mana) ? false : d.mz ? (d.landOnly ? "land" : "zone") : true;
function deckKindNow(){ const m = $("#deckMana"), z = $("#deckZone"), l = $("#deckLand"); return !(m && m.checked) ? false : z && z.checked ? (l && l.checked ? "land" : "zone") : true; }
function syncDeckZone(){ const r = $("#deckZoneRow"); if (r) r.hidden = !$("#deckMana").checked; const lr = $("#deckLandRow"); if (lr) lr.hidden = !$("#deckZone").checked; }
["#deckMana", "#deckZone", "#deckLand"].forEach(q => { const el = $(q); if (el) el.addEventListener("change", () => { syncDeckZone(); if (typeof renderDeck === "function") renderDeck(); }); });
function deckCount(){ return Object.entries(S.deckEdit.cards).reduce((a, [id, k]) => a + (isEx(S.cards.get(id)) ? 0 : k), 0); }
function deckExCount(){ return Object.entries(S.deckEdit.cards).reduce((a, [id, k]) => a + (isEx(S.cards.get(id)) ? k : 0), 0); }
function deckMonsters(){ return Object.entries(S.deckEdit.cards).reduce((a, [id, k]) => a + (cardType(S.cards.get(id)) === "monster" && !isEx(S.cards.get(id)) ? k : 0), 0); }
function renderDeck(){
  { const n = deckCount(), sp = $("#deckSpire").checked, ok = sp || (n >= MIN_DECK && deckMonsters() > 0); $("#deckFloatMeter").textContent = sp ? `${n}枚（スパイアデッキは枚数自由）` : `${n}枚（モンスター ${deckMonsters()}）${ok ? "" : "　20枚以上にしてね"}`; $("#deckFloat").classList.toggle("ng", !ok); }
  { const kc = S.deckEdit.key && S.deckEdit.cards[S.deckEdit.key] && S.cards.get(S.deckEdit.key); $("#deckKeyNote").textContent = kc ? `キーカード（サムネ）：「${kc.name}」` : "カードを押して「★ キーカードにする」でサムネを決められます"; }
  const sel = $("#deckEditSel"); const cur = S.deckEdit.id || "";
  sel.innerHTML = `<option value="">＋ 新しいデッキ</option>` + myDecks().map(d => `<option value="${esc(d.id)}">${esc(d.name)}${d.mana ? "【コスト】" : ""}（${d.cards.length}枚）</option>`).join("");
  sel.value = cur;
  const n = deckCount(), sp = $("#deckSpire").checked, ok = sp || (n >= MIN_DECK && deckMonsters() > 0);
  const m = $("#deckMeter"); m.textContent = (sp ? `${n}枚（スパイアデッキは枚数自由）` : `${n}枚（モンスター ${deckMonsters()}）`) + (deckExCount() ? `＋EX ${deckExCount()}枚` : ""); m.className = "meter " + (ok ? "ok" : "ng");
  $("#btnDeckDel").hidden = !S.deckEdit.id;
  { const ids = []; for (const [id, k] of Object.entries(S.deckEdit.cards)) for (let i = 0; i < k; i++) ids.push(id); $("#deckView").innerHTML = deckViewHTML(ids, $("#deckMana").checked); $("#deckStats").innerHTML = deckStatsHTML(ids, $("#deckMana").checked, $("#deckShield").checked && !$("#deckSpire").checked); $("#deckViewNote").textContent = `${ids.length}枚・押すとくわしく見られる`; }
  const pool0 = [...S.userCards].filter(c => owns(c.id) || S.deckEdit.cards[c.id] || isBorrowed(c.id)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).concat(S.starters).filter(c => !c.token || S.deckEdit.cards[c.id]);
  const pool = sortCards(pool0.filter(c => matchCard(c, S.filt.deck) && (fitsDeck(c, deckKindNow()) || S.deckEdit.cards[c.id])), S.filt.deck.sort);
  S.deckPoolIds = pool.map(c => c.id);
  setCount("deck", pool.length, pool0.length);
  fillChunked($("#deckPool"), JSON.stringify([S.filt.deck, deckKindNow()]), "", pool.map(c => {
    const k = famCount(c.id), lim = cardLimit(c), shown = k ? card(famPick(c.id)) : c;
    return `<div class="pool-item${k ? " in-deck" : ""}${isBorrowed(c.id) ? " borrowed" : ""}">${isBorrowed(c.id) ? `<span class="borrow-tag" title="持っていないけど、このデッキでは借りて使える">借りもの</span>` : ""}${cardHTML(shown, "sm", "", { mana: $("#deckMana").checked })}<div class="cnt"><button class="small" data-dm="${esc(c.id)}" ${k ? "" : "disabled"} aria-label="へらす">−</button><b>${k}/${lim || "∞"}</b><button class="small" data-dp="${esc(c.id)}" ${lim && k >= lim ? "disabled" : ""} aria-label="ふやす">＋</button></div></div>`;
  }), `<p class="muted">条件に合うカードがありません。</p>`);
}
$("#deckMana").addEventListener("change", renderDeck);
$("#deckView").addEventListener("click", e => stripClick(e, "deck"));
// スマホ: 下から出るシートのひらく／とじる
function deckSheet(open){ $("#deckViewBox").classList.toggle("sheet-open", !!open); $("#deckSheetBg").hidden = !open; if (open) $("#deckViewBox").open = true; }
$("#btnDeckSheet").addEventListener("click", () => deckSheet(!$("#deckViewBox").classList.contains("sheet-open")));
$("#btnDeckSheetX").addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); deckSheet(false); });
$("#deckSheetBg").addEventListener("click", () => deckSheet(false));
$("#deckViewBox").open = ls.get("cb_dkv", true) !== false;
$("#deckViewBox").addEventListener("toggle", () => ls.set("cb_dkv", $("#deckViewBox").open));
$("#deckSpire").addEventListener("change", () => { if ($("#deckSpire").checked){ $("#deckShield").checked = false; $("#deckMull").checked = false; } $("#deckSpcRow").hidden = !$("#deckSpire").checked; renderDeck(); });
// シールドデッキとスパイアデッキはいっしょに使えない
$("#deckShield").addEventListener("change", () => { if ($("#deckShield").checked){ $("#deckSpire").checked = false; $("#deckSpcRow").hidden = true; } renderDeck(); });
$("#deckEditSel").addEventListener("change", e => {
  const d = S.decks.find(x => x.id === e.target.value);
  S.deckEdit = { id: d ? d.id : null, cards: {}, key: (d && d.key) || null, borrow: d && Array.isArray(d.borrow) ? d.borrow.slice() : [] };
  if (d) d.cards.forEach(id => S.deckEdit.cards[id] = (S.deckEdit.cards[id] || 0) + 1);
  $("#deckName").value = d ? d.name : "";
  $("#deckMana").checked = !!(d && d.mana); $("#deckZone").checked = !!(d && d.mz); $("#deckLand").checked = !!(d && d.landOnly); syncDeckZone(); $("#deckSpire").checked = !!(d && d.spire); $("#deckSpc").value = d && d.spc === "silent" ? "silent" : ""; $("#deckSpcRow").hidden = !$("#deckSpire").checked;
  $("#deckShield").checked = !!(d && d.shield && !d.spire); $("#deckNolim").checked = !!(d && d.nolim); $("#deckMull").checked = !!(d && d.mull && !d.spire);
  renderDeck();
});
// スキン違いは同じカードとして数える（枚数制限もまとめて）
const famIds = id => Object.keys(S.deckEdit.cards).filter(k => skinBase(k) === skinBase(id));
const famCount = id => famIds(id).reduce((t, k) => t + (S.deckEdit.cards[k] || 0), 0);
const famPick = id => famIds(id).sort((a, b) => (S.deckEdit.cards[b] || 0) - (S.deckEdit.cards[a] || 0))[0] || id;
function famAdd(id, d){
  const lim = cardLimit(S.cards.get(skinBase(id))), tot = famCount(id);
  if (d > 0){ if (lim && tot >= lim) return; const t = S.deckEdit.cards[id] ? id : famPick(id); S.deckEdit.cards[t] = (S.deckEdit.cards[t] || 0) + 1; return; }
  const t = S.deckEdit.cards[id] ? id : famIds(id)[0]; if (!t) return; S.deckEdit.cards[t] = Math.max(0, (S.deckEdit.cards[t] || 0) - 1); if (!S.deckEdit.cards[t]) delete S.deckEdit.cards[t];
}
// デッキの中のこのカードを、ぜんぶ同じスキンにする
function famSkin(id, to){
  const tot = famCount(id), keyIn = S.deckEdit.key && skinBase(S.deckEdit.key) === skinBase(id);
  famIds(id).forEach(k => delete S.deckEdit.cards[k]); if (tot) S.deckEdit.cards[to] = tot; if (keyIn) S.deckEdit.key = to;
}
$("#deckPool").addEventListener("click", e => {
  const p = e.target.closest("[data-dp]"), m = e.target.closest("[data-dm]");
  if (p) famAdd(p.dataset.dp, 1);
  if (m) famAdd(m.dataset.dm, -1);
  if (!p && !m) return;
  renderDeck();
  const id = p ? p.dataset.dp : m.dataset.dm;
  const plus = $("#deckPool").querySelector('[data-dp="' + CSS.escape(id) + '"]');
  if (!plus) return;
  const counter = plus.closest(".cnt"), minus = counter.querySelector("[data-dm]");
  const target = p ? plus : minus;
  if (!e.detail) (target.disabled ? (p ? minus : plus) : target).focus({preventScroll:true});
  if (!lowMotion.matches && counter.animate){
    counter.querySelector("b").animate([
      { transform:"translateY(" + (p ? 6 : -6) + "px)", opacity:.4 },
      { transform:"translateY(0) scale(1.2)", offset:.5 },
      { transform:"scale(1)", opacity:1 }
    ], {duration:260, easing:"ease-out"});
  }
});
// 借りもの: 持っていないけど、このデッキの中でだけ使えるカード（ほかの人のデッキをコピーしたとき）
const isBorrowed = id => !!(S.deckEdit && (S.deckEdit.borrow || []).includes(id) && !owns(id));
$("#btnDeckSave").addEventListener("click", async () => {
  if (!$("#deckSpire").checked && deckCount() < MIN_DECK){ toast(`デッキは${MIN_DECK}枚以上にしてね`); return; }
  if (!$("#deckSpire").checked && !deckMonsters()){ toast("モンスターを1枚以上入れてね"); return; }
  const name = $("#deckName").value.trim() || "マイデッキ";
  const cards = []; for (const [id, k] of Object.entries(S.deckEdit.cards)) for (let i = 0; i < k; i++) cards.push(id);
  const limitIssue = deckLimitIssue(cards); if (limitIssue){ toast(limitIssue); return; }
  if (cards.some(id => !S.cards.has(id) || (!owns(id) && !isBorrowed(id)))){ toast("使えないカードが入っています。デッキを編集してね"); return; }
  const id = S.deckEdit.id || uid("d");
  try{ await saveDeckDoc(id, { name, owner: S.name, ownerId: (S.decks.find(d => d.id === id) || {}).ownerId || S.uid || null, cards, mz: $("#deckMana").checked && $("#deckZone").checked ? true : null, landOnly: $("#deckMana").checked && $("#deckZone").checked && $("#deckLand").checked ? true : null, mana: $("#deckMana").checked, spire: $("#deckSpire").checked, spc: $("#deckSpire").checked && $("#deckSpc").value === "silent" ? "silent" : null, shield: $("#deckShield").checked && !$("#deckSpire").checked ? true : null, nolim: $("#deckNolim").checked ? true : null, mull: $("#deckMull").checked && !$("#deckSpire").checked ? true : null, key: S.deckEdit.key && S.deckEdit.cards[S.deckEdit.key] ? S.deckEdit.key : null, borrow: (b => b.length ? b : null)([...new Set(cards.filter(id => !owns(id)))]), updatedAt: Date.now() }); S.deckEdit.id = id; ls.set("cb_deck", id); toast("デッキを保存しました"); renderDeck(); }
  catch(e){ writeErr(e); }
});
let deckDelArm = false;
$("#btnDeckDel").addEventListener("click", async () => {
  if (!deckDelArm){ deckDelArm = true; $("#btnDeckDel").textContent = "本当に消す"; setTimeout(() => { deckDelArm = false; $("#btnDeckDel").textContent = "このデッキを消す"; }, 3000); return; }
  deckDelArm = false; $("#btnDeckDel").textContent = "このデッキを消す";
  try{ await deleteDeckDoc(S.deckEdit.id); S.deckEdit = { id: null, cards: {} }; $("#deckName").value = ""; $("#deckMana").checked = false; $("#deckSpire").checked = false; $("#deckSpc").value = ""; $("#deckSpcRow").hidden = true; $("#deckShield").checked = false; $("#deckNolim").checked = false; $("#deckMull").checked = false; toast("デッキを消しました"); renderDeck(); } catch(e){ writeErr(e); }
});

/* ================= card viewer ================= */
// big card + details, opened by clicking a card in the deck editor or the card list; ‹ › moves through that list
const CV = { ctx: null, ids: [], i: 0 };
function openCardView(ctx, ids, i){ if (!ids || !ids.length || i < 0 || i >= ids.length) return; Object.assign(CV, { ctx, ids: ids.slice(), i }); renderCardView(); }
function closeCardView(){ const v = $("#cardView"); v.classList.remove("ga-viewer");document.documentElement.classList.remove("ga-lock"); v.hidden = true; v.innerHTML = ""; CV.ctx = null; }
// 変更履歴（カード工房で直して保存したときに残る、直す前のすがた）
function histHTML(c){
  const H = Array.isArray(c.hist) ? c.hist.filter(h => h && h.t) : []; if (!H.length) return "";
  const day = t => { const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };
  const rows = H.map(h => `<li><div class="note">${day(h.t)}${h.by ? `・${esc(h.by)}` : ""} より前</div><b>${esc(h.name)}</b>${h.atk != null ? `　ATK ${esc(String(h.atk))}` : ""}${h.cost != null ? `　コスト ${esc(String(h.cost))}` : ""}${h.text ? `<div class="cv-hist-t">${esc(h.text)}</div>` : ""}</li>`).join("");
  return `<details class="cv-hist"><summary>変更履歴（${H.length}）</summary><ul>${rows}</ul></details>`;
}
function renderCardView(){
  const c = S.cards.get(CV.ids[CV.i]); if (!c){ closeCardView(); return; }
  const t = cardType(c), mana = CV.ctx === "deck" ? $("#deckMana").checked : CV.ctx === "list" && (S.filt.gal || {}).dm === "normal" ? false : undefined, ft = fxText(c, true), lim = cardLimit(c), rows = [];
  rows.push(["種類", typeLabel(c)]);
  if (t === "monster") rows.push(["ATK", fmtN(baseAtk(c))]);
  if (t === "equip") rows.push(["ATK", `${(c.eqN || 0) >= 0 ? "+" : "−"}${Math.abs(c.eqN || 0)}`], ["装備コスト", String(eqCostOf(c))]);
  if (t === "monster") rows.push(["装備キャパ", String(eqCapOf(c)) + (hasEqCap(c) ? "" : "（ATK÷100）")]);
  if (hasCost(c) && mana !== false) rows.push(["コスト", String(costLabel(c))]);
  if (!c.starter) rows.push(["使えるデッキ", DECK_LABEL[deckModeOf(c)]]);
  rows.push(["デッキ上限", lim ? `${lim}枚まで` : "制限なし"]);
  if (tagsOf(c).length) rows.push(["タグ", tagsOf(c).map(t => "#" + t).join(" ")]);
  rows.push(["作った人", c.author || "？"]);
  let text = "", auto = "";
  { const et = t === "equip" ? eqText(c) : monAbsText(c); if (et) auto += `<p class="cv-fx">${kwLink(esc(et))}</p>`; }
  if (ft) auto += `<p class="cv-fx">${tkLink(esc(ft))}</p>`;
  if (exhausts(c)) auto += `<p class="cv-fx">廃棄</p>`;
  if (freeText(c)) text = `<p>${rubyHTML(c.effect)}</p>` + (auto ? `<p class="cv-cap">本来の効果</p>${auto}` : "");
  else text = auto;
  if (!text) text = `<p class="muted">効果なし</p>`;
  if (c.flavor) text += `<p class="cv-flv">${rubyHTML(c.flavor)}</p>`;
  let foot = "";
  if (CV.ctx === "deck"){
    const k = famCount(c.id), sk = skinsOf(c.id), bid = skinBase(c.id);
    const skinRow = sk.length ? `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px"><span class="note">スキン</span>${[{ id: bid, name: "もとの見た目" }, ...sk.map(s => ({ id: bid + "~" + s.key, name: s.name || "スキン" }))].map(x => `<button class="small${x.id === c.id ? " primary" : ""}" data-cv="skin" data-cvskin="${esc(x.id)}">${esc(x.name)}</button>`).join("")}</div>` : "";
    foot = `${skinRow}<div class="cv-foot"><span>デッキに入っている枚数　<b>${k}</b> / ${lim || "∞"}</span><div class="row">${k ? (S.deckEdit.key === c.id ? `<span class="note">★ キーカード</span>` : `<button class="small" data-cv="key">★ キーカードにする</button>`) : ""}<button class="danger" data-cv="minus" ${k ? "" : "disabled"}>− へらす</button><button class="primary" data-cv="plus" ${lim && k >= lim ? "disabled" : ""}>＋ ふやす</button></div></div>`;
  }
  $("#cardView").innerHTML = `<div class="cv-box" role="dialog" aria-label="カード詳細">
    <button class="cv-x ghost" data-cv="close" aria-label="とじる">×</button>
    <button class="cv-nav prev" data-cv="prev" ${CV.i ? "" : "disabled"} aria-label="前のカード">‹</button>
    <div class="cv-card">${cardHTML(c, "", "", mana === undefined ? {} : { mana })}</div>
    <div class="cv-info"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><h2>${rubyHTML(c.nameRuby || c.name)}</h2><div class="row" style="gap:6px">${blocksOf(c).length ? `<button class="small" data-cv="fxcopy" title="このカードの効果ブロックをコピーして、カード工房で貼りつける">効果をコピー</button>` : ""}<button class="small" data-cv="shot" title="このカードを画像（PNG）で保存">📷 画像で保存</button></div></div><dl class="cv-dl">${lvAttrRowsIn(rows, c).map(([k, v, h]) => `<dt>${k}</dt><dd>${h || tkLink(esc(v))}</dd>`).join("")}</dl><h3>テキスト</h3><div class="cv-text">${text}</div>${histHTML(c)}${foot}</div>
    <button class="cv-nav next" data-cv="next" ${CV.i < CV.ids.length - 1 ? "" : "disabled"} aria-label="次のカード">›</button>
    <div class="cv-pos">${CV.i + 1} / ${CV.ids.length}</div></div>`;
  const viewer=$("#cardView");
  const galleryView=CV.ctx==="list" && S.tab==="make" && S.makeView==="gal";
  viewer.classList.toggle("ga-viewer",galleryView);
  if(galleryView){
    document.documentElement.classList.add("ga-lock");
    viewer.querySelector(".cv-info .row .row").insertAdjacentHTML("afterbegin",archiveStar(c,archiveStars()));
  }
  $("#cardView").hidden = false;
  upgradeArt($("#cardView"));
}
$("#cardView").addEventListener("click", e => {
  if (e.target === e.currentTarget){ closeCardView(); return; }
  const b = e.target.closest("[data-cv]"); if (!b) return;
  const k = b.dataset.cv, id = CV.ids[CV.i];
  if (k === "skin"){ const to = b.dataset.cvskin; famSkin(id, to); CV.ids[CV.i] = to; renderDeck(); renderCardView(); return; }
  if (k === "close"){ closeCardView(); return; }
  if (k === "shot"){ saveCardImage(card(id)); return; }
  if (k === "fxcopy"){ const c = card(id); if (bkClipSet(blocksOf(c), c.name)){ bkSync(); toast("効果をコピーしました。カード工房の「📋 貼りつけ」で使えます"); } return; }
  if (k === "prev" && CV.i > 0){ CV.i--; renderCardView(); }
  if (k === "next" && CV.i < CV.ids.length - 1){ CV.i++; renderCardView(); }
  if (k === "key"){ S.deckEdit.key = id; renderDeck(); renderCardView(); toast("キーカードにしました（デッキを保存すると反映）"); return; }
  if (k === "plus" || k === "minus"){
    famAdd(id, k === "plus" ? 1 : -1);
    renderDeck(); renderCardView();
  }
});
document.addEventListener("keydown", e => {
  if ($("#cardView").hidden) return;
  if (e.key === "Escape") closeCardView();
  if (e.key === "ArrowLeft") $("#cardView [data-cv=prev]")?.click();
  if (e.key === "ArrowRight") $("#cardView [data-cv=next]")?.click();
});
$("#deckPool").addEventListener("click", e => {
  if (e.target.closest("button")) return;
  const it = e.target.closest(".pool-item"); if (!it) return;
  openCardView("deck", S.deckPoolIds, [...$("#deckPool").querySelectorAll(".pool-item")].indexOf(it));
});
$("#gallery").addEventListener("click", e => {
  if (e.target.closest("button")) return;
  const it = e.target.closest(".g-item"); if (!it || !e.target.closest(".card,.ga-info")) return;
  openCardView("list", S.galIds, [...$("#gallery").querySelectorAll(".g-item")].indexOf(it));
});

/* ================= my page ================= */
const DEFAULT_AV = `<svg width="60%" height="60%" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.2" fill="none" stroke="#3b4166" stroke-width="2"/><path d="M3.8 21c.8-4.4 4.2-6.6 8.2-6.6s7.4 2.2 8.2 6.6" fill="none" stroke="#3b4166" stroke-width="2" stroke-linecap="round"/></svg>`;
// icon: the art of one of your own cards (kept in this browser), else the account picture
function myIcon(){ const c = S.cards && S.cards.get(ls.get("cb_icon", "")); return (c && c.img) || S.avatar || ""; }
// wins / losses are kept in this browser; an online game is counted once even if you come back to the room
// マイページ: デッキごとの勝率と、最近の対戦
const RES_LABEL = { w: "勝ち", l: "負け", d: "引き分け" };
function deckWinRows(H){
  const by = new Map();
  H.forEach(h => { const k = h.deck || "（名前のわからないデッキ）", x = by.get(k) || { name: k, n: 0, w: 0, l: 0 }; x.n++; if (h.res === "w") x.w++; if (h.res === "l") x.l++; by.set(k, x); });
  return [...by.values()].sort((a, b) => b.n - a.n || b.w - a.w);
}
function renderMatchHist(r){
  const el = $("#mpHist"); if (!el) return;
  const H = Array.isArray(r && r.hist) ? r.hist : [];
  if (!H.length){ el.innerHTML = `<h2 style="margin:0 0 6px">対戦履歴</h2><p class="muted" style="margin:0">これからの対戦が、ここに記録されます。</p>`; return; }
  const day = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };
  const rows = deckWinRows(H).map(x => `<tr><td>${esc(x.name)}</td><td>${x.n}</td><td>${x.w}勝 ${x.l}敗</td><td><b>${Math.round(x.w / x.n * 100)}%</b></td></tr>`).join("");
  const recent = H.slice(0, 15).map(h => `<li class="mh-${h.res}"><span class="mh-res">${RES_LABEL[h.res] || "？"}</span><span>${day(h.t)}</span><span>${h.mode === "online" ? "vs " + esc(h.opp) : "CPU戦"}</span><span class="note">${esc(h.deck || "")}${h.turns ? `・${h.turns}ターン` : ""}</span></li>`).join("");
  el.innerHTML = `<h2 style="margin:0 0 6px">対戦履歴</h2><div class="mh-grid"><div><h3>デッキごとの勝率</h3><table class="mh-tbl"><thead><tr><th>デッキ</th><th>対戦</th><th>勝敗</th><th>勝率</th></tr></thead><tbody>${rows}</tbody></table></div><div><h3>最近の対戦</h3><ul class="mh-list">${recent}</ul></div></div><p class="note" style="margin:6px 0 0">直近${H.length}戦ぶん（最大50戦）</p>`;
}
function recordResult(){
  if (!G || !G.st || !G.st.winner || G.recorded || G.spectate) return;
  G.recorded = true;
  const r = ls.get("cb_record", null) || { cpu: { w: 0, l: 0, d: 0 }, online: { w: 0, l: 0, d: 0 }, seen: [] };
  const key = G.mode === "online" ? `on:${G.code}:${(G.st.log[0] || {}).t || ""}` : null;
  if (key && r.seen.includes(key)) return;
  const res = G.st.winner === "draw" ? "d" : G.st.winner === G.slot ? "w" : "l";
  r[G.mode === "online" ? "online" : "cpu"][res]++;
  if (key){ r.seen.push(key); r.seen = r.seen.slice(-60); }
  // 対戦履歴（新しい順に50件）: 使ったデッキは中身が同じデッキから名前を探す
  { const me = P(G.st, G.slot), op = P(G.st, O(G.slot)), ids = (me.deckIds || []).slice().sort().join("|");
    const dk = ids ? allDeckOptions().find(d => Array.isArray(d.cards) && d.cards.slice().sort().join("|") === ids) : null;
    r.hist = [{ t: Date.now(), mode: G.mode === "online" ? "online" : "cpu", opp: String(op.name || "？").slice(0, 20), deck: dk ? String(dk.name).slice(0, 20) : "", deckId: dk ? dk.id : "", res, turns: G.st.turnNo || 0 }, ...(Array.isArray(r.hist) ? r.hist : [])].slice(0, 50); }
  ls.set("cb_record", r); saveProfile();
}
/* ---- sleeve editor (My page): background colour + movable photo + pen layer ---- */
const SL = { color: "#1e2328", size: 10, erase: false, undo: [], ready: false, bg: "#07328a", photo: null, mode: "draw" };
const slCv = $("#slCv"), slX = slCv.getContext("2d");
const slInk = document.createElement("canvas"); slInk.width = slCv.width; slInk.height = slCv.height;
const slIk = slInk.getContext("2d");
function slDraw(){
  slX.setTransform(1, 0, 0, 1, 0, 0);
  slX.fillStyle = SL.bg || "#fff"; slX.fillRect(0, 0, slCv.width, slCv.height);
  const ph = SL.photo;
  if (ph){ slX.save(); slX.translate(ph.x, ph.y); slX.rotate(ph.r); slX.scale(ph.s, ph.s); slX.drawImage(ph.img, -ph.img.width / 2, -ph.img.height / 2); slX.restore(); }
  slX.drawImage(slInk, 0, 0);
  if (SL.mode === "photo"){ slX.strokeStyle = "rgba(224,83,58,.95)"; slX.lineWidth = 6; slX.setLineDash([14, 10]); slX.strokeRect(3, 3, slCv.width - 6, slCv.height - 6); slX.setLineDash([]); }
}
function slUI(){
  $("#slPhotoPanel").hidden = SL.mode !== "photo" || !SL.photo;
  $("#slPhEdit").hidden = SL.mode === "photo" || !SL.photo;
  if (SL.photo){ $("#slPhScale").value = Math.round(SL.photo.s / SL.photo.base * 100); $("#slPhRot").value = Math.round(SL.photo.r * 180 / Math.PI); }
  slCv.style.cursor = SL.mode === "photo" ? "move" : "crosshair";
}
function slSetPhoto(im, fit){
  const base = Math.max(slCv.width / im.width, slCv.height / im.height);
  SL.photo = { img: im, x: slCv.width / 2, y: slCv.height / 2, s: base, base, r: 0 };
  SL.mode = fit ? "draw" : "photo"; slUI(); slDraw();
}
function slDefault(){ // the usual blue back with a "?"
  SL.bg = "#07328a"; SL.photo = null; SL.mode = "draw";
  slIk.clearRect(0, 0, slInk.width, slInk.height);
  slIk.fillStyle = "rgba(255,255,255,.9)"; slIk.font = `${slInk.width * .3}px "Dela Gothic One",sans-serif`; slIk.textAlign = "center"; slIk.textBaseline = "middle"; slIk.fillText("?", slInk.width / 2, slInk.height / 2);
  slUI(); slDraw();
}
// a saved sleeve comes back as the photo layer (so it can still be moved), with an empty pen layer
function slLoad(){
  const src = mySleeve();
  if (!src){ slDefault(); return; }
  SL.bg = "#fff"; slIk.clearRect(0, 0, slInk.width, slInk.height);
  const im = new Image(); im.onload = () => slSetPhoto(im, true); im.src = src;
}
function slPush(){ try{ SL.undo.push({ ink: slIk.getImageData(0, 0, slInk.width, slInk.height), photo: SL.photo ? { ...SL.photo } : null, bg: SL.bg }); if (SL.undo.length > 20) SL.undo.shift(); }catch(e){} }
function slTools(){
  document.querySelectorAll("#slSw .sw").forEach(b => b.setAttribute("aria-pressed", !SL.erase && b.dataset.c === SL.color));
  document.querySelectorAll("#slSize button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.s === SL.size));
  $("#slErase").setAttribute("aria-pressed", SL.erase); $("#slErase").classList.toggle("primary", SL.erase);
}
$("#slSw").innerHTML = COLORS.map(c => `<button class="sw" style="background:${c}" data-c="${c}" aria-label="色 ${c}"></button>`).join("");
$("#slSize").innerHTML = [["細", 5], ["中", 10], ["太", 22]].map(([l, s]) => `<button data-s="${s}">${l}</button>`).join("");
$("#slSw").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; SL.color = b.dataset.c; SL.erase = false; if (SL.mode === "photo"){ SL.mode = "draw"; slUI(); slDraw(); } slTools(); });
$("#slSize").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; SL.size = +b.dataset.s; slTools(); });
$("#slErase").addEventListener("click", () => { SL.erase = !SL.erase; slTools(); });
$("#slUndo").addEventListener("click", () => { const d = SL.undo.pop(); if (!d) return; slIk.putImageData(d.ink, 0, 0); SL.photo = d.photo; SL.bg = d.bg; if (!SL.photo) SL.mode = "draw"; slUI(); slDraw(); });
$("#slFill").addEventListener("click", () => { slPush(); SL.bg = SL.color; slDraw(); });
$("#slClear").addEventListener("click", () => { slPush(); slIk.clearRect(0, 0, slInk.width, slInk.height); SL.photo = null; SL.bg = "#fff"; SL.mode = "draw"; slUI(); slDraw(); });
$("#slFile").addEventListener("change", e => {
  const f = e.target.files[0]; if (!f) return; e.target.value = "";
  const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => { slPush(); slSetPhoto(im, false); }; im.src = rd.result; }; rd.readAsDataURL(f);
});
$("#slPhScale").addEventListener("input", e => { if (!SL.photo) return; SL.photo.s = SL.photo.base * (+e.target.value / 100); slDraw(); });
$("#slPhRot").addEventListener("input", e => { if (!SL.photo) return; SL.photo.r = (+e.target.value) * Math.PI / 180; slDraw(); });
$("#slPhScale").addEventListener("pointerdown", () => slPush()); $("#slPhRot").addEventListener("pointerdown", () => slPush());
$("#slPhFit").addEventListener("click", () => { if (!SL.photo) return; slPush(); Object.assign(SL.photo, { x: slCv.width / 2, y: slCv.height / 2, r: 0, s: SL.photo.base }); slUI(); slDraw(); });
$("#slPhDel").addEventListener("click", () => { slPush(); SL.photo = null; SL.mode = "draw"; slUI(); slDraw(); });
$("#slPhDone").addEventListener("click", () => { SL.mode = "draw"; slUI(); slDraw(); });
$("#slPhEdit").addEventListener("click", () => { SL.mode = "photo"; slUI(); slDraw(); });
const slPt = e => { const r = slCv.getBoundingClientRect(); return { x: (e.clientX - r.left) * slCv.width / r.width, y: (e.clientY - r.top) * slCv.height / r.height }; };
function slLine(a, b){
  slIk.save(); slIk.lineCap = slIk.lineJoin = "round";
  slIk.globalCompositeOperation = SL.erase ? "destination-out" : "source-over";
  slIk.strokeStyle = slIk.fillStyle = SL.erase ? "#000" : SL.color; slIk.lineWidth = SL.erase ? SL.size * 2 : SL.size;
  if (a.x === b.x && a.y === b.y){ slIk.beginPath(); slIk.arc(a.x, a.y, slIk.lineWidth / 2, 0, 7); slIk.fill(); }
  else { slIk.beginPath(); slIk.moveTo(a.x, a.y); slIk.lineTo(b.x, b.y); slIk.stroke(); }
  slIk.restore();
}
// photo mode: drag to move, two fingers (or the wheel) to zoom
const slPtrs = new Map(); let slLast = null, slDrag = null, slPinch = null;
slCv.addEventListener("pointerdown", e => {
  e.preventDefault(); slCv.setPointerCapture(e.pointerId);
  if (SL.mode === "photo" && SL.photo){
    slPtrs.set(e.pointerId, slPt(e));
    if (slPtrs.size === 1){ slPush(); const p = slPt(e); slDrag = { p, x: SL.photo.x, y: SL.photo.y }; }
    if (slPtrs.size === 2){ const [a, b] = [...slPtrs.values()]; slPinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x), s: SL.photo.s, r: SL.photo.r }; slDrag = null; }
    return;
  }
  slPush(); slLast = slPt(e); slLine(slLast, slLast); slDraw();
});
slCv.addEventListener("pointermove", e => {
  if (SL.mode === "photo" && SL.photo){
    if (!slPtrs.has(e.pointerId)) return;
    slPtrs.set(e.pointerId, slPt(e));
    if (slPinch && slPtrs.size >= 2){ const [a, b] = [...slPtrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); SL.photo.s = Math.min(SL.photo.base * 4, Math.max(SL.photo.base * .1, slPinch.s * d / slPinch.d)); SL.photo.r = slPinch.r + Math.atan2(b.y - a.y, b.x - a.x) - slPinch.a; slUI(); slDraw(); return; }
    if (slDrag){ const p = slPt(e); SL.photo.x = slDrag.x + p.x - slDrag.p.x; SL.photo.y = slDrag.y + p.y - slDrag.p.y; slDraw(); }
    return;
  }
  if (!slLast) return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ev of (evs.length ? evs : [e])){ const p = slPt(ev); slLine(slLast, p); slLast = p; }
  slDraw();
});
["pointerup", "pointercancel"].forEach(t => slCv.addEventListener(t, e => { slLast = null; slPtrs.delete(e.pointerId); if (slPtrs.size < 2) slPinch = null; if (!slPtrs.size) slDrag = null; }));
slCv.addEventListener("wheel", e => {
  if (SL.mode !== "photo" || !SL.photo) return;
  e.preventDefault();
  SL.photo.s = Math.min(SL.photo.base * 4, Math.max(SL.photo.base * .1, SL.photo.s * Math.exp(-e.deltaY * .0015)));
  slUI(); slDraw();
}, { passive: false });
// saved small (it travels inside every online game), stepping the quality down until it fits
function slEncode(){
  const was = SL.mode; SL.mode = "draw"; slDraw();
  const c = document.createElement("canvas"); c.width = 195; c.height = 267; c.getContext("2d").drawImage(slCv, 0, 0, c.width, c.height);
  SL.mode = was; slDraw();
  let url = ""; for (const q of [.85, .75, .65, .55, .45]){ url = c.toDataURL("image/jpeg", q); if (url.length < 40000) break; }
  return url;
}
$("#slSave").addEventListener("click", () => { ls.set("cb_sleeve", slEncode()); if (typeof saveProfile === "function") saveProfile(); renderMe(); toast("スリーブを保存しました（次の対戦から使われます）"); });
$("#slReset").addEventListener("click", () => { ls.set("cb_sleeve", ""); if (typeof saveProfile === "function") saveProfile(); SL.undo = []; slDefault(); renderMe(); toast("いつものスリーブに戻しました"); });
function renderMe(){
  renderPushBox(); if (typeof syncVolUI === "function") syncVolUI();
  if (!SL.ready){ SL.ready = true; slTools(); slLoad(); }
  $("#slNow").innerHTML = backHTML("", "", mySleeve());
  renderAcct();
  if (document.activeElement !== $("#mpName")) $("#mpName").value = S.name;
  const mine = S.userCards.filter(c => isMine(c)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const icon = ls.get("cb_icon", "");
  $("#mpIcon").innerHTML = `<option value="">${S.avatar ? "アカウントの画像" : "なし"}</option>` + mine.filter(c => c.img).map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
  $("#mpIcon").value = mine.some(c => c.id === icon) ? icon : "";
  const src = myIcon(); $("#mpAv").innerHTML = src ? `<img alt="" src="${esc(src)}">` : DEFAULT_AV;
  const r = ls.get("cb_record", null) || { cpu: { w: 0, l: 0, d: 0 }, online: { w: 0, l: 0, d: 0 } };
  const w = r.cpu.w + r.online.w, l = r.cpu.l + r.online.l, d = r.cpu.d + r.online.d, n = w + l + d;
  const tiles = [
    ["勝ち", w, n ? `勝率 ${Math.round(w / n * 100)}%` : "まだ対戦していません"],
    ["負け", l, d ? `引き分け ${d}` : ""],
    ["オンライン", `${r.online.w}勝`, `${r.online.l}敗${r.online.d ? ` ${r.online.d}分` : ""}`],
    ["CPU", `${r.cpu.w}勝`, `${r.cpu.l}敗${r.cpu.d ? ` ${r.cpu.d}分` : ""}`],
    ["描いたカード", mine.length, ""],
    ["デッキ", myDecks().length, ""]
  ];
  if (S.owned && S.db) tiles.push(["持ってるカード", S.owned.size, "スターター込み"]);
  if (typeof allTrades === "function" && S.db) tiles.push(["交換", allTrades().filter(t => t.status === "accepted").length, "成立した回数"]);
  renderMatchHist(r);
  $("#mpStats").innerHTML = tiles.map(([k, v, s]) => `<div class="me-stat"><div class="k">${k}</div><div class="v">${esc(v)}</div><div class="s">${esc(s)}</div></div>`).join("");
  const decks = myDecks();
  $("#mpDecks").innerHTML = decks.map(dk => {
    const face = dk.cards.map(id => S.cards.get(id)).find(c => c && cardType(c) === "monster" && c.img) || S.cards.get(dk.cards[0]);
    return `<div class="me-deck">${face ? cardHTML(face, "", "", { mana: !!dk.mana }) : ""}<div style="flex:1;min-width:0"><div class="nm">${esc(dk.name)}</div><div class="meta">${dk.cards.length}枚${dk.mana ? "・コストデッキ" : ""}${dk.spire ? "・スパイア" : ""}</div><div class="row" style="gap:6px;margin-top:6px"><button class="small" data-medit="${esc(dk.id)}">編集</button><button class="small primary" data-muse="${esc(dk.id)}">対戦で使う</button></div></div></div>`;
  }).join("") || `<p class="muted">まだデッキがありません。</p>`;
  S.meIds = mine.map(c => c.id);
  fillChunked($("#mpCards"), "me", "", mine.map(c => `<div class="g-item">${cardHTML(c, "sm")}</div>`), `<p class="muted">まだカードがありません。</p>`);
}
$("#mpName").addEventListener("change", e => { S.name = e.target.value.trim() || "プレイヤー"; e.target.value = S.name; ls.set("cb_name", S.name); saveProfile(); renderAll(); });
$("#mpIcon").addEventListener("change", e => { ls.set("cb_icon", e.target.value); saveProfile(); renderMe(); });
$("#mpDecks").addEventListener("click", e => {
  const ed = e.target.closest("[data-medit]"), use = e.target.closest("[data-muse]");
  if (ed){ openDeckEditor(ed.dataset.medit); }
  if (use){ ls.set("cb_deck", use.dataset.muse); S.tab = "play"; ls.set("cb_tab", "play"); renderAll(); window.scrollTo(0, 0); toast("このデッキで対戦できます"); }
});
$("#mpCards").addEventListener("click", e => {
  const it = e.target.closest(".g-item"); if (!it) return;
  openCardView("list", S.meIds, [...$("#mpCards").querySelectorAll(".g-item")].indexOf(it));
});

/* ================= deck list (front page of the Deck tab) ================= */
S.deckView = "list"; S.deckPick = null; S.thumbPick = false;
// thumbnail / key card: the one you picked, else the first monster with a picture
function deckKey(d){
  if (!d) return null;
  const ok = id => d.cards.includes(id) && S.cards.has(id);
  if (d.key && ok(d.key)) return S.cards.get(d.key);
  const cs = d.cards.map(id => S.cards.get(id)).filter(Boolean);
  return cs.find(c => cardType(c) === "monster" && c.img) || cs.find(c => c.img) || cs[0] || null;
}
const bgUrl = c => c && c.img ? `background-image:url('${c.img}')` : "";
function renderDeckTab(){
  $("#deckList").hidden = S.deckView === "edit"; $("#deckEditWrap").hidden = S.deckView !== "edit";
  if (S.deckView === "edit") renderDeck(); else renderDeckList();
}
// みんなのデッキ: decks other players saved. You can copy one and use it as your own.
function otherDecks(){ return S.decks.filter(d => d && !d.builtin && !isMine(d, "owner") && Array.isArray(d.cards) && d.cards.some(id => S.cards.has(id))).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)); }
const canUseCard = id => S.cards.has(id) && (typeof owns !== "function" || owns(id));
const dkQText = x => `${x.name || ""} ${x.owner || ""}`.toLowerCase();
const dkQHit = x => !S.dkQ || dkQText(x).includes(S.dkQ.toLowerCase());
// デッキ分析（種類の内訳とコストの分布は deckViewHTML にあるので、ここは足りない数字だけ）: モンスターの平均ATK、S・トリガーの枚数
function deckStatsHTML(ids, mana, shield){
  const cs = ids.map(id => card(id)).filter(Boolean); if (!cs.length) return "";
  const fin = cs.filter(c => cardType(c) === "monster" && !c.atkInf), avg = fin.length ? Math.round(fin.reduce((s, c) => s + (+baseAtk(c) || 0), 0) / fin.length) : null;
  const L = [avg != null ? `モンスターの平均ATK <b>${fmtN(avg)}</b>` : "", shield ? `S・トリガー <b>${cs.filter(c => c.strig).length}</b>枚` : ""].filter(Boolean);
  return L.length ? `<div class="row dks-row">${L.map(x => `<span class="dks-chip">${x}</span>`).join("")}</div>` : "";
}
// デッキコード: デッキを1行の文字にして、LINEなどで送れるようにする（受け取った人は「コードから読み込む」）
const DK_CODE = "OCB1-";
function deckCode(){
  const d = { name: $("#deckName").value.trim() || "デッキ", cards: Object.entries(S.deckEdit.cards).filter(([, k]) => k > 0), key: S.deckEdit.key || null, mana: $("#deckMana").checked || null, mz: $("#deckMana").checked && $("#deckZone").checked || null, landOnly: $("#deckMana").checked && $("#deckZone").checked && $("#deckLand").checked || null, spire: $("#deckSpire").checked || null, spc: $("#deckSpire").checked && $("#deckSpc").value === "silent" ? "silent" : null, shield: $("#deckShield").checked && !$("#deckSpire").checked || null, nolim: $("#deckNolim").checked || null, mull: $("#deckMull").checked && !$("#deckSpire").checked || null };
  Object.keys(d).forEach(k => d[k] == null && delete d[k]);
  return DK_CODE + btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function readDeckCode(s){
  const t = String(s || "").trim().replace(/\s+/g, ""); if (!t.startsWith(DK_CODE)) return null;
  try{
    let b = t.slice(DK_CODE.length).replace(/-/g, "+").replace(/_/g, "/"); while (b.length % 4) b += "=";
    const d = JSON.parse(decodeURIComponent(escape(atob(b)))); if (!d || !Array.isArray(d.cards)) return null;
    const cards = []; d.cards.forEach(x => { const [id, k] = Array.isArray(x) ? x : [x, 1]; for (let i = 0; i < Math.min(99, Math.max(0, +k || 0)); i++) cards.push(String(id)); });
    return { ...d, name: String(d.name || "デッキ").slice(0, 20), cards };
  } catch(e){ return null; }
}
$("#btnDeckCode").addEventListener("click", () => {
  if (!Object.values(S.deckEdit.cards).some(k => k > 0)){ toast("デッキにカードが入っていません"); return; }
  const code = deckCode();
  navigator.clipboard?.writeText(code).then(() => toast("デッキコードをコピーしました。送りたい人に貼りつけてね"), () => prompt("このデッキコードをコピーしてね", code)) ?? prompt("このデッキコードをコピーしてね", code);
});
$("#btnDeckImport").addEventListener("click", () => {
  const s = prompt("デッキコード（OCB1-…）を貼りつけてください"); if (!s) return;
  const d = readDeckCode(s); if (!d){ toast("デッキコードが読めませんでした"); return; }
  const gone = d.cards.filter(id => !S.cards.has(id)).length, miss = copyDeckToEditor(d);
  toast(`「${d.name}」を読み込みました。保存すると自分のデッキになります${gone ? `（見つからないカード${gone}枚は入れていません）` : ""}${miss ? `（持っていないカード${miss}種類は借りています）` : ""}`);
});
function copyDeckToEditor(d){
  const cards = d.cards.filter(id => S.cards.has(id)), bor = [...new Set(cards.filter(id => !canUseCard(id)))], miss = bor.length;
  openDeckEditor("");
  S.deckEdit = { id: null, cards: {}, key: d.key && cards.includes(d.key) ? d.key : null, borrow: bor }; cards.forEach(id => S.deckEdit.cards[id] = (S.deckEdit.cards[id] || 0) + 1);
  $("#deckName").value = d.name.replace(/【コスト】/, "") + "のコピー"; $("#deckMana").checked = !!d.mana; $("#deckZone").checked = !!d.mz; $("#deckLand").checked = !!d.landOnly; syncDeckZone(); $("#deckSpire").checked = !!d.spire; $("#deckSpc").value = d.spc === "silent" ? "silent" : ""; $("#deckSpcRow").hidden = !d.spire; $("#deckShield").checked = !!(d.shield && !d.spire); $("#deckNolim").checked = !!d.nolim; $("#deckMull").checked = !!(d.mull && !d.spire); renderDeck();
  return miss;
}
// Mobile library keeps the list mounted while a deck is open.
const dlMedia = matchMedia("(max-width:860px)");
const dlState = { group:null, query:"", order:0, only:false, groups:[], open:false };
const dlStarsKey = () => "cb_deck_stars:" + (S.uid || S.name);
function dlStars(){
  const ids = ls.get(dlStarsKey(), []);
  return new Set(Array.isArray(ids) ? ids : []);
}
const dlStar = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 2L15 8.4 22 9.5 17 14.5 18.3 22 12 18.5 5.7 22 7 14.5 2 9.5 9 8.4Z"/></svg>';
const dlColors = ['#23e7ff','#bf7aff','#ffcd67','#ff574c','#589bff','#53e9ae']
const dlSymbols=['M3 1L35 19 88 2 65 24 92 21 71 38 95 39 75 54 90 90 55 67 32 98 45 64 61 49 36 53 15 69 3 46 25 26Z M21 35L41 31 28 41Z','M5 61L31 41 50 3 81 12 55 19 70 43 98 60 61 56 75 94 50 79 23 94 39 56Z M38 43L51 22 50 41Z','M46 4L56 4 56 26 86 18 75 38 58 37 58 78 50 97 42 78 42 37 25 38 14 18 46 26Z M47 34L53 34 50 60Z','M49 28L60 38 95 6 83 43 59 56 92 50 68 72 52 67 48 98 35 69 15 55 42 57 14 41 4 9 41 39 40 23 58 17Z','M50 3L85 32 74 71 50 97 25 71 15 32Z M50 13L32 38 50 84 68 38Z M7 50L17 74 35 99 8 76Z M92 50L83 74 65 99 92 76Z','M50 93Q-3 76 3 35Q26 40 32 55Q25 26 50 3Q75 26 68 55Q74 40 97 35Q103 76 50 93 M50 76L42 48 50 27 58 48Z']

// An unavailable thumbnail keeps a deterministic emblem, even when offline.
$("#deckList").addEventListener("error", e => {
  if (e.target.matches?.(".dl-art img")) e.target.remove();
}, true);
function dlArt(d){
  const k = deckKey(d);
  const i = Array.from(String(d.id)).reduce((v,c) => (v * 31 + c.codePointAt(0)) % dlSymbols.length, 0);
  return '<span class="dl-art" style="--tone:'+dlColors[i]+'"><svg aria-hidden="true" viewBox="0 0 100 100"><circle cx="50" cy="50" r="43" fill="none" stroke="currentColor" stroke-dasharray="26 4 1 3"/><path d="M0 77L70 0M0 93L93 0M27 100L100 24M60 100L100 60" stroke="white" opacity=".45"/><path d="'+dlSymbols[i]+'" fill-rule="evenodd" fill="#061325" stroke="currentColor" stroke-width="2"/><path d="'+dlSymbols[i]+'" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="17 38"/></svg>' + (k?.img ? `<img loading="lazy" src="${esc(k.img)}" alt="">` : "") + '</span>';
}
function dlMeta(d){
  const mode = d.spire ? "スパイア" : d.mz ? "マナゾーン" : d.mana ? "コストあり" : "コストなし";
  return `<span class="dl-meta"><b>${d.cards.length}</b> 枚<span class="${d.mz ? "mana" : d.mana ? "cost" : ""}">${mode}</span></span>`;
}
function dlRows(){
  const stars = dlStars(), q = dlState.query.trim().toLowerCase();
  const list = dlState.groups[dlState.group].filter(x => (!dlState.only || stars.has(x.id)) && dkQText(x).includes(q));
  if (dlState.order === 1) list.sort((a,b) => String(a.name).localeCompare(b.name,"ja"));
  else if (dlState.order === 2) list.sort((a,b) => b.cards.length - a.cards.length);
  else list.sort((a,b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  $("#dlCount").innerHTML = `<b>${list.length}</b> デッキ`;
  $("#dlRows").innerHTML = list.map(x => `<div class="dl-item">
    <button class="dl-row" data-dpick="${esc(x.id)}" aria-haspopup="dialog">${dlArt(x)}
      <span><span class="dl-title">${esc(x.name)}</span>${dlState.group === 2 ? `<span class="dl-owner">${esc(x.owner || "だれか")}</span>` : ""}${dlMeta(x)}</span>
    </button><button class="dl-star" data-dstar="${esc(x.id)}" aria-pressed="${stars.has(x.id)}" aria-label="${esc(x.name)}のお気に入り">${dlStar}</button>
  </div>`).join("") || (q || dlState.only ? '<p>該当するデッキはありません。</p><button data-dreset>条件をクリア</button>' : dlState.group === 0 ? '<p>まだデッキがありません。「新規作成」から作れます。</p>' : '<p>みんなのデッキはまだありません。</p>');
}
function dlGroup(i){
  Object.assign(dlState,{group:i,only:false,query:""});
}
function dlClose(){
  const shade = $("#dlShade");
  dlState.open = false;
  if (!shade) return;
  shade.remove();
  document.documentElement.classList.remove("dl-lock");
  $("#dlList").removeAttribute("inert");
  $("header.top").removeAttribute("inert");
  S.thumbPick = false; S.dkDelArm = null;
  const row = [...document.querySelectorAll(".dl-row")].find(b => b.dataset.dpick === S.deckPick);
  row?.focus({preventScroll:true});
}
function dlRender(groups){
  dlState.groups = groups;
  if (dlState.group == null) dlGroup(groups[0].length ? 0 : 1);
  const host = $("#deckList"), focused = document.activeElement.id === "dlQuery";
  if (!$("#dlList")) host.innerHTML = '<div class="dl"><div id="dlList"></div></div>';
  $("#dlList").innerHTML = `<div class="dl-head"><div><small>DECK LIBRARY</small><strong role="heading" aria-level="2">デッキ一覧</strong></div><button class="primary" data-dnew>＋ 新規作成</button></div>
    <div class="dl-groups">${["自分","初期","みんな"].map((t,i)=>`<button data-dgroup="${i}" aria-pressed="${i===dlState.group}">${t}<b>${groups[i].length}</b></button>`).join("")}</div>
    <div class="dl-search"><label><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15L22 22"/></svg><input type="search" id="dlQuery" placeholder="デッキ名・作者で検索" aria-label="デッキ名・作者で検索" value="${esc(dlState.query)}"></label>
    <button class="dl-icon" data-dstar="" aria-label="お気に入りのみ" aria-pressed="${dlState.only}">${dlStar}</button></div>
    <div class="dl-order"><span id="dlCount" aria-live="polite"></span><select id="dlSort" aria-label="並べ替え"><option>更新順</option><option>名前順</option><option>枚数が多い順</option></select></div><div id="dlRows"></div>`;
  $("#dlSort").selectedIndex = dlState.order;
  dlRows();
  if (focused) $("#dlQuery").focus({preventScroll:true});
}
function dlDetail(d, key, cnt, chart, actions){
  const colors = ["#42f8fd","#ba93ff","#ffce70","#ff629f"];
  const parts = [cnt.monster,cnt.magic,cnt.equip,cnt.trap];
  let panel = $("#dlPanel");
  if (!panel){
    $("#deckList .dl").insertAdjacentHTML("beforeend", '<div class="dl-shade" id="dlShade"><div class="dl-sheet enter" id="dlPanel" role="dialog" aria-modal="true" aria-label="デッキ詳細"><header><strong>デッキ詳細</strong><button class="dl-icon" data-dclose aria-label="閉じる">✕</button></header><div id="dlContent"></div></div></div>');
    panel = $("#dlPanel");
    document.documentElement.classList.add("dl-lock");
    $("#dlList").setAttribute("inert","");
    $("header.top").setAttribute("inert","");
    $("[data-dclose]").focus({preventScroll:true});
  }
  const expanded = !!panel.querySelector("details[open]");
  $("#dlContent").innerHTML = `<div class="dl-summary">${dlArt(d)}<div><strong>${esc(d.name)}</strong>${d.owner ? `<span class="dl-owner">${esc(d.owner)}</span>` : ""}${dlMeta(d)}</div></div>
    ${key ? `<p class="note">キーカード　${esc(key.name)}</p>` : ""}
    <strong>カードの内訳</strong>
    <div class="dl-dist">${parts.map((n,i)=>`<span style="flex:${n};background:${colors[i]}"></span>`).join("")}</div>
    <dl class="dk-types">${parts.map((n,i)=>`<dt style="--tone:${colors[i]}">${["モンスター","魔法","装備","罠"][i]}</dt><dd>${n}</dd>`).join("")}</dl>
    ${actions}
    <details ${expanded ? "open" : ""}><summary>分布を見る</summary>${chart}</details>
    <h3>デッキの中身</h3>${deckViewHTML(d.cards,!!d.mana,true)}`;
}
dlMedia.addListener(() => {
  dlClose();
  if (S.tab === "deck" && S.deckView === "list") renderDeckList();
});
$("#deckList").addEventListener("change", e => {
  if (e.target.id === "dlSort"){ dlState.order = e.target.selectedIndex; dlRows(); }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && dlState.open && $("#cardView").hidden) dlClose();
}, true);

function renderDeckList(){
  const mobile = dlMedia.matches;
  const mine = myDecks(), built = [...builtinDecks()], others = otherDecks(), all = [...mine, ...built, ...others];
  if (dlState.open && !all.some(d => d.id === S.deckPick)) dlClose();
  if (mobile){ dlRender([mine,built,others]); if (!dlState.open) return; }
  if (!all.some(d => d.id === S.deckPick)) S.deckPick = (all.find(d => d.id === ls.get("cb_deck", "")) || all[0]).id;
  const d = all.find(x => x.id === S.deckPick), own = !d.builtin && isMine(d, "owner"), theirs = !d.builtin && !own;
  const miss = theirs ? d.cards.filter(id => !canUseCard(id)).length : 0;
  const tile = (x, by) => { const k = deckKey(x); return `<button class="dk-tile${x.id === S.deckPick ? " on" : ""}" data-dpick="${esc(x.id)}"${by ? ` data-dq="${esc(dkQText(x))}"${dkQHit(x) ? "" : " hidden"}` : ""}><span class="dk-thumb" style="${bgUrl(k)}"></span><span class="dk-name">${esc(x.name)}</span>${by ? `<span class="dk-by">${esc(x.owner || "だれか")}</span>` : ""}${x.mana ? `<span class="dk-tag">コスト</span>` : ""}</button>`; };
  const cs = d.cards.map(id => S.cards.get(id)).filter(Boolean), key = deckKey(d);
  const cnt = { monster: 0, magic: 0, equip: 0, trap: 0 }; cs.forEach(c => cnt[cardType(c)]++);
  let buckets, cap;
  if (d.mana){ cap = "コストの分布"; buckets = Array.from({ length: 8 }, (_, i) => [i === 7 ? "7+" : String(i), cs.filter(c => i === 7 ? costOf(c) >= 7 : costOf(c) === i).length]); }
  else { cap = "モンスターのATK分布"; const mons = cs.filter(c => cardType(c) === "monster"), lo = [0, 100, 200, 300, 400, 500]; buckets = lo.map((v, i) => [i === 5 ? "500〜" : `${v}〜`, mons.filter(c => { const a = baseAtk(c); return i === 5 ? a >= 500 : a >= v && a < lo[i + 1]; }).length]); }
  const mx = Math.max(1, ...buckets.map(b => b[1]));
  const picker = own && S.thumbPick ? `<div class="box" style="display:flex;flex-direction:column;gap:8px"><div class="row" style="justify-content:space-between"><b>サムネにするカードをえらんでね</b><button class="small ghost" data-dthumb>やめる</button></div><div class="dk-picker">${[...new Set(d.cards)].filter(id => S.cards.has(id)).map(id => `<div data-dkey="${esc(id)}">${cardHTML(S.cards.get(id), "", "", { mana: !!d.mana })}</div>`).join("")}</div></div>` : "";
  const chart = `<div><div class="dk-cap">${cap}</div><div class="dk-bars">${buckets.map(([l, n]) => `<div class="dk-bar"><b>${n}</b><i style="height:${Math.round(n / mx * 82)}%"></i><span>${l}</span></div>`).join("")}</div></div>`;
  const actions = `      ${picker}
      ${theirs && miss ? `<p class="note dk-miss" style="margin:0">持っていないカードが ${miss} 枚あります。コピーすると「借りもの」としてそのまま使えます</p>` : ""}
      <div class="dk-actions">${theirs ? `<button class="primary dk-play" data-dtake>コピーして自分のデッキにする</button>` : `<button class="primary dk-play" data-dplay>このデッキで対戦</button>`}</div>
      <div class="dk-actions">${own ? `<button data-dedit>デッキ編集</button><button data-dthumb>${S.thumbPick ? "サムネ選びをやめる" : "サムネを変える"}</button><button class="danger small" data-ddel>${S.dkDelArm === d.id ? "本当に消す" : "デッキ削除"}</button>` : `<button data-dcopy>これをもとに作る</button>`}</div>`;
  if (mobile){ dlDetail(d,key,cnt,chart,actions); return; }
  $("#deckList").innerHTML = `<div class="dk-wrap">
    <div class="box dk-left">
      <div class="row" style="justify-content:space-between"><h2 style="margin:0">デッキ一覧</h2><button class="small primary" data-dnew>＋ 新しいデッキ</button></div>
      <h3 class="dk-h">自分のデッキ　<span class="note">${mine.length}</span></h3>
      <div class="dk-grid">${mine.map(x => tile(x)).join("") || `<p class="muted" style="margin:0">まだデッキがありません。「＋ 新しいデッキ」から作ろう</p>`}</div>
      <h3 class="dk-h">はじめからあるデッキ</h3>
      <div class="dk-grid">${built.map(x => tile(x)).join("")}</div>
      <h3 class="dk-h">みんなのデッキ　<span class="note">${others.length}</span></h3>
      ${others.length ? `<input type="search" class="dk-q" data-dqin placeholder="デッキ名・作った人でさがす" aria-label="みんなのデッキをさがす" value="${esc(S.dkQ || "")}"><div class="dk-grid">${others.map(x => tile(x, true)).join("")}</div><p class="muted dk-qnone" style="margin:0"${others.some(dkQHit) ? " hidden" : ""}>見つかりませんでした</p>` : `<p class="muted" style="margin:0">ほかの人のデッキはまだありません</p>`}
    </div>
    <div class="dk-right">
      <div class="dk-key" style="${bgUrl(key)}"><span class="dk-keylbl">キーカード</span>${key ? `<span class="dk-keyname">${esc(key.name)}</span>` : ""}</div>
      <div class="box" style="display:flex;flex-direction:column;gap:12px">
        <div class="dk-title"><h2>${esc(d.name)}${d.mana ? `<span class="note">　${d.mz ? (d.landOnly ? "マナゾーンデッキ（MTG式）" : "マナゾーンデッキ（デュエマ式）") : "コストデッキ"}</span>` : ""}${theirs ? `<span class="note dk-owner">作った人：${esc(d.owner || "だれか")}</span>` : ""}</h2><span class="dk-total">${cs.length}<small> 枚</small></span></div>
        <div class="dk-stats">
          ${chart}
          <dl class="dk-types"><dt>モンスター</dt><dd>${cnt.monster}</dd><dt>魔法</dt><dd>${cnt.magic}</dd><dt>装備</dt><dd>${cnt.equip}</dd><dt>罠</dt><dd>${cnt.trap}</dd></dl>
        </div>
      </div>
      ${actions}
    </div>
  </div>`;
  $("#deckList").insertAdjacentHTML("beforeend", `<div class="box dk-strips-wrap"><h3 style="margin:0">デッキの中身 <span class="note">押すとくわしく見られる</span></h3>${deckViewHTML(d.cards, !!d.mana, true)}</div>`);
}
// デッキの中身: one strip per card copy (like the deck screen of card apps), sorted by cost / type
function deckSortIds(ids, mana){
  const TYPE_ORD = { monster: 0, magic: 1, equip: 2, trap: 3 };
  return ids.filter(id => S.cards.get(id)).sort((a, b) => { const x = card(a), y = card(b); return (mana ? costOf(x) - costOf(y) : 0) || TYPE_ORD[cardType(x)] - TYPE_ORD[cardType(y)] || (cardType(x) === "monster" && cardType(y) === "monster" ? baseAtk(x) - baseAtk(y) : 0) || String(x.name).localeCompare(String(y.name), "ja") || (a < b ? -1 : a > b ? 1 : 0); });
}
function deckViewHTML(ids, mana, noHead){
  const TYPE_SHORT = { monster: "モ", magic: "魔", equip: "装", trap: "罠" };
  const L = deckSortIds(ids, mana), cs = L.map(id => card(id)), uniq = [...new Set(L)];
  if (!L.length) return `<p class="muted" style="margin:8px 0 0">まだカードが入っていません。下のカードの「＋」で入れよう</p>`;
  const cnt = { monster: 0, magic: 0, equip: 0, trap: 0 }; cs.forEach(c => cnt[cardType(c)]++);
  let curve = "";
  if (mana){ const b = Array.from({ length: 8 }, (_, i) => [i === 7 ? "7+" : String(i), cs.filter(c => i === 7 ? costOf(c) >= 7 : costOf(c) === i).length]), mx = Math.max(1, ...b.map(x => x[1])); curve = `<div class="dkv-curve" title="コストの分布">${b.map(([l, n]) => `<div><b>${n || ""}</b><i style="height:${Math.round(n / mx * 70)}%"></i>${l}</div>`).join("")}</div>`; }
  const types = `<div class="dkv-types">${["monster", "magic", "equip", "trap"].map(t => `<span>${TYPE_LABEL[t]}<b>${cnt[t]}</b></span>`).join("")}<span>合計<b>${L.length}</b>枚</span></div>`;
  const strip = id => { const c = card(id), t = cardType(c), cost = mana && hasCost(c) ? costLabel(c) : TYPE_SHORT[t]; return `<button type="button" class="dk-strip t-${t}${c.token ? " token" : ""}${c.ex ? " ex" : ""}" data-cvid="${esc(id)}" data-cvi="${uniq.indexOf(id)}" title="${esc(c.name)}"><span class="ds-art" style="${bgUrl(c)}"></span><span class="ds-cost${mana && hasCost(c) ? "" : " sm"}">${esc(String(cost))}</span>${t === "monster" ? `<span class="ds-atk">${fmtN(baseAtk(c))}</span>` : ""}<span class="ds-name">${esc(c.name)}</span></button>`; };
  const main = L.filter(id => !isEx(card(id))), exL = L.filter(id => isEx(card(id)));
  const grid = (ids, h) => ids.length ? `${h}<div class="dkv-grid" data-uniq="${esc(JSON.stringify(uniq))}">${ids.map(strip).join("")}</div>` : "";
  return `${noHead ? "" : `<div class="dkv-head">${curve}${types}</div>`}${grid(main, "")}${grid(exL, `<div class="dkv-exh">EXデッキ <b>${exL.length}</b>枚</div>`)}`;
}
function stripClick(e, ctx){
  const b = e.target.closest("[data-cvid]"); if (!b) return false;
  const g = b.closest(".dkv-grid"); let uniq = []; try{ uniq = JSON.parse(g.dataset.uniq || "[]"); }catch(err){}
  openCardView(ctx, uniq, +b.dataset.cvi || 0); return true;
}
function openDeckEditor(id){
  S.deckView = "edit"; S.tab = "deck"; ls.set("cb_tab", "deck"); S.thumbPick = false; renderAll();
  const sel = $("#deckEditSel"); sel.value = id || ""; sel.dispatchEvent(new Event("change")); window.scrollTo(0, 0);
}
$("#deckList").addEventListener("click", async e => {
  if (stripClick(e, "gal")) return;
  const g = s => e.target.closest(s), d = [...myDecks(), ...builtinDecks(), ...otherDecks()].find(x => x.id === S.deckPick);
  if (g("[data-dclose]") || e.target.id === "dlShade"){ dlClose(); return; }
  if (g("[data-dgroup]") || g("[data-dreset]")){
    dlGroup(g("[data-dgroup]") ? +g("[data-dgroup]").dataset.dgroup : dlState.group);
    dlRender(dlState.groups); return;
  }
  const star = g("[data-dstar]");
  if (star){
    const id = star.dataset.dstar;
    if (id){
      const ids = dlStars();
      if (ids.has(id)) ids.delete(id); else ids.add(id);
      ls.set(dlStarsKey(), [...ids]);
      if (dlStars().has(id) !== ids.has(id)) toast("お気に入りを保存できませんでした");
    } else {
      dlState.only = !dlState.only;
      star.setAttribute("aria-pressed",dlState.only);
    }
    dlRows(); return;
  }
  if (g("[data-dpick]")){
    S.deckPick = g("[data-dpick]").dataset.dpick; S.thumbPick = false; S.dkDelArm = null;
    dlState.open = dlMedia.matches;
    renderDeckList(); return;
  }
  if (g("[data-dnew]")){ openDeckEditor(""); return; }
  if (!d) return;
  if (g("[data-dplay]")){ ls.set("cb_deck", d.id); S.tab = "play"; ls.set("cb_tab", "play"); renderAll(); window.scrollTo(0, 0); toast(`「${d.name}」で対戦できます`); return; }
  if (g("[data-dedit]")){ openDeckEditor(d.id); return; }
  if (g("[data-dcopy]")){ const miss = copyDeckToEditor(d); if (miss) toast(`持っていないカード ${miss} 種類は「借りもの」として入れました`); return; }
  if (g("[data-dtake]")){
    const cards = d.cards.filter(id => S.cards.has(id)), bor = [...new Set(cards.filter(id => !canUseCard(id)))], miss = bor.length;
    const main = cards.filter(id => !isEx(S.cards.get(id))), mons = main.filter(id => cardType(S.cards.get(id)) === "monster").length;
    const issue = (typeof deckLimitIssue === "function" ? deckLimitIssue(cards) : "") || (!d.spire && (main.length < MIN_DECK || !mons) ? `このままだと${!mons ? "モンスターが入っていない" : `${MIN_DECK}枚に足りない`}ので、編集してから保存してね` : "");
    if (!cards.length || issue){ copyDeckToEditor(d); toast(issue || "使えるカードがありませんでした"); return; }
    const id = uid("d"), name = d.name.replace(/【コスト】/, "") + "のコピー";
    try{ await saveDeckDoc(id, { name, owner: S.name, ownerId: S.uid || null, cards, mana: !!d.mana, mz: d.mz || null, landOnly: d.landOnly || null, spire: !!d.spire, spc: d.spire && d.spc === "silent" ? "silent" : null, shield: d.shield && !d.spire ? true : null, nolim: d.nolim ? true : null, mull: d.mull && !d.spire ? true : null, key: d.key && cards.includes(d.key) ? d.key : null, borrow: bor.length ? bor : null, updatedAt: Date.now() }); dlClose(); dlGroup(0); S.deckPick = id; ls.set("cb_deck", id); toast(`「${name}」を自分のデッキに入れました${miss ? `（持っていないカード ${miss} 種類は借りています）` : ""}`); renderDeckList(); }
    catch(err){ writeErr(err); }
    return;
  }
  if (g("[data-dthumb]")){ S.thumbPick = !S.thumbPick; renderDeckList(); return; }
  if (g("[data-dkey]")){
    const key = g("[data-dkey]").dataset.dkey;
    try{ if (S.db) await S.db.doc("decks/" + d.id).update({ key, updatedAt: Date.now() });
      else { const {id, ...doc} = d; await saveDeckDoc(id, { ...doc, key, updatedAt: Date.now() }); } S.thumbPick = false; toast("サムネを変えました"); renderDeckList(); }
    catch(err){ writeErr(err); }
    return;
  }
  if (g("[data-ddel]")){
    if (S.dkDelArm !== d.id){ S.dkDelArm = d.id; renderDeckList(); setTimeout(() => { if (S.dkDelArm === d.id){ S.dkDelArm = null; if (S.tab === "deck" && S.deckView !== "edit") renderDeckList(); } }, 3000); return; }
    S.dkDelArm = null;
    try{ await deleteDeckDoc(d.id); dlClose(); S.deckPick = null; toast("デッキを消しました"); renderDeckList(); } catch(err){ writeErr(err); }
  }
});
$("#deckList").addEventListener("input", e => {
  if (e.target.id === "dlQuery"){ dlState.query = e.target.value; dlRows(); return; }
  const q = e.target.closest("[data-dqin]"); if (!q) return;
  S.dkQ = q.value.trim(); const t = S.dkQ.toLowerCase(); let any = false;
  document.querySelectorAll("#deckList [data-dq]").forEach(b => { const hit = !t || b.dataset.dq.includes(t); b.hidden = !hit; any = any || hit; });
  const none = $("#deckList .dk-qnone"); if (none) none.hidden = any;
});
$("#btnDeckBack").addEventListener("click", () => { S.deckView = "list"; if (S.deckEdit.id){ S.deckPick = S.deckEdit.id; dlGroup(0); } renderAll(); window.scrollTo(0, 0); });

/* ================= account (ID + password, optional) ================= */
// Guests play with an anonymous account in this browser. Making an ID links a password to that same
// account (same uid), so everything made so far carries over; logging in elsewhere uses that account.
// Firebase needs an e-mail address, so the ID becomes <id>@players.cardbattle.invalid (never mailed).
S.loginId = null; S.acctMode = "register"; S.acctArm = false;
const acctEmail = id => `${id.toLowerCase()}@players.cardbattle.invalid`;
const mineCount = () => S.userCards.filter(c => isMine(c)).length;
const acctErr = e => ({
  "auth/email-already-in-use": "そのIDはもう使われています。別のIDにしてね", "auth/credential-already-in-use": "そのIDはもう使われています。別のIDにしてね",
  "auth/weak-password": "パスワードは6文字以上にしてね", "auth/invalid-email": "IDに使えない文字があります",
  "auth/wrong-password": "IDかパスワードがちがいます", "auth/user-not-found": "IDかパスワードがちがいます", "auth/invalid-credential": "IDかパスワードがちがいます", "auth/invalid-login-credentials": "IDかパスワードがちがいます",
  "auth/too-many-requests": "何回も失敗したので、少し待ってからためしてね", "auth/operation-not-allowed": "ID登録がまだ有効になっていません（管理している人に伝えてね）",
  "auth/network-request-failed": "通信できませんでした。もう一度ためしてね"
})[e && e.code] || `うまくいきませんでした［${e && (e.code || e.message)}］`;
// name / icon / record follow the ID to other devices
function saveProfile(){
  if (!S.loginId || !S.db) return Promise.resolve();
  return S.db.doc("users/" + S.uid).set({ id: S.loginId, name: S.name, icon: ls.get("cb_icon", ""), record: ls.get("cb_record", null), sleeve: ls.get("cb_sleeve", ""), updatedAt: Date.now() }).catch(() => {});
}
async function loadProfile(){
  if (!S.loginId || !S.db) return;
  try{
    const d = await S.db.doc("users/" + S.uid).get();
    if (!d.exists){ saveProfile(); return; }
    const pr = d.data();
    if (pr.name){ S.name = pr.name; ls.set("cb_name", pr.name); }
    if (pr.icon != null) ls.set("cb_icon", pr.icon);
    if (pr.sleeve != null){ ls.set("cb_sleeve", pr.sleeve); SL.ready = false; }
    if (pr.record) ls.set("cb_record", pr.record);
    renderAll();
  }catch(e){}
}
function renderAcct(){
  const box = $("#mpAcct"); if (!box) return;
  if (!S.db){ box.innerHTML = `<h2 style="margin:0">アカウント</h2><p class="muted" style="margin:6px 0 0">サーバーにつながっていないので、いまはIDを使えません。</p>`; return; }
  if (S.loginId){
    box.innerHTML = `<div class="row" style="justify-content:space-between;align-items:flex-start"><div style="flex:1;min-width:220px"><h2 style="margin:0">アカウント</h2><p style="margin:6px 0 0">ID <b class="acct-id">${esc(S.loginId)}</b> でログイン中。ほかのスマホやPCでもこのIDでログインすると、同じカード・デッキ・戦績で遊べます。</p></div><button class="small danger" data-acct="logout">${S.acctArm ? "本当にログアウトする" : "ログアウト"}</button></div>`;
    return;
  }
  const reg = S.acctMode !== "login", n = mineCount();
  box.innerHTML = `<h2 style="margin:0 0 6px">アカウント</h2>
    <p class="note" style="margin:0 0 10px">いまはこのブラウザだけの「ゲスト」です。IDを作ると、ほかのスマホやPCからも同じカード・デッキ・交換したカードで遊べます。</p>
    <div class="seg" style="margin-bottom:10px"><button data-amode="register" aria-pressed="${reg}">IDを作る</button><button data-amode="login" aria-pressed="${!reg}">IDでログイン</button></div>
    <form id="acctForm" class="row" style="align-items:flex-end">
      <label class="f">ID（半角英数字と _、3〜16文字）<input type="text" id="acctId" autocomplete="username" maxlength="16" autocapitalize="off" spellcheck="false"></label>
      <label class="f">パスワード（6文字以上）<input type="password" id="acctPw" autocomplete="${reg ? "new-password" : "current-password"}"></label>
      <button class="primary" type="submit" id="acctGo">${reg ? "IDを作る" : "ログイン"}</button>
    </form>
    <p class="note" id="acctMsg" style="margin:8px 0 0">${reg ? "このブラウザで作ったカードやデッキは、そのまま新しいIDに引き継がれます。パスワードを忘れると元に戻せないので、メモしておいてね。" : n ? `⚠ このブラウザのゲストで作ったカード（${n}枚）やデッキは、ほかのIDでログインするとそのIDのものにはならず、編集できなくなります。先に「IDを作る」でIDにしておくのがおすすめ。` : "パスワードを忘れると元に戻せないので注意してね。"}</p>`;
}
$("#mpAcct").addEventListener("click", async e => {
  const m = e.target.closest("[data-amode]");
  if (m){ S.acctMode = m.dataset.amode; renderAcct(); return; }
  if (e.target.closest("[data-acct=logout]")){
    if (!S.acctArm){ S.acctArm = true; renderAcct(); setTimeout(() => { S.acctArm = false; renderAcct(); }, 3000); return; }
    try{ await firebase.auth().signOut(); }catch(err){}
    ls.set("cb_icon", ""); ls.set("cb_record", null);
    location.reload();
  }
});
$("#mpAcct").addEventListener("submit", async e => {
  e.preventDefault();
  const id = $("#acctId").value.trim(), pw = $("#acctPw").value, msg = $("#acctMsg"), go = $("#acctGo");
  if (!/^[A-Za-z0-9_]{3,16}$/.test(id)){ msg.textContent = "IDは半角英数字と _ で、3〜16文字にしてね"; return; }
  if (pw.length < 6){ msg.textContent = "パスワードは6文字以上にしてね"; return; }
  go.disabled = true; msg.textContent = "確認中…";
  try{
    if (S.acctMode !== "login"){
      await firebase.auth().currentUser.linkWithCredential(firebase.auth.EmailAuthProvider.credential(acctEmail(id), pw));
      S.loginId = id.toLowerCase(); await saveProfile();
      toast(`ID「${S.loginId}」を作りました！`); renderMe();
    } else {
      await firebase.auth().signInWithEmailAndPassword(acctEmail(id), pw);
      msg.textContent = "ログインしました。読みこみなおします…";
      setTimeout(() => location.reload(), 500);
    }
  }catch(err){ msg.textContent = acctErr(err); go.disabled = false; }
});

$("#btnDeckSave2").addEventListener("click", () => $("#btnDeckSave").click());

