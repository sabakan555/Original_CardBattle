// Equipment without a host is still on the field, and can be attached for free on your turn.
function standingEqHTML(st, s, own){
  const p = P(st, s);
  return (p.standingEq || []).map((e, k) => `<div class="note">待機中の装備：${cardHTML(card(e.c), "sm")} ${esc(card(e.c).name)}${own && canAct(st, s) ? [s, O(s)].map(ts => P(st, ts).mz.map((m, i) => m && canEquipOn(st, e.c, ts, i) ? `<button class="small" data-standing-eq="${k}:${ts}:${i}">${ts === s ? "自分" : "相手"}の${i + 1}番「${esc(card(m.c).name)}」に装備</button>` : "").join("")).join("") : ""}</div>`).join("");
}
/* ================= glue: act / persist / cpu ================= */
function persist(){
  if (G.mode !== "online") return;
  const body = clone(G.st), code = G.code; body.updatedAt = Date.now(); G.st.updatedAt = body.updatedAt;
  G.q = G.q.then(() => S.db.doc("rooms/" + code).set(body)).catch(writeErr);
}
// オンライン対戦の放置対策: 動く番の人が TURN_IDLE 秒なにもしないと、相手が「進める」を押せる（3回で負け）
const TURN_IDLE = 180;
function idleInfo(){
  if (!G || G.mode !== "online" || !G.st || !G.st.started || G.st.winner || !G.st.updatedAt) return null;
  const st = G.st, w = st.askQ && st.askQ.ans == null ? st.askQ.to : st.pending ? (st.pending.wait ? O(st.pending.by) : null) : st.turn; if (!w) return null;
  return { w, left: TURN_IDLE - Math.max(0, Math.floor((Date.now() - st.updatedAt) / 1000)) };
}
// 切断の検知: オンライン対戦中は LIVE_BEAT 秒ごとに room.live.<slot> へ時刻を書く。
// 相手の値が LIVE_LOST 秒変わらなければ表示、LIVE_WIN 秒で「勝ちにする」を押せる（時計のずれを避けるため、変わった時刻は自分の時計で測る）
const LIVE_BEAT = 20, LIVE_LOST = 60, LIVE_WIN = 180;
function beat(){ if (!G || G.mode !== "online" || G.spectate || !S.db || document.hidden || !G.st || !G.st.started || G.st.winner) return; S.db.doc("rooms/" + G.code).update({ ["live." + G.slot]: Date.now() }).catch(() => {}); }
setInterval(beat, LIVE_BEAT * 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) beat(); });
function liveInfo(){
  if (!G || G.mode !== "online" || G.spectate || !G.st || !G.st.started || G.st.winner) return null;
  const t = (G.st.live || {})[O(G.slot)]; if (!t) return null; // 相手が古いページ（live を書かない）なら何もしない
  if (!G.liveSeen || G.liveSeen.v !== t) G.liveSeen = { v: t, at: Date.now() };
  const gone = Math.floor((Date.now() - G.liveSeen.at) / 1000);
  return gone >= LIVE_LOST ? { gone, left: LIVE_WIN - gone } : null;
}
function liveHTML(){
  const l = liveInfo(); if (!l) return "";
  return l.left <= 0 ? `<button class="small danger" data-act="liveWin">相手が${LIVE_WIN / 60}分もどらないので勝ちにする</button>` : `<span class="tmr warn">相手の接続が切れているみたい（${l.gone}秒）…あと${l.left}秒で勝ちにできます</span>`;
}
function timerHTML(){ return liveHTML() + idleHTML(); }
function idleHTML(){
  const i = idleInfo(); if (!i || i.left > 60) return "";
  if (G.spectate) return `<span class="tmr">${esc(P(G.st, i.w).name)} の操作待ち（${Math.max(0, i.left)}秒）</span>`;
  if (i.w === G.slot) return `<span class="tmr warn">あと${Math.max(0, i.left)}秒動かないと、相手が進められるようになります</span>`;
  return i.left <= 0 ? `<button class="small" data-act="skipIdle">相手が${TURN_IDLE / 60}分動かないので進める</button>` : `<span class="tmr">相手の操作待ち…あと${i.left}秒で進められるようになります</span>`;
}
setInterval(() => { const el = document.getElementById("turnTimer"); if (el){ const h = timerHTML(); if (el.innerHTML !== h) el.innerHTML = h; } }, 2000);
function act(fn){
  if (!G || G.spectate) return;
  const t0 = G.st.turn, n0 = G.st.turnNo;
  const ok = fn(G.st);
  if (ok === false) return;
  mugRun(G.st);
  checkEnd(G.st);
  if (!G.st.winner && !G.chooseQ.length) flushTurnEndRequest(G.st);
  checkEnd(G.st);
  persist();
  // ターンが相手に移ったら、相手の端末にターン通知（書きこみが終わってから。通知をオンにしている人にだけ届く）
  if (G.mode === "online" && !G.st.winner && G.st.turn !== G.slot && (G.st.turn !== t0 || G.st.turnNo !== n0)){ const code = G.code; G.q = G.q.then(() => pushTurn(code)); }
  after(true);
}
function after(){
  if (!G) return;
  G.respSel = null; G.ovHide = false;
  // 相手に聞いた質問: 答えが届いたら止まっていた効果の続きを出す（ページを開きなおして続きがわからないときは取り消し）
  const aq = G.st && G.st.askQ;
  if (aq && G.mode === "online" && !G.spectate && aq.by === G.slot){
    const w = G.askWait;
    if (w && w.n === aq.n && aq.ans != null && w.pick){ G.askWait = null; act(st => { const k = +st.askQ.ans || 0, o = (st.askQ.opts || [])[k]; st.askQ = null; log(st, w.s, `「${w.name}」：相手は「${o ? o.name : "？"}」をえらんだ`); w.resume(st, k); }); return; }
    if (w && w.n === aq.n && aq.ans != null){ G.askWait = null; act(st => { const y = !!st.askQ.ans; st.askQ = null; log(st, w.s, `「${w.name}」：相手に「${w.text}」→ ${y ? "はい" : "いいえ"}`); w.resume(st, y); }); return; }
    if (!w || w.n !== aq.n){ G.askWait = null; act(st => { st.askQ = null; log(st, G.slot, `「${aq.name}」の質問は取り消された`); }); return; }
  }
  renderAll();
  if (G.mode === "cpu") scheduleCpu();
}
// CPUの速さ（ゆっくりだと何が起きたか追いやすい）
const CPU_SPD = { fast: [.5, "はやい"], normal: [1, "ふつう"], slow: [2, "ゆっくり"] };
function cpuSpd(){ const v = ls.get("cb_cpuspd", "normal"); return CPU_SPD[v] ? v : "normal"; }
function cpuDelay(){ return Math.round(900 * CPU_SPD[cpuSpd()][0]); }
// CPUのつよさ: ふつう = これまでどおり（ときどき気まぐれ）、つよい = 使えるカードは迷わず使い、攻撃の順番も考える
const CPU_LV = { normal: "ふつう", hard: "つよい" };
function cpuLv(){ const v = ls.get("cb_cpulv", "normal"); return CPU_LV[v] ? v : "normal"; }
const manualPanelOn = () => !!ls.get("cb_manualPanel", false);
const manualOn = () => !!ls.get("cb_manual", false) && (manualPanelOn() || !!(typeof G !== "undefined" && G && G.test));
function scheduleCpu(){
  if (!G || G.mode !== "cpu" || G.cpuT || G.st.winner || G.chooseQ.length || G.mugPick) return;
  const st = G.st, c = "b";
  // CPU as defender
  if (st.pending && st.pending.wait && st.pending.by !== c) {
    G.cpuT = setTimeout(() => { G.cpuT = null; act(st => cpuDefend(st, c, G.test && G.test.cpu === "idle")); }, 900);
    return;
  }
  if (st.turn !== c || st.pending) return;
  G.cpuT = setTimeout(() => { if (!G) return; G.cpuT = null; act(st => G.tut ? tutCpu(st) : G.test && G.test.cpu === "idle" ? endTurn(st, c) : cpuStep(st, c)); }, G.tut ? Math.max(900, cpuDelay()) : cpuDelay());
}
// マナゾーン: 置いてあるカード（タップしたものは横向き）と、使える属性
function manaZoneHTML(p, who){
  manaSync(p);
  const civ = {}; manaFree(p).forEach(x => attrsOf(card(x.c)).forEach(a => { civ[a] = (civ[a] || 0) + 1; }));
  const cards = p.manaZ.map(x => `<button type="button" class="mzc${x.tap ? " tap" : ""}" data-cid="${esc(x.c)}" title="${esc(card(x.c).name)}${x.tap ? "（タップ）" : ""}">${attrsOf(card(x.c)).map(a => attrOrb(a, card(x.c))).join("") || '<i class="mzc-none"></i>'}<span>${esc(card(x.c).name)}</span></button>`).join("");
  return `<div class="manazone" title="${who}のマナゾーン"><div class="mz-head"><span class="lbl">${who}のマナゾーン</span><b>${p.mana.cur}<small>/${p.mana.max}</small></b>${Object.entries(civ).map(([a, n]) => `<span class="mz-civ" title="${esc(a)}属性 ${n}枚">${attrOrb(a, null)}${n}</span>`).join("")}${p.charged ? '<span class="mz-done">チャージ済み</span>' : ""}</div><div class="mz-cards">${cards || '<span class="mz-empty">まだ空っぽ（手札のカードを「マナに置く」）</span>'}</div></div>`;
}
/* ---- CPU「つよい」: 打てる手をひとつずつ盤面のコピーで試して、点数がいちばん上がる手を選ぶ（1手先読み） ---- */
const AI_INF = 5000;
function cpuScore(st, s){
  if (st.winner) return st.winner === s ? 1e9 : st.winner === "draw" ? 0 : -1e9;
  const side = k => {
    const p = P(st, k); let v = 0;
    v += (p.shieldOn ? (p.shields || []).length * 320 : Math.max(0, p.lp) * 1.4);
    p.mz.forEach(m => { if (!m) return; const a = atkOf(m); v += 160 + Math.min(AI_INF, a === Infinity ? AI_INF : Math.max(0, +a || 0)) * 1.05 + eqsOf(m).length * 40; });
    v += p.sz.filter(Boolean).length * 70 + p.hand.length * 55 + Math.min(8, (p.ex || []).length) * 10 + (p.block || 0) * .8;
    if (p.mana) v += p.mana.max * 30;
    if (!p.spire && p.deck.length <= 2) v -= (3 - p.deck.length) * 150;
    return v;
  };
  // 次のターンに相手のモンスターでどれだけやられそうか（盤面をからっぽにしない・弱いモンスターをさらさない）
  const threat = (atkSide, defSide) => {
    const A = P(st, atkSide), D = P(st, defSide), mine = D.mz.filter(Boolean).map(m => Math.max(0, Math.min(AI_INF, +atkOf(m) || 0))).sort((a, b) => b - a);
    let v = 0; A.mz.filter(Boolean).map(m => Math.min(AI_INF, Math.max(0, +atkOf(m) || 0))).sort((a, b) => b - a).forEach(a => {
      if (!mine.length){ v += D.shieldOn ? 320 : a * 1.4; return; }
      const k = mine.findIndex(x => x < a); if (k >= 0){ v += 160 + mine[k] * 1.05; mine.splice(k, 1); }
    });
    return v;
  };
  return side(s) - side(O(s)) - threat(O(s), s) * .6 + threat(s, O(s)) * .25;
}
function cpuSim(st, s, fn){
  const saveG = { ...G }, copy = clone(st);
  G.st = copy; G.chooseQ = [];
  try{
    if (fn(copy) === false) return null;
    for (let k = 0; k < 40 && !copy.winner; k++){
      if (copy.askQ && copy.askQ.ans == null){ copy.askQ.ans = copy.askQ.opts ? 0 : false; copy.askQ = null; continue; }
      if (copy.pending && copy.pending.wait){ respond(copy, O(copy.pending.by), null); continue; }
      if (G.chooseQ.length){ const q = G.chooseQ.shift(); if (q && q.then) q.then(copy); continue; }
      break;
    }
    mugRun(copy); checkEnd(copy);
    return cpuScore(copy, s);
  }catch(e){ return null; }
  finally{ for (const k of Object.keys(G)) if (!(k in saveG)) delete G[k]; Object.assign(G, saveG); }
}
function cpuMoves(st, s){
  const p = P(st, s), M = [];
  if (!mainSkipped(st, s)){
    p.hand.forEach((id, i) => {
      const c = card(id), t = cardType(c); if (!c) return;
      if (t === "magic" && canPay(st, s, c) && !useBlockedWhy(st, s, c)) M.push(x => activate(x, s, "hand", i));
      if (twOf(c) && !twinWhy(st, s, i)) M.push(x => castTwin(x, s, i));
      if (t === "trap" && freeZone(p.sz, p) >= 0) M.push(x => setCard(x, s, i));
      if (t === "equip" && canPay(st, s, c)) for (const side of [s, O(s)]) P(st, side).mz.forEach((m, j) => { if (m && canEquipOn(st, id, side, j)) M.push(x => equip(x, s, i, side, j)); });
      if (t === "monster" && canSummonNow(st, s) && canPay(st, s, c) && !(ssOf(c) || {}).only && massOf(c) <= p.grave.length && !isDmEvo(c) && !tribOf(c, st, s) && freeZone(p.mz, p) >= 0) M.push(x => summon(x, s, i));
    });
    p.mz.forEach((m, i) => { if (!m) return; if (!actWhy(st, s, i)) M.push(x => activateMon(x, s, i)); if (!evoWhy(st, s, i)) M.push(x => evolveMon(x, s, i)); });
  }
  if (st.turnNo > 1) p.mz.forEach((m, i) => {
    if (!m || !canAttack(st, s, i)) return; const T = atkTargets(st, s, i);
    if (T.direct) M.push(x => declareAttack(x, s, i, "direct"));
    T.L.forEach(j => M.push(x => declareAttack(x, s, i, j)));
  });
  return M;
}
// いちばん得な手をその場で打つ（得な手がなければ false）
function cpuBest(st, s){
  const base = cpuScore(st, s), M = cpuMoves(st, s); let best = null, bv = base + 8;
  for (const fn of M){ const v = cpuSim(st, s, fn); if (v != null && v > bv){ bv = v; best = fn; } }
  if (!best) return false;
  return best(st) !== false;
}
// CPUが守る側: 罠・速攻魔法・ブロックで応じるか（つよい: 応じる／応じないを盤面のコピーで試してくらべる）
function cpuDefend(st, c, idle){
  const win = chainWindow(st), o = idle ? [] : responseOptions(st, c, win), top = st.chain && st.chain[st.chain.length - 1];
  const nb = o.filter(x => x.from !== "blk" && !(x.rev != null && P(st, c).mana && Math.min(MAX_MANA, P(st, c).mana.max + 1) < revDue(st, c) + x.rev));
  let pick = cpuBlock(st, c, o);
  if (!pick && nb.length){
    if (cpuLv() === "hard"){
      let bv = cpuSim(st, c, x => respond(x, c, null)); if (bv == null) bv = -Infinity;
      for (const x of nb){ const v = cpuSim(st, c, y => respond(y, c, { from: x.from, i: x.i })); if (v != null && v > bv + 8){ bv = v; pick = x; } }
    } else if (Math.random() < (win === "attack" ? .75 : top && top.summon ? .6 : .5)) pick = nb[Math.floor(Math.random() * nb.length)];
  }
  respond(st, c, pick && { from: pick.from, i: pick.i });
}
function cpuStep(st, s){
  const p = P(st, s), op = P(st, O(s)), hard = cpuLv() === "hard", R = q => hard || Math.random() < q;
  // メインステップが飛ばされているときは、手札・場の起動効果などは使わずに攻撃へ
  if (!mainSkipped(st, s)){
  // マナチャージ: 土地があれば土地、なければすぐには使えない重いカードから
  if (p.manaZ && !p.charged && p.hand.length && (p.hand.length > 1 || p.manaZ.length < 5)){ const L = p.hand.map((id, i) => i).filter(i => !chargeWhy(st, s, i)); if (L.length){ const lands = L.filter(i => card(p.hand[i]).mland), pick = lands.length ? lands[0] : L.sort((a, b) => cmpNum(costOf(card(p.hand[b])), costOf(card(p.hand[a]))))[0]; if (manaCharge(st, s, pick)) return; } }
  if (p.spire && cpuPotion(st, s, "main")) return;
  // つよい: まず1手先読みで得な手を打つ。なければ下の「特殊な召喚」だけ見て、ターンを終える
  if (hard && cpuBest(st, s)) return;
  // 1. magic from hand (only if it has a useful target / effect)
  if (!hard) for (let i = 0; i < p.hand.length; i++){
    const c = card(p.hand[i]); if (cardType(c) !== "magic" || !canPay(st, s, c) || useBlockedWhy(st, s, c)) continue;
    const fx = normFx(c); const opts = useTargets(st, s, fx);
    if (fx && opts !== null && !opts.length) continue;
    if (fx && fx.kind === "atkUp" && !p.mz.some(Boolean)) continue;
    if (R(.7)){ activate(st, s, "hand", i); return; }
  }
  // 1a. ツインパクトの魔法側
  if (!hard) for (let i = 0; i < p.hand.length; i++){ const c = card(p.hand[i]); if (!twOf(c) || twinWhy(st, s, i) || !R(.4)) continue; if (castTwin(st, s, i)) return; }
  // 1b. equip (bad ones go on the opponent)
  if (!hard) for (let ei = 0; ei < p.hand.length; ei++){
    const id = p.hand[ei], c = card(id); if (cardType(c) !== "equip" || !canPay(st, s, c) || !R(.75)) continue;
    const bad = (c.eqN || 0) < 0 || absOf(c).some(a => a.k === "noAttack"), side = bad ? O(s) : s;
    const ms = P(st, side).mz.map((m, j) => m && canEquipOn(st, id, side, j) ? j : -1).filter(j => j >= 0).sort((a, b) => atkOf(P(st, side).mz[b]) - atkOf(P(st, side).mz[a]));
    if (ms.length){ equip(st, s, ei, side, ms[0]); return; }
  }
  // 1c. special summon (only when it's worth what it costs)
  for (let i = 0; i < p.hand.length; i++){
    if (!canSpecial(st, s, i) || !R(.8)) continue;
    const c = card(p.hand[i]), ss = ssOf(c); let picks = [];
    if (ss.cost === "tribute"){
      picks = p.mz.map((m, j) => m && !monCannotLeave(m) ? j : -1).filter(j => j >= 0).sort((a, b) => atkOf(p.mz[a]) - atkOf(p.mz[b])).slice(0, ss.cn);
      if (picks.some(j => cmpNum(atkOf(p.mz[j]), baseAtk(c)) >= 0)) continue;
    }
    if (ss.cost === "discard") picks = p.hand.map((id, j) => j).filter(j => j !== i).sort((a, b) => cmpNum(cardType(card(p.hand[a])) === "monster" ? baseAtk(card(p.hand[a])) : 0, cardType(card(p.hand[b])) === "monster" ? baseAtk(card(p.hand[b])) : 0)).slice(0, ss.cn);
    if (specialSummon(st, s, i, picks)) return;
  }
  // シンクロ・エクシーズ: 素材より強くなるなら出す
  for (const id of [...new Set(p.ex || [])]){ const c = card(id); if (!sxK(c) || sxWhy(st, s, c) || !R(.85)) continue; const L = sxAuto(st, s, c); if (!L || L.some(i => cmpNum(atkOf(p.mz[i]), baseAtk(c)) >= 0)) continue; if (sxSummon(st, s, id, L)) return; }
  // フュージョン: フュージョンできるカードがあれば、条件に合う手札をぜんぶフュージョンする
  for (let i = 0; i < p.hand.length; i++){ if (!hfOf(card(p.hand[i])) || hfWhy(st, s, i)) continue; const o = hfOpts(st, s, i); if (o.length && fuseHand(st, s, i, o)) return; }
  // 2. summon strongest
  if (canSummonNow(st, s)){
    const mons = p.hand.map((id, i) => [i, card(id)]).filter(([, c]) => cardType(c) === "monster" && canPay(st, s, c) && !(ssOf(c) || {}).only && massOf(c) <= p.grave.length).sort((a, b) => cmpNum(baseAtk(b[1]), baseAtk(a[1])));
    for (const [i, c] of mons){
      if (isDmEvo(c)){ const B = evoBases(st, s, c).filter(j => cmpNum(atkOf(p.mz[j]), baseAtk(c)) < 0); if (B.length && summon(st, s, i, B.sort((a, b) => cmpNum(atkOf(p.mz[a]), atkOf(p.mz[b])))[0])) return; continue; }
      const need = tribOf(c, st, s);
      if (!need){ if (!hard && freeZone(p.mz, p) >= 0){ summon(st, s, i); return; } continue; }
      // 生贄召喚: only when the weakest ones it gives up are all weaker than it
      const mine = p.mz.map((m, j) => m && !monCannotLeave(m) && (!c.tribTag || hasTag(m.c, c.tribTag)) ? j : -1).filter(j => j >= 0).sort((a, b) => cmpNum(atkOf(p.mz[a]), atkOf(p.mz[b])));
      if (mine.length < need) continue;
      const picks = mine.slice(0, need); if (picks.some(j => cmpNum(atkOf(p.mz[j]), baseAtk(c)) >= 0)) continue;
      if (summon(st, s, i, null, null, picks)) return;
    }
  }
  // 2a. エボルヴ（一番強いモンスターから）
  if (!hard){ const ev2 = p.mz.map((m, i) => m && !evoWhy(st, s, i) ? i : -1).filter(i => i >= 0).sort((a, b) => cmpNum(atkOf(p.mz[b]), atkOf(p.mz[a]))); if (ev2.length && R(.8)){ evolveMon(st, s, ev2[0]); return; } }
  // 2b. 起動効果（使えるときはだいたい使う）
  if (!hard) for (let i = 0; i < p.mz.length; i++){ if (p.mz[i] && !actWhy(st, s, i) && R(.7)){ activateMon(st, s, i); return; } }
  // 3. set traps
  const ti = p.hand.findIndex(id => cardType(card(id)) === "trap");
  if (!hard && ti >= 0 && freeZone(p.sz, p) >= 0){ setCard(st, s, ti); return; }
  }
  // 4. attack
  if (st.turnNo > 1 && !hard){
    // つよい: 弱いモンスターから順に攻撃して、強いモンスターは大物にとっておく。相手のいちばん強いモンスターとは相打ちもねらう
    const order = p.mz.map((m, i) => i).filter(i => p.mz[i]); if (hard) order.sort((a, b) => cmpNum(atkOf(p.mz[a]), atkOf(p.mz[b])));
    const mine = p.mz.filter(Boolean).length;
    for (const i of order){
      const m = p.mz[i]; if (!m || !canAttack(st, s, i)) continue;
      const T = atkTargets(st, s, i), opMons = T.L;
      if (T.direct){ declareAttack(st, s, i, "direct"); return; }
      const beat = opMons.filter(j => atkOf(op.mz[j]) < atkOf(m)).sort((a, b) => atkOf(op.mz[b]) - atkOf(op.mz[a]));
      if (beat.length){ declareAttack(st, s, i, beat[0]); return; }
      if (hard && mine >= 2 && opMons.length){ const top = Math.max(...opMons.map(j => atkOf(op.mz[j]))), tie = opMons.find(j => atkOf(op.mz[j]) === atkOf(m) && atkOf(op.mz[j]) === top && atkOf(m) > 0); if (tie != null){ declareAttack(st, s, i, tie); return; } }
    }
  }
  if (p.spire && cpuPotion(st, s, "end")) return;
  endTurn(st, s);
}

/* ================= board rendering ================= */
// which of my empty zones a click would place the selected hand card into
// equip mode: a selected equip card (hand, or activating a set one) waits for a monster click
function equipMode(st, me){
  if (!canAct(st, me)) return null;
  if (G.sel && G.sel.z === "hand" && !mainSkipped(st, me) && cardType(card(P(st, me).hand[G.sel.i])) === "equip" && canPay(st, me, card(P(st, me).hand[G.sel.i]))) return { from: "hand", i: G.sel.i, id: P(st, me).hand[G.sel.i] };
  return null;
}
function dropTarget(st, me){
  if (!G.sel || G.sel.z !== "hand" || !canAct(st, me) || mainSkipped(st, me)) return null;
  const t = cardType(card(P(st, me).hand[G.sel.i]));
  if (t === "monster" && isDmEvo(card(P(st, me).hand[G.sel.i]))) return null;
  if (t === "monster") return canSummonNow(st, me) && canPay(st, me, card(P(st, me).hand[G.sel.i])) && !(ssOf(card(P(st, me).hand[G.sel.i])) || {}).only ? "mz" : null;
  return t === "equip" || card(P(st, me).hand[G.sel.i]).frame === "spire" ? null : "sz";
}
// ブロック under the mana bar (always for スパイアデッキ, otherwise only while there is some)
const blockBox = (p, who) => p.spire || p.block > 0 ? `<div class="blockbar ${p.block > 0 ? "on" : ""}" title="ダメージを先に引き受ける${p.barricade ? "（ターンのはじめに消えない）" : "（次の自分のターンのはじめに消える）"}"><span class="lbl">${who}のブロック</span><b>🛡 ${p.block || 0}</b>${p.plate > 0 ? `<small>プレート ${p.plate}</small>` : ""}${p.barricade ? "<small>消えない</small>" : ""}</div>` : "";
const mOpt = s => ({ mana: !!(G && G.st && G.st.players[s] && G.st.players[s].mana) });
// EXデッキ: a card taken out to use sits at the end of the hand; when it's no longer being used it goes back
// (kept in the game state as p.exTemp, so a reload or the end of the turn still puts it back)
const exTempOk = p => !!(p && p.exTemp && p.hand[p.exTemp.i] === p.exTemp.id);
function exReturnP(st, s){
  const p = P(st, s), t = p.exTemp; if (!t) return; p.exTemp = null;
  if (p.hand[t.i] === t.id){ p.hand.splice(t.i, 1); (p.ex = p.ex || []).push(t.id); if (typeof G !== "undefined" && G && G.slot === s && G.sel && G.sel.z === "hand" && G.sel.i === t.i) G.sel = null; }
}
function exReturn(st){ if (G) exReturnP(st, G.slot); }
function exAutoReturn(){
  if (!G || G.spectate || !G.st || !G.st.players) return;
  const p = P(G.st, G.slot), t = p && p.exTemp; if (!t) return;
  if (!exTempOk(p)){ setTimeout(() => { if (G && P(G.st, G.slot).exTemp === t) act(st => { P(st, G.slot).exTemp = null; }); }, 0); return; }
  const busy = G.hfPick || G.ssPick || G.sxPick || G.mugPick || G.costPick || G.eqPlace || G.equipFrom != null || (G.sel && G.sel.z === "hand" && G.sel.i === t.i) || (G.chooseQ || []).length;
  if (!busy) setTimeout(() => { if (G && P(G.st, G.slot).exTemp === t) act(st => { exReturnP(st, G.slot); }); }, 0);
}
// short reason why card c can't be activated on your own turn ("" = it can)
function useWhyShort(st, s, c){
  const w = whenOf(c); if (w) return `${WHEN_LABEL[w]}に使える`;
  const why = useBlockedWhy(st, s, c); if (why) return why.replace(/^このカードは|いまは/g, "").replace(/ません.*$/, "ない");
  const fx = normFx(c);
  if (isAtkReply(fx)) return "攻撃されたときに使える";
  const opts = useTargets(st, s, fx);
  if (opts && !opts.length) return "効果の対象がいない";
  return "";
}
// 「カード名」 in log lines → tap to read that card
const logLinks = h => h.replace(/「([^「」<]{1,40})」/g, (m, n) => `「<button type="button" class="lname" data-cname="${n}">${n}</button>」`);
function findCardIdByName(name){
  const st = G && G.st, L = [];
  if (st){ (st.recent || []).forEach(r => L.push(r.c)); if (st.field) L.push(st.field.c); for (const o of ["a", "b"]){ const p = P(st, o); p.mz.forEach(m => m && L.push(m.c, ...eqsOf(m).map(e => e.c))); p.sz.forEach(z => z && (z.face || o === G.slot) && L.push(z.c)); L.push(...p.grave, ...(p.exile || [])); if (o === G.slot) L.push(...p.hand, ...(p.ex || []), ...p.deck); } }
  const hit = L.find(id => card(id) && card(id).name === name); if (hit) return hit;
  const c = [...S.cards.values()].find(x => x && x.name === name); return c ? c.id : null;
}
// テストモード: 好きなカードを手札・場に出したり、マナやLPを戻したりできる（相手はふだん動かない）
function testBoxHTML(st, pm){
  const T = G.test, dis = st.winner ? "disabled" : "";
  return `<div class="box test-box"><h3>🧪 テストモード</h3>
    <label class="f">カード名<input type="text" list="cardNames" data-testname value="${esc(T.name || "")}" placeholder="カード名を入れて…"></label>
    <div class="row test-row"><button class="small" data-test="hand" ${dis}>手札に加える</button><button class="small" data-test="meField" ${dis}>自分の場に置く</button><button class="small" data-test="opField" ${dis}>相手の場に置く</button><button class="small" data-test="opSet" ${dis}>相手の場にセット</button></div>
    ${T.id ? `<div class="row test-row"><button class="small" data-test="again" ${dis}>テスト中のカードをもう1枚手札に</button></div>` : ""}
    <div class="row test-row">${pm.mana ? `<button class="small" data-test="mana" ${dis}>マナを満タン（10）</button>` : ""}<button class="small" data-test="lp" ${dis}>お互いのLPを1000に</button><button class="small" data-test="refresh" ${dis}>召喚・攻撃・起動をもう一度できるように</button></div>
    <label class="row" style="gap:8px">相手の動き<select data-testcpu><option value="idle"${T.cpu === "idle" ? " selected" : ""}>動かない（ターン終了だけ）</option><option value="play"${T.cpu === "play" ? " selected" : ""}>ふつうに動く</option></select></label>
    <div class="row test-row"><button class="small" data-test="reset">最初からやり直す</button>${T.src ? `<button class="small ghost" data-test="back">カード工房にもどる</button>` : ""}</div>
    <p class="note" style="margin:0">場に置いたカードは「召喚したとき」の効果は出ません。勝敗の記録にも残りません。</p>
  </div>`;
}
function startTest(src){
  leaveGame(); { const a = document.getElementById("tutAsk"); if (a) a.remove(); }
  let tid = null;
  if (src){ tid = "test-" + (src.id || "new"); S.cards.set(tid, { ...src, id: tid, test: true, tut: true }); }
  const mana = !!(src && hasCost(src) && deckModeOf(src) !== "normal");
  const ids = (mana ? sampleManaDeck() : starterDeck()).cards.filter(id => S.cards.has(id));
  const pa = newPlayer(ids, null, mana, false), pb = newPlayer(ids, "テスト相手", mana, false);
  if (tid) pa.hand.unshift(tid);
  const st = startState(pa, pb); st.first = "a"; st.turn = "a"; st.turnNo = 2;
  if (mana){ pa.mana = { max: 10, cur: 10 }; pb.mana = { max: 10, cur: 10 }; }
  st.log = [{ t: Date.now(), m: src ? `テストモード：「${src.name}」を手札に入れてスタート` : "テストモード スタート" }];
  G = { mode: "cpu", test: { id: tid, src: src || null, cpu: "idle", name: "" }, slot: "a", st, sel: null, atkFrom: null, chooseQ: [], evSeen: 0, recorded: true };
  S.tab = "play"; ls.set("cb_tab", "play"); renderAll(); after(false); window.scrollTo(0, 0);
}
function testAct(k){
  const T = G.test, me = G.slot;
  if (k === "reset"){ startTest(T.src); return; }
  if (k === "back"){ leaveGame(); S.tab = "make"; ls.set("cb_tab", "make"); renderAll(); window.scrollTo(0, 0); return; }
  const named = ["hand", "meField", "opField", "opSet"].includes(k);
  const id = k === "again" ? T.id : named ? (findCardIdByName((T.name || "").trim()) || null) : null;
  if (named && !id){ toast(T.name ? `「${T.name}」というカードが見つかりません` : "カード名を入れてね"); return; }
  const c = id ? card(id) : null, t = c ? cardType(c) : "";
  if ((k === "meField" || k === "opField") && t !== "monster"){ toast("場に置けるのはモンスターだけです（魔法・罠は「相手の場にセット」）"); return; }
  if (k === "opSet" && t !== "magic" && t !== "trap"){ toast("セットできるのは魔法・罠だけです"); return; }
  act(st => {
    const pm = P(st, me), po = P(st, O(me));
    if (k === "hand" || k === "again"){ pm.hand.push(id); log(st, me, `（テスト）「${c.name}」を手札に加えた`); return; }
    if (k === "meField" || k === "opField"){ const s = k === "meField" ? me : O(me), p = P(st, s), z = freeZone(p.mz, p); if (z < 0){ toast("モンスターゾーンがいっぱいです"); return false; } const m = mkMon(st, id); m.born = 0; p.mz[z] = m; log(st, me, `（テスト）「${c.name}」を${s === me ? "自分" : "相手"}の場に置いた`); return; }
    if (k === "opSet"){ const z = freeZone(po.sz, po); if (z < 0){ toast("魔法・罠ゾーンがいっぱいです"); return false; } st.un = (st.un || 0) + 1; po.sz[z] = { c: id, turn: st.turnNo - 1, face: false, u: st.un }; log(st, me, `（テスト）相手の場に「${c.name}」をセットした`); return; }
    if (k === "mana"){ if (pm.mana){ pm.mana.max = Math.max(pm.mana.max, 10); pm.mana.cur = Math.max(pm.mana.cur, 10); log(st, me, "（テスト）マナを満タンにした"); } return; }
    if (k === "lp"){ pm.lp = po.lp = START_LP; log(st, me, "（テスト）お互いのLPを1000にもどした"); return; }
    if (k === "refresh"){ st.summoned = false; pm.mz.forEach(m => { if (m){ m.attacked = false; m.atkCount = 0; m.actT = null; m.born = Math.min(m.born, st.turnNo - 1); } }); log(st, me, "（テスト）召喚・攻撃・起動効果をもう一度できるようにした"); return; }
    return false;
  });
}
document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-testmode]")) startTest(null); });
const ACT_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3l3.6 9.2 9.4-3.3-4.3 9 8.3 5.6-9.7 1.6.6 9.9L20 30.4 12.1 35l.6-9.9-9.7-1.6 8.3-5.6-4.3-9 9.4 3.3z" fill="#fde7c9" stroke="#e08a00" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
// 盤面上限なし: 見た目も状態も同じモンスターをまとめる（どれをえらんでも同じなので、代表の1枚で操作できる）
// L = [{ z, i, html }]、open = ひろげているグループ。場のモンスターが MZ_GROUP_MIN 体より少ないときはまとめない
const MZ_GROUP_MIN = 6;
function mzGroups(L, open){
  if (L.filter(x => x.z).length < MZ_GROUP_MIN) return L.map(x => ({ ...x, n: 1 }));
  const look = h => h.replace(/ data-(i|actmon|evomon)="\d+"/g, "");
  const state = z => JSON.stringify(z, (k, v) => k === "u" || k === "born" ? undefined : v);
  const out = [], by = {}; let slot = false;
  L.forEach(x => {
    if (!x.z && /^<div class="slot/.test(x.html)){ if (!slot){ slot = true; out.push({ ...x, n: 1 }); } return; }
    if (!x.z){ out.push({ ...x, n: 1 }); return; }
    const key = state(x.z) + "|" + look(x.html), g = by[key];
    if (g){ g.members.push(x.i); if (open[key]) out.push({ ...x, n: 1 }); return; }
    out.push(by[key] = { ...x, key, members: [x.i] });
  });
  out.forEach(g => { if (g.members){ g.n = g.members.length; g.open = g.n > 1 && !!open[g.key]; } });
  return out;
}
function renderBoard(){ const r = renderBoard0(); glJoin(); boardPost(); atkArrow(); return r; }
// いま攻撃できる自分のモンスター（自分のターン・動けるときだけ）
const atkReady = (st, me) => st.turn === me && canAct(st, me) && !st.winner && !(G && G.spectate) ? P(st, me).mz.map((m, i) => m && canAttack(st, me, i) ? i : -1).filter(i => i >= 0) : [];
/* ---- 攻撃の矢印（アリーナ風）: 攻撃中（相手の攻撃も）・攻撃先をえらんでいる間。PCではマウスについてくる ---- */
const visEl = L => L.map(q => document.querySelector(q)).find(e => e && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden") || null;
function atkArrow(){
  const old = document.getElementById("atkArrow"); if (old) old.remove();
  if (!G || !G.st || !G.st.started || S.tab !== "play" || G.st.winner) return;
  const st = G.st, me = G.slot, p0 = st.pending, pd = p0 && (p0.type === "attack" ? p0 : p0.type === "chain" && p0.resume && p0.resume.type === "attack" ? p0.resume : null);
  let A = null, T = null, pt = null;
  if (pd && !pd.negated){ A = [pd.by, pd.from]; T = pd.to === "direct" ? O(pd.by) : [O(pd.by), pd.to]; }
  else if (G.atkFrom != null){ A = [me, G.atkFrom]; if (G.atkTo != null) T = [O(me), G.atkTo]; else if (G.atkPtr) pt = G.atkPtr; }
  if (!A) return;
  const ae = zoneEl(A[0], "mz", A[1]); if (!ae) return;
  let te = null;
  if (Array.isArray(T)) te = zoneEl(T[0], "mz", T[1]);
  else if (T) te = T === me ? visEl(["#board .table>.mstat:not(.op)", "#lp-me"]) : visEl(["#board .mbar", "#board .table>.mstat.op", "#lp-op"]);
  const a = ae.getBoundingClientRect(), x1 = a.left + a.width / 2, y1 = a.top + a.height / 2;
  let x2, y2; if (te){ const b = te.getBoundingClientRect(); x2 = b.left + b.width / 2; y2 = b.top + b.height / 2; } else if (pt){ x2 = pt.x; y2 = pt.y; } else return;
  arrowSVG("atkArrow", x1, y1, x2, y2, A[0] !== me);
}
// 矢印を1本描く（id がちがえば同時に出せる）
function arrowSVG(id, x1, y1, x2, y2, theirs){
  const dx = x2 - x1, dy = y2 - y1; if (Math.hypot(dx, dy) < 24) return null;
  const old = document.getElementById(id); if (old) old.remove();
  const cx = (x1 + x2) / 2 - dy * .18, cy = (y1 + y2) / 2 + dx * .18;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.id = id; svg.setAttribute("class", "atkarrow" + (theirs ? " theirs" : "")); svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<defs><marker id="${id}H" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="ah"/></marker></defs><path class="ab" d="M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}"/><path class="al" d="M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}" marker-end="url(#${id}H)"/>`;
  document.body.appendChild(svg); return svg;
}
// 攻撃の演出のあいだだけ出る矢印（CPU・相手の攻撃も見えるように）
function arrowFlash(a, t, theirs){
  const A = a.getBoundingClientRect(), T = t.getBoundingClientRect();
  const svg = arrowSVG("atkFlash", A.left + A.width / 2, A.top + A.height / 2, T.left + T.width / 2, T.top + T.height / 2, theirs); if (!svg) return;
  setTimeout(() => { if (svg.isConnected){ svg.classList.add("fade"); setTimeout(() => svg.remove(), 260); } }, 1000);
}
let atkArrowRaf = 0; const atkArrowSoon = () => { if (atkArrowRaf) return; atkArrowRaf = requestAnimationFrame(() => { atkArrowRaf = 0; atkArrow(); }); };
addEventListener("scroll", atkArrowSoon, { passive: true }); addEventListener("resize", atkArrowSoon);
document.addEventListener("pointermove", e => { if (e.pointerType !== "mouse" || !G || G.atkFrom == null || G.atkTo != null) return; G.atkPtr = { x: e.clientX, y: e.clientY }; atkArrowSoon(); });
// ゴッドリンク: リンクしている2〜3枚を、ゾーンのすきまをつめて1枚のようにくっつける（「G・リンク」の帯も1本にまとめる）
function glJoin(){
  const root = document.getElementById("board"); if (!root) return;
  const groups = {};
  root.querySelectorAll(".card[data-glg]").forEach(el => { el.style.translate = ""; (groups[el.dataset.glg] = groups[el.dataset.glg] || []).push(el); });
  Object.values(groups).forEach(L => {
    if (L.length < 2) return;
    L.sort((a, b) => a.dataset.glp - b.dataset.glp);
    const R = L.map(el => el.getBoundingClientRect()), w = R.reduce((t, r) => t + r.width, 0), cx = (R[0].left + R[R.length - 1].right) / 2;
    let x = cx - w / 2;
    L.forEach((el, k) => { el.style.translate = `${Math.round(x - R[k].left)}px 0`; x += R[k].width; const b = el.querySelector(".glx"); if (b){ if (k){ b.style.display = "none"; } else { b.style.right = `${-Math.round(w - R[0].width) - 3}px`; b.classList.remove("gl-r"); } } });
  });
}
addEventListener("resize", () => { if (typeof G !== "undefined" && G && G.st) glJoin(); });
function renderBoard0(){
  recordResult();
  exAutoReturn();
  const st = G.st, me = G.slot, op = O(me), pm = P(st, me), po = P(st, op);
  zonePad(pm); zonePad(po);
  const myTurn = st.turn === me, free = canAct(st, me);
  const sel = G.sel, atkFrom = G.atkFrom;
  const dropKind = dropTarget(st, me);
  const eqMode = equipMode(st, me);
  // the attack in progress (also while a chain answers it), for the 攻撃中 / 狙われている marks
  const atkNow = st.pending && (st.pending.type === "attack" ? st.pending : st.pending.type === "chain" && st.pending.resume && st.pending.resume.type === "attack" ? st.pending.resume : null);
  const WHEN_SHORT = { attacked: "攻撃時", oppSummon: "召喚時", oppUse: "発動時", oppEnd: "相手の終わり" };
  // phones: name (+ATK) under each field card, since the cards are tiny
  const zcap = (html, c, m) => html.replace(/<\/div>$/, `<span class="zcap"><span class="zn">${esc(c.name)}</span>${m ? ` <b>${fmtN(atkOf(m))}</b>` : ""}</span></div>`);
  const zoneItem = (s, kind, z, i) => {
    const mine = s === me;
    const attrs = `data-z="${kind}" data-s="${s === me ? "me" : "op"}" data-i="${i}"`;
    const tl = atkFrom != null ? atkTargets(st, me, atkFrom).L : [];
    const isTarget = (atkFrom != null && !mine && kind === "mz" && z && tl.includes(i)) || (eqMode && kind === "mz" && z && canEquipOn(st, eqMode.id, s, i));
    const pendSummon = !z && kind === "mz" && st.chain && st.chain.find(l => l.summon && l.s === s && l.z === i);
    if (pendSummon) return cardHTML(card(pendSummon.c), "dim", attrs.replace('data-z="mz"', 'data-z="pending"'), { done: "召喚中…", ...mOpt(s) });
    if (!z) return `<div class="slot ${mine && dropKind === kind ? "drop" : ""}" ${attrs}></div>`;
    const selected = sel && sel.z === kind && sel.s === (mine ? "me" : "op") && sel.i === i;
    const aimed = atkFrom != null && G.atkTo === i && !mine && kind === "mz";
    const canA = mine && kind === "mz" && atkReady(st, me).includes(i) && atkFrom == null;
    const cls = `pick ${selected ? "sel" : ""} ${isTarget ? "target" : ""} ${aimed ? "aim" : ""} ${canA ? (G.atkMode ? "can atkable" : "can") : ""}`;
    if (kind === "sz"){
      if (z.face){ const zc = card(z.c), cd = z.cryst ? z.cd : zc && +zc.countdown > 0 ? (z.cd != null ? z.cd : +zc.countdown) : null; return zcap(cardHTML(zc, cls, attrs, { ...mOpt(s), ...(z.fcp ? { done: `ストック×${z.stack || 1}` } : cd != null ? { done: `${z.cryst ? "結晶・" : ""}カウントダウン${cd}` } : {}) }), zc); }
      if (!mine || G.spectate) return backHTML(cls, attrs, P(st, s).sleeve);
      const sc = card(z.c), w = whenOf(sc), late = (cardType(sc) === "trap" || isQuick(sc)) && z.turn >= st.turnNo;
      return zcap(cardHTML(sc, `${cls} isset`, attrs, { ...mOpt(s), done: late ? "次ターン〜" : w ? WHEN_SHORT[w] : "" }), sc);
    }
    const es = eqsOf(z), cap = eqCapOf(card(z.c));
    const eqB = [es.length ? `装備${es.length} ${eqUsed(z)}/${cap}` : "", exLifeHas(st, s, z) ? "EXライフ" : "", (z.mats || []).length ? `${isXyz(card(z.c)) ? "素材" : "質量"}${z.mats.length}` : "", (z.evoU || []).length ? `重ね${z.evoU.length}` : ""].filter(Boolean).join(" ");
    const ttl = es.length ? ` title="${esc("装備（左から）：" + es.map(e => card(e.c).name).join("→"))}"` : "";
    const atkr = atkNow && atkNow.by === s && atkNow.from === i, atkd = atkNow && atkNow.by !== s && atkNow.to === i;
    const stt0 = atkr ? "攻撃中！" : atkd ? "狙われている" : "";
    const stt = stt0 || z.attacked && s === st.turn ? stt0 || "攻撃済" : (z.atkCount && s === st.turn ? "あと1回" : "") || (charmActive(st, z) ? "魅了" : "") || ((z.noAtkTurn || 0) >= st.turnNo ? "攻撃できない" : "") || (z.tap ? "タップ" : "");
    const zz = sick(st, s, i) ? " sick" : "", zx = (!z.shieldGone && hasAb(st, s, i, "shield") ? " shielded" : "") + (hiddenMon(st, s, i) ? " stealthy" : "");
    const actH = mine && !G.spectate && hasTrig(monCard(z), "act"), actNo = actH ? actWhy(st, s, i) : "";
    const evH = mine && !G.spectate && hasAb(st, s, i, "evolve") && !z.evolved, evNo = evH ? evoWhy(st, s, i) : "";
    const sealN = (z.seals || []).length;
    const rsx = !sealN && (hasAb(st, s, i, "noEffect") || hasAb(st, s, i, "unaffected") || hasAb(st, s, i, "ward") || hiddenMon(st, s, i)), rsxT = [hasAb(st, s, i, "unaffected") ? "相手の効果を受けない" : "", hasAb(st, s, i, "noEffect") ? "効果では破壊されない" : "", hasAb(st, s, i, "ward") ? "護法" : "", jdOn(st, s, i) ? "ジャストダイバー中" : hiddenMon(st, s, i) ? "隠密中" : ""].filter(Boolean).join("・");
    return glBadge(st, s, i, (h => sealN ? h.replace(/<\/div>$/, `<span class="sealx" title="封印 ${sealN}（ないものとして扱う。持ち主が同じタグのモンスターを出すと1つはがれる）">封印${sealN > 1 ? " " + sealN : ""}</span></div>`) : h)((h => rsx ? h.replace(/<\/div>$/, `<span class="rsx" role="img" aria-label="除去耐性：${rsxT}" title="${rsxT}"></span></div>`) : h)((h => evH ? h.replace(/<\/div>$/, `<button type="button" class="evobtn" data-evomon="${i}" ${evNo ? "disabled" : ""} title="${esc(evNo || `エボルヴする（エボルヴポイント あと${EVO_MAX - (P(st, s).evoUsed || 0)}）`)}" aria-label="「${esc(card(z.c).name)}」をエボルヴさせる">エボルヴ</button></div>`) : h)((h => actH ? h.replace(/<\/div>$/, `<button type="button" class="actbtn" data-actmon="${i}" ${actNo ? "disabled" : ""} title="${actNo ? esc(actNo) : "能力を発動する"}" aria-label="「${esc(card(z.c).name)}」の能力を発動する">${ACT_ICON}</button></div>`) : h)(zcap(cardHTML((A => A.join() === attrsOf(card(z.c)).join() ? card(z.c) : { ...card(z.c), attrs: A })(monAttrs(z)), cls + zz + zx + (z.tap || z.rest ? " tapped" : "") + (actH ? (actNo ? " actable actused" : " actable") : "") + (atkr || (mine && atkFrom === i) ? " attacking" : "") + (atkd ? " atk-tgt" : ""), attrs + (zz ? ` title="召喚酔い：次の自分のターンから攻撃できる"` : ttl), { mod: modOf(z), done: stt, eq: eqB, dmg: z.dmg || 0, ctr: z.ctr, vuln: z.vuln || 0, weak: z.weak || 0, ...mOpt(s) }), card(z.c), z))))));
  };
  const zoneHTML = (s, kind) => P(st, s)[kind].map((z, i) => zoneItem(s, kind, z, i)).join("");
  // 盤面上限なし（A＋C）: 同じモンスターを「×N」にまとめ、数が多いときはゾーンを縮めて列をふやす
  G.grpKeys = G.grpKeys || {};
  const mzBox = s => {
    const p = P(st, s), side = sideOf(s);
    const L = p.mz.map((z, i) => ({ z, i, html: zoneItem(s, "mz", z, i) }));
    const items = (p.nolim ? mzGroups(L, G.grpOpen || {}) : L.map(x => ({ ...x, n: 1 }))).map(g => {
      if (g.n < 2) return g.html;
      const id = side + g.i; G.grpKeys[id] = g.key;
      const nm0 = esc(card(g.z.c).name);
      const badge = `<button type="button" class="grpx${g.open ? " open" : ""}" data-grpx="${id}" aria-expanded="${g.open}" aria-label="${g.open ? `「${nm0}」${g.n}体をまとめる` : `「${nm0}」${g.n}体をひろげる`}">${g.open ? "▲" : "×" + g.n}</button>`;
      return g.html.replace(`data-i="${g.i}"`, `data-i="${g.i}" data-grpm=" ${g.members.join(" ")} "`).replace(/<\/div>$/, badge + "</div>");
    });
    const n = items.length, cls = !p.nolim || n <= ZONES ? "" : n > 7 ? " dense denser" : " dense";
    return `<div class="zones${cls}"${cls ? ` style="--cols:${Math.min(n, 7)}"` : ""}>${items.join("")}</div>`;
  };
  const mzCount = p => p.nolim ? `（${p.mz.filter(Boolean).length}体）` : "";

  // action bar
  let acts = "", hint = "", handActs = "";
  // フラッシュバック: 自分のターンに、墓地の魔法をもう1回使えるボタン
  const gsActs = !G.spectate && canAct(st, me) ? [...new Set(pm.grave)].filter(id => { const c = card(id); return cardType(c) === "monster" && c.graveSum; }).map(id => { const c = card(id), gi = pm.grave.lastIndexOf(id), why = graveSumWhy(st, me, gi); return `<button class="mg" data-gsum="${gi}" ${why ? "disabled" : ""}>墓地から出す「${esc(c.name)}」${pm.mana ? `（マナ${+c.graveSum.n || 0}）` : ""}${why ? `（${esc(why)}）` : ""}</button>`; }).join("") : "";
  const fbActs = !G.spectate && canAct(st, me) ? [...new Set(pm.grave)].filter(id => { const c = card(id); return cardType(c) === "magic" && c.flashback; }).map(id => { const c = card(id), gi = pm.grave.lastIndexOf(id), why = useWhyShort(st, me, c), ok = canPay(st, me, c) && !(isPersist(c) && freeZone(pm.sz, pm) < 0) && !why; return `<button class="mg" data-fb="${gi}" ${ok ? "" : "disabled"}>墓地から発動「${esc(c.name)}」${why ? `（${esc(why)}）` : ok ? "" : "（使えない）"}</button>`; }).join("") : "";
  if (st.winner){
    hint = `<span class="big">${st.winner === "draw" ? "引き分け" : G.spectate ? `${esc(nm(st, st.winner))} の勝ち！` : st.winner === me ? "あなたの勝ち！" : "あなたの負け…"}</span><br>${esc(st.why)}`;
    const rm = st.rematch || {};
    if (G.spectate) acts = `<button class="primary" data-act="leave">観戦をやめる</button>`;
    else if (G.mode !== "online") acts = `<button class="primary" data-act="rematch">再戦する</button><button data-act="leave">ロビーにもどる</button>`;
    else {
      acts = `<button class="primary" data-act="rematch" ${rm[me] ? "disabled" : ""}>${rm[me] ? "相手の返事を待っています…" : rm[op] ? "再戦を受ける！" : "再戦をもうしこむ"}</button><button data-act="leave">ロビーにもどる</button>`;
      if (rm[op] && !rm[me]) hint += `<br><b>${esc(po.name)} が再戦をもうしこんでいます！</b>`;
    }
  } else if (st.askQ){
    hint = st.askQ.to === me ? "相手のカードから質問がきています" : "相手の答えを待っています…";
  } else if (st.pending){
    hint = st.pending.type === "chain" ? (st.pending.by === me ? "相手がチェーンするか考えています…" : "チェーンするか選んでね") : st.pending.by === me ? (st.pending.type === "end" ? "ターン終了前に、相手が速攻魔法・罠を使うか考えています…" : "相手が罠・速攻魔法を使うか考えています…") : (st.pending.type === "end" ? "相手のターン終了前です" : st.pending.type === "summoned" ? "相手がモンスターを出しました" : "攻撃されています！");
  } else if (!myTurn){
    hint = `${esc(po.name)} のターンです`;
  } else if (atkFrom != null){
    const noMons = !po.mz.some(Boolean), AT = atkTargets(st, me, atkFrom), tt = AT.taunt ? [1] : [], canDirect = AT.direct;
    if (G.atkTo != null && !AT.L.includes(G.atkTo)) G.atkTo = null;
    if (G.atkTo != null){ const am = pm.mz[atkFrom], tm = po.mz[G.atkTo]; hint = `「${esc(card(am.c).name)}」（ATK ${fmtN(atkOf(am))}）で「${esc(card(tm.c).name)}」（ATK ${fmtN(atkOf(tm))}）に攻撃する？${atkPvHint(st, me, atkFrom, G.atkTo)}`; acts = `<button class="primary" data-act="atkGo">攻撃する！</button><button class="ghost" data-act="cancelAtk">やめる</button>`; }
    else hint = noMons ? "相手の場にモンスターがいない！" : AT.top ? "一番ATKが高いモンスターにしか攻撃できない！（光っているモンスター）" : tt.length ? "このモンスターにしか攻撃できない！（光っているモンスター）" : canDirect ? "攻撃する相手モンスターをえらぶか、直接攻撃！" : "攻撃する相手モンスターをえらんでね";
    if (G.atkTo == null) acts = (canDirect ? `<button class="primary" data-act="direct">直接攻撃！</button>` : "") + `<button class="ghost" data-act="cancelAtk">やめる</button>`;
  } else {
    hint = st.turnNo === 1 ? "先攻の1ターン目は攻撃できません" : mainSkipped(st, me) && stepSkipped(st, me, "battle") ? "メインステップとバトルステップが飛ばされています。ターンを終えよう" : mainSkipped(st, me) ? "メインステップが飛ばされています（手札のカードは使えない）" : stepSkipped(st, me, "battle") ? "バトルステップが飛ばされています（攻撃できない）" : "カードをえらんで行動しよう";
    if (sel && sel.z === "hand" && mainSkipped(st, me)) hint = "メインステップが飛ばされているので、このターンは手札のカードを使えません";
    else if (sel && sel.z === "hand"){
      const a0 = acts.length;
      if (pm.manaZ){ const cw = chargeWhy(st, me, sel.i); acts += `<button class="ghost" data-act="charge" ${cw ? "disabled" : ""}>マナに置く${cw ? `（${cw}）` : ""}</button>`; }
      const c = card(pm.hand[sel.i]), t = cardType(c);
      const afford = canPay(st, me, c), short = afford ? "" : costWhy(st, me, c) ? `（${costWhy(st, me, c)}）` : (effCost(st, me, c) === Infinity ? "（コスト∞：ふつうには使えない）" : `（マナが${effCost(st, me, c) - pm.mana.cur}足りない）`);
      if (t === "monster"){
        const ss = ssOf(c);
        if (twOf(c)){ const sp = card(c.id + "~tw"), why = twinWhy(st, me, sel.i); acts += `<button class="mg" data-act="twin" ${why ? "disabled" : ""}>魔法「${esc(sp.name)}」として使う${why ? `（${esc(why)}）` : ""}</button>`; }
        const tn = tribOf(c, st, me), mineN = pm.mz.filter(m => m && !monCannotLeave(m) && (!c.tribTag || hasTag(m.c, c.tribTag))).length;
        if (isDmEvo(c)){ const B = evoBases(st, me, c), ok = canSummonNow(st, me) && afford && B.length > 0; acts += `<button class="primary" data-act="summon" ${ok ? "" : "disabled"}>進化する${!canSummonNow(st, me) ? "（このターンは召喚ずみ）" : !B.length ? `（進化元がいない）` : short}</button>`; if (ok) hint = `自分の${DM_EVO_W(c.dmEvo)}モンスターの上に重ねて出します（出たターンから攻撃できる）`; }
        else if (!(ss && ss.only)){ const ms = massOf(c), msOk = pm.grave.length >= ms, ok = canSummonNow(st, me) && afford && msOk && (tn ? mineN >= tn : freeZone(pm.mz, pm) >= 0); acts += `<button class="primary" data-act="summon" ${ok ? "" : "disabled"}>${tn ? "生贄召喚する" : ms ? `召喚する（質量${ms}）` : "召喚する"}${!canSummonNow(st, me) ? "（このターンは召喚ずみ）" : !msOk ? `（墓地のカードが${ms}枚いる）` : tn && mineN < tn ? `（生贄が${tn}体いる）` : short}</button>`; if (ok) hint = tn ? `自分のモンスター${tn}体を生贄にして召喚します` : `光っているモンスターゾーンを${mobUI() ? "タップ" : "クリック"}しても召喚できます`; }
        else hint = "このカードは特殊召喚でしか出せません";
        if (ss){ const why = ssBlock(st, me, sel.i); acts += `<button class="mg" data-act="ssummon" ${why ? "disabled" : ""}>特殊召喚する${why ? `（${why}）` : ""}</button>`; }
      }
      if (!afford && t !== "monster") hint = `今は使えません${short}${c.frame === "spire" ? "" : "。セットはできます"}`;
      else if (t === "magic" || t === "trap") hint = `光っている魔法・罠ゾーンを${mobUI() ? "タップ" : "クリック"}してもセットできます`;
      else if (t === "monster" && afford) hint = `光っているモンスターゾーンを${mobUI() ? "タップ" : "クリック"}しても召喚できます`;
      if (t === "magic"){ const full = isPersist(c) && freeZone(pm.sz, pm) < 0, why = useWhyShort(st, me, c); acts += `<button class="mg" data-act="activateHand" ${afford && !full && !why ? "" : "disabled"}>発動する${full ? "（魔法・罠ゾーンがいっぱい）" : why ? `（${why}）` : short}</button>`; if (+c.kick > 0 && pm.mana && !c.kickAuto) acts += `<button class="mg" data-act="activateHandKick" ${afford && !full && !why && pm.mana.cur >= effCost(st, me, c) + +c.kick ? "" : "disabled"}>キッカー${+c.kick}も払って発動</button>`; }
      if (t === "equip" && afford){ const any = ["a", "b"].some(o => P(st, o).mz.some((m, j) => m && canEquipOn(st, pm.hand[sel.i], o, j))); hint = any ? `光っているモンスターを${mobUI() ? "タップ" : "クリック"}して装備（相手のでもOK）。装備コスト ${eqCostOf(c)}` : "装備できるモンスターがいません（キャパが足りない）"; }
      if (t !== "monster" && t !== "equip" && c.frame !== "spire") acts += `<button class="${t === "trap" ? "tr" : ""}" data-act="set" ${freeZone(pm.sz, pm) < 0 ? "disabled" : ""}>セットする</button>`;
      if (hfOf(c)){ const why = hfWhy(st, me, sel.i), n = (pm.hf || {})[c.id] || 0; acts += `<button class="mg" data-act="hfuse" ${why ? "disabled" : ""}>フュージョンする${why ? `（${why}）` : ""}${n ? `［いま${n}枚］` : ""}</button>`; }
      if (c.cycle){ const why = cycleWhy(st, me, sel.i), n = +c.cycle.n || 0; acts += `<button data-act="cycle" ${why ? "disabled" : ""}>サイクリング${n > 0 && pm.mana ? `（マナ${n}）` : ""}${why ? `（${why}）` : ""}</button>`; }
      if (c.cryst && t === "monster"){ const why = crystWhy(st, me, sel.i); acts += `<button class="mg" data-act="cryst" ${why ? "disabled" : ""}>結晶で置く（${pm.mana ? `マナ${+c.cryst.n || 0}・` : ""}カウントダウン${+c.cryst.k || 2}）${why ? `（${why}）` : ""}</button>`; }
      // the same buttons right under the hand, so you don't have to look back up to the battle zone
      handActs = acts.slice(a0);
    }
    if (sel && sel.z === "mz" && sel.s === "me"){
      const m = pm.mz[sel.i];
      if (m){ const why = st.turnNo === 1 ? "" : sick(st, me, sel.i) ? "（出たターンは攻撃できない）" : !atkCondOk(st, me, sel.i) ? "（攻撃の条件を満たしていない）" : hasAb(st, me, sel.i, "noAttack") ? "（攻撃できない）" : charmActive(st, m) ? "（魅了されている）" : ""; acts += `<button class="primary" data-act="attack" ${canAttack(st, me, sel.i) ? "" : "disabled"}>攻撃する${why}</button>`; }
    }
    if (sel && sel.z === "sz" && sel.s === "me"){
      const z = pm.sz[sel.i];
      if (z && !z.face){
        const t = cardType(card(z.c));
        { const ok = t === "magic" || z.turn < st.turnNo, af = canPay(st, me, card(z.c)), why = ok ? useWhyShort(st, me, card(z.c)) : ""; acts += `<button class="${t === "trap" ? "tr" : "mg"}" data-act="activateSet" ${ok && af && !why ? "" : "disabled"}>発動する${!ok ? "（次のターンから）" : why ? `（${why}）` : !af ? "（マナが足りない）" : ""}</button>`; const kc = card(z.c); if (+kc.kick > 0 && pm.mana) acts += `<button class="${t === "trap" ? "tr" : "mg"}" data-act="activateSetKick" ${ok && af && !why && pm.mana.cur >= effCost(st, me, kc) + +kc.kick ? "" : "disabled"}>キッカー${+kc.kick}も払って発動</button>`; }
      }
    }
    acts += `<button data-act="endTurn">ターン終了</button>`;
  }
  // manual tools for the selected field monster
  let manual = "";
  if (!st.winner && manualOn() && sel && (sel.z === "mz" || sel.z === "sz")){
    const X = sel.s === "me" ? pm : po, z = X[sel.z][sel.i];
    if (z && (sel.s === "me" || sel.z === "mz" || z.face)){
      manual = `<div class="row" style="justify-content:center;gap:6px"><span class="note">手動：「${esc(card(z.c).name)}」</span>${sel.z === "mz" ? `<button class="small" data-man="atk" data-d="-50">ATK−50</button><button class="small" data-man="atk" data-d="50">ATK+50</button>${eqsOf(z).map((e, k) => `<button class="small" data-man="uneq" data-k="${k}">「${esc(card(e.c).name)}」を外す</button>`).join("")}` : ""}<button class="small danger" data-man="grave">墓地へ送る</button>${sel.s === "me" ? `<button class="small" data-man="hand">手札に戻す</button>` : ""}${sel.s === "me" && sel.z === "mz" ? `<button class="small" data-man="give" ${po.mz.some(x => !x) || po.nolim ? "" : "disabled title=\"相手の場がいっぱい\""}>相手の場に送る</button>` : ""}</div>`;
    }
  }
  if (G.spectate && !st.winner){ hint = `観戦中：${esc(pm.name)} vs ${esc(po.name)}`; acts = `<button class="ghost" data-act="leave">観戦をやめる</button>`; manual = ""; }
  const last = st.log[st.log.length - 1];
  // 今このまま使える手札（光らせる）
  const handCan = i => { if (!myTurn || !free || G.spectate || st.winner || atkFrom != null) return false; try{
    const id = pm.hand[i], c = card(id), t = cardType(c), af = canPay(st, me, c), out = m => !(typeof monCannotLeave === "function" && monCannotLeave(m));
    if (t === "monster"){ const ss = ssOf(c), tn = tribOf(c, st, me);
      if (af && canSummonNow(st, me) && !(ss && ss.only) && pm.grave.length >= massOf(c) && (isDmEvo(c) ? evoBases(st, me, c).length > 0 : tn ? pm.mz.filter(m => m && out(m)).length >= tn : pm.mz.some(m => !m) || !!pm.nolim)) return true;
      return !!(ss && !ssBlock(st, me, i)); }
    if (t === "magic") return af && !useWhyShort(st, me, c) && !(typeof isAtkReply === "function" && isAtkReply(normFx(c))) && !(isPersist(c) && !pm.sz.some(z => !z) && !pm.nolim);
    if (t === "equip") return af && ["a", "b"].some(o => P(st, o).mz.some((m, j) => m && canEquipOn(st, id, o, j)));
  }catch(e){} return false; };
  const handCard = (id, i) => cardHTML(symView(st, me, card(id)), `pick ${sel && sel.z === "hand" && sel.i === i ? "sel" : ""} ${handCan(i) ? "can" : ""} ${pm.exTemp && pm.exTemp.i === i && pm.exTemp.id === id ? "ex-temp" : ""} ${pm.mana && !canPay(st, me, card(id)) && cardType(card(id)) !== "trap" ? "dim" : ""}`, `data-z="hand" data-s="me" data-i="${i}" tabindex="0" role="button"`, mOpt(me));
  const handHTML = G.spectate ? (pm.hand.map(() => backHTML("", "", pm.sleeve)).join("") || `<p class="muted">手札なし</p>`) : pm.hand.map(handCard).join("") || `<p class="muted">手札なし</p>`;
  const logHTML = st.log.slice(-60).reverse().map(l => `<li>${l.s ? `<b>${esc(nm(st, l.s))}</b>：` : ""}${logLinks(esc(l.m))}</li>`).join("");
  const prev = G.prevLp || {}; G.prevLp = { me: pm.lp, op: po.lp };
  const manaBox = (p, who) => p.manaZ ? manaZoneHTML(p, who) : p.mana ? `<div class="manabar" title="${who}のマナ"><span class="lbl">${who}のマナ</span><b>${p.mana.cur}<small>/${p.mana.max}</small></b><span class="gems">${Array.from({ length: Math.max(p.mana.max, p.mana.cur) }, (_, k) => `<i class="${k < p.mana.cur ? "" : "off"}"></i>`).join("")}${Array.from({ length: Math.max(0, MAX_MANA - Math.max(p.mana.max, p.mana.cur)) }, () => `<i class="lock"></i>`).join("")}</span></div>` : "";
  // シールドデッキ: LPのかわりにシールドの枚数と、裏向きのシールド
  const shieldBox = (p, key) => p.shieldOn ? `<div class="shieldz" data-shd="${key}" title="シールド（ブレイクされると手札へ。0枚のときに直接攻撃を受けると負け）"><span class="lbl">シールド</span><span class="shs">${(p.shields || []).map(() => `<i></i>`).join("") || `<span class="note">なし</span>`}</span><b>${(p.shields || []).length}</b></div>` : "";
  const lpv = (p, key) => p.shieldOn ? `<span class="lpv shd ${(p.shields || []).length ? "" : "low"}" title="シールドの枚数"><small>シールド</small>${(p.shields || []).length}</span>` : `<span class="lpv ${p.lp <= 300 ? "low" : ""}" data-lp="${key}"><small>LP</small>${p.lp}</span>`;
  const lpBox = (p, key) => p.shieldOn ? `<div id="lp-${key}" class="lp shd ${(p.shields || []).length ? "" : "low"}"><small>シールド</small><b>${(p.shields || []).length}</b></div>` : `<div id="lp-${key}" data-lp="${key}" class="lp ${p.lp <= 300 ? "low" : ""} ${prev[key] != null && p.lp < prev[key] ? "hurt" : ""}"><small>LP</small><b>${p.lp}</b></div>`;
  // LPの目もり: 1つ100。10こを超えたぶんは数字だけで見せる
  const lpPips = p => p.shieldOn ? "" : `<span class="lp-pips ${p.lp <= 300 ? "low" : ""}" aria-hidden="true">${Array.from({ length: 10 }, (_, k) => `<i class="${p.lp > k * 100 ? "on" : ""}"></i>`).join("")}</span>`;
  // ---- メインボタン（アリーナ風）: 状況でラベルが変わる。PCは右下、スマホはバトルゾーンの右 ----
  const atkL = atkReady(st, me);
  if (G.atkMode && (!atkL.length || atkFrom != null)) G.atkMode = false;
  if (G.atkMode) hint = "攻撃するモンスターをえらんでね（赤く光っているモンスター）";
  const mBr = `<br class="mbr">`;
  let mb = "";
  if (!st.winner && !G.spectate){
    if (!myTurn) mb = `<button type="button" class="mainbtn" disabled>相手の${mBr}ターン</button>`;
    else if (!free) mb = `<button type="button" class="mainbtn" disabled>待って${mBr}います…</button>`;
    else if (atkFrom != null) mb = G.atkTo != null && !mobUI() ? `<button type="button" class="mainbtn go" data-act="atkGo">攻撃${mBr}する</button><button type="button" class="mainsub" data-act="cancelAtk">やめる</button>` : `<button type="button" class="mainbtn" data-act="cancelAtk">攻撃を${mBr}やめる</button>`;
    else if (G.atkMode) mb = `<button type="button" class="mainbtn" data-act="endTurn">ターン${mBr}終了</button><button type="button" class="mainsub" data-act="atkModeOff">もどる</button>`;
    else if (atkL.length) mb = `<button type="button" class="mainbtn go" data-act="atkMode">攻撃へ</button><button type="button" class="mainsub" data-act="endTurn">ターン終了</button>`;
    else mb = `<button type="button" class="mainbtn" data-act="endTurn">ターン${mBr}終了</button>`;
  }
  // ---- スマホ（640px以下）: 相手のバー・選んだカードの操作シート・扇形の手札・丸いターン終了（PCではCSSでかくす） ----
  const mAT = atkFrom != null && !st.winner ? atkTargets(st, me, atkFrom) : null, mDir = !!(mAT && mAT.direct);
  const mShd = p => p.shieldOn ? `<span class="mb-shd" aria-hidden="true">${(p.shields || []).map(() => "<i></i>").join("")}</span>` : "";
  const mbar = `<div class="mbar ${mDir ? "aimd" : ""}" ${mDir ? `data-act="direct"` : ""}><div class="mb-l"><span class="mb-who">${esc(po.name)}</span><span class="mb-sub">手札 ${po.hand.length}・山札 ${po.deck.length}</span><button type="button" class="chip" data-grave="op:grave">墓地 ${po.grave.length}</button></div>${mShd(po)}${lpv(po, "op")}${mDir ? `<button type="button" class="mb-direct" data-act="direct">ここをタップで直接攻撃</button>` : ""}</div>`;
  const mSelC = (() => {
    if (atkFrom != null) return pm.mz[atkFrom] ? { c: monCard(pm.mz[atkFrom]), m: pm.mz[atkFrom], s: me } : null;
    if (!sel) return null;
    if (sel.z === "hand"){ const id = pm.hand[sel.i]; return id && !G.spectate ? { c: symView(st, me, card(id)), s: me } : null; }
    const X = sel.s === "me" ? pm : po, z = X[sel.z] && X[sel.z][sel.i]; if (!z) return null;
    if (sel.z === "sz" && !z.face && (sel.s !== "me" || G.spectate)) return null;
    return sel.z === "mz" ? { c: monCard(z), m: z, s: sel.s === "me" ? me : op } : { c: card(z.c), s: sel.s === "me" ? me : op };
  })();
  const mHead = mSelC ? `<div class="ms-head">${cardHTML(mSelC.c, "xs", "", mOpt(mSelC.s))}<div class="ms-info"><b>${esc(mSelC.c.name)}</b><span>${esc(typeLabel(mSelC.c))}</span></div>${mSelC.m ? `<span class="ms-atk">ATK ${fmtN(atkOf(mSelC.m))}</span>` : cardType(mSelC.c) === "monster" ? `<span class="ms-atk">ATK ${fmtN(baseAtk(mSelC.c))}</span>` : ""}</div>` : "";
  let mExtra = "";
  if (sel && sel.z === "mz" && sel.s === "me" && atkFrom == null && pm.mz[sel.i] && !G.spectate && !st.winner){
    const z = pm.mz[sel.i];
    if (hasTrig(monCard(z), "act")){ const no = actWhy(st, me, sel.i); mExtra += `<button type="button" data-actmon="${sel.i}" ${no ? "disabled" : ""}>能力${no ? `（${esc(no)}）` : ""}</button>`; }
    if (hasAb(st, me, sel.i, "evolve") && !z.evolved){ const no = evoWhy(st, me, sel.i); mExtra += `<button type="button" data-evomon="${sel.i}" ${no ? "disabled" : ""}>エボルヴ${no ? `（${esc(no)}）` : ""}</button>`; }
  }
  const mActs = acts.replace(`<button data-act="endTurn">ターン終了</button>`, "");
  const mSheetOn = !!(st.winner || G.spectate || atkFrom != null || mSelC);
  const mHint = atkFrom != null && !st.winner ? (mDir ? "光っている相手のモンスターか、上の相手のバーをタップして攻撃" : "光っている相手のモンスターをタップして攻撃") : hint;
  const msheet = `<div class="msheet"><div class="ms-grip" aria-hidden="true"></div>${mHead}<div class="ms-hint">${mHint}</div><div class="ms-acts">${mActs}${mExtra}${mSelC && atkFrom == null ? `<button type="button" class="ghost" data-act="mdetail">詳細</button>` : ""}${!st.winner && !G.spectate && sel && atkFrom == null ? `<button type="button" class="ghost" data-act="mclose">とじる</button>` : ""}</div></div>`;
  const mN = pm.hand.length, mR = Math.min(6, 36 / Math.max(1, mN)), mY = Math.min(2.5, 15 / Math.max(1, mN));
  const mhand = `<div class="hand mhand" style="--n:${mN};--d:${Math.max(1, mN - 1)}">${G.spectate ? pm.hand.map(() => backHTML("", "", pm.sleeve)).join("") : pm.hand.map((id, i) => { const k = i - (mN - 1) / 2; return `<div class="hslot" style="--r:${(k * mR).toFixed(1)}deg;--y:${(k * k * mY).toFixed(1)}px">${handCard(id, i)}</div>`; }).join("")}${mN ? "" : `<p class="muted">手札なし</p>`}</div>`;
  const mSh = mSheetOn && !dragging(); // ドラッグ中は手札の扇のまま（うすく）
  const mdock = `<div class="mdock ${mSh ? "sheet" : ""}">${mSh ? msheet : `${fbActs || gsActs ? `<div class="mfb">${fbActs}${gsActs}</div>` : ""}${mN && myTurn && free ? `<div class="mhint">タップで選ぶ ・ 上にスワイプで使う</div>` : ""}${mhand}`}</div>`;
  const mEnd = !st.winner && !G.spectate && myTurn && free && atkFrom == null ? `<button type="button" class="mend" data-act="endTurn">ターン<br>終了</button>` : "";

  const recentHTML = (st.recent || []).length ? `<div class="recent"><span class="note">最近使われたカード</span><div class="rc-list">${st.recent.slice().reverse().map(r => `<div class="rc ${r.s === me ? "mine" : "theirs"}">${cardHTML(card(r.c), "xs pick", `data-cid="${esc(r.c)}" data-where="${r.s === me ? "あなた" : esc(P(st, r.s).name)}が使った" tabindex="0" role="button"`, mOpt(r.s))}<small>${r.s === me ? "あなた" : esc(P(st, r.s).name)}</small></div>`).join("")}</div></div>` : "";
  // 描き直しても、盤面とログの見ている位置を保つ
  const keepTop = [".table", ".sd-a", ".sd-b"].map(q => [q, ($("#board " + q) || {}).scrollTop || 0]);
  $("#board").innerHTML = `
  <div class="board">
    <div class="table">
      ${mbar}
      ${manaBox(po, esc(po.name))}${blockBox(po, esc(po.name))}${shieldBox(po, "op")}
      <div class="mstat op"><span class="who">${esc(po.name)}</span><span>山札 ${po.deck.length}</span>${(po.ex || []).length ? `<span>EX ${po.ex.length}</span>` : ""}<button class="chip" data-grave="op:grave">墓地 ${po.grave.length}</button>${(po.exile || []).length ? `<button class="chip" data-grave="op:exile">廃棄 ${po.exile.length}</button>` : ""}${lpv(po, "op")}${noLoseBy(st, O(me)) ? `<span class="nolose" title="「${esc(noLoseBy(st, O(me)))}」の効果で負けない">負けない</span>` : ""}</div>
      <div class="ohand">${backHTML("xs", "", po.sleeve)}<span class="cnt-x">×${po.hand.length - (exTempOk(po) ? 1 : 0)}</span><span class="lbl">手札（${esc(po.name)}）</span></div>
      <span class="zlabel">相手の魔法・罠ゾーン</span>
      <div class="zones st">${zoneHTML(op, "sz")}</div>
      ${standingEqHTML(st, op, false)}
      <span class="zlabel">相手のモンスターゾーン${mzCount(po)}</span>
      ${mzBox(op)}
      <div class="bz">
        ${st.field ? `<div class="fieldz" data-field title="フィールド（${fieldMine(card(st.field.c)) ? "出した人にだけ効く" : "お互いに効く"}）"><span class="flbl">フィールド</span>${cardHTML(card(st.field.c), "xs pick", `data-field tabindex="0" role="button"`)}<span class="note">${esc(P(st, st.field.o).name)} が出した${(st.field.mats || []).length ? `・質量${st.field.mats.length}` : ""}</span></div>` : ""}
        <h2>バトルゾーン</h2>
        <div class="turnline">ターン${st.turnNo}・${G.spectate ? `<span class="me">${esc(P(st, st.turn).name)} のターン</span>` : myTurn ? `<span class="me">あなたのターン</span>` : `<span class="op">${esc(po.name)} のターン</span>`}${myTurn && !pm.mana && !st.summoned ? "（召喚できる）" : ""}</div>
        ${st.chain && st.chain.length ? `<div class="chainrow onboard"><span class="note">チェーン中：</span>${st.chain.map((l, k) => `<button type="button" class="link ${l.s === me ? "mine" : ""}" data-cid="${esc(l.c)}" data-where="チェーン${k + 1}">${k + 1}. ${l.summon ? (l.special ? "特殊召喚：" : "召喚：") : ""}${esc(card(l.c).name)}<small>${l.s === me ? "あなた" : esc(P(st, l.s).name)}</small></button>`).join('<span class="arr">→</span>')}</div>` : ""}
        <div class="lastlog">${st.log.filter(l => !/^ターン\d+：/.test(l.m || "")).slice(-3).reverse().map((l, k) => `<div class="${k ? "older" : ""}">${logLinks(esc((l.s ? nm(st, l.s) + "：" : "") + l.m))}</div>`).join("")}</div>
        ${recentHTML}
        <div id="turnTimer" class="turn-timer">${timerHTML()}</div>
        <div class="msg">${hint}</div>
        <div class="mainbar">${mb}</div>
        <div class="actions">${acts}</div>
        ${manual}
      </div>
      <span class="zlabel">自分のモンスターゾーン${mzCount(pm)}</span>
      ${mzBox(me)}
      <span class="zlabel">自分の魔法・罠ゾーン</span>
      <div class="zones st">${zoneHTML(me, "sz")}</div>
      ${standingEqHTML(st, me, true)}
      <div class="mstat"><span class="who">${esc(pm.name)}${G.spectate ? "" : "（あなた）"}</span><button class="chip" data-grave="me:deck">山札 ${pm.deck.length}</button>${(pm.ex || []).length ? `<button class="chip exchip" data-exopen>EX ${pm.ex.length}</button>` : ""}<button class="chip" data-grave="me:grave">墓地 ${pm.grave.length}</button>${(pm.exile || []).length ? `<button class="chip" data-grave="me:exile">廃棄 ${pm.exile.length}</button>` : ""}${lpv(pm, "me")}${noLoseBy(st, me) ? `<span class="nolose" title="「${esc(noLoseBy(st, me))}」の効果で負けない">負けない</span>` : ""}</div>
      <span class="zlabel">手札</span>
      <div class="hand" style="--n:${pm.hand.length}">${handHTML}</div>
      ${handActs ? `<div class="actions hand-acts">${handActs}</div>` : ""}
      ${fbActs || gsActs ? `<div class="actions hand-acts fb-acts">${fbActs}${gsActs}</div>` : ""}
      ${shieldBox(pm, "me")}${manaBox(pm, "あなた")}${blockBox(pm, "あなた")}
      ${mdock}
    </div>
    <aside class="side">
      <div class="sd-a">
      <div class="wh in"><span class="wh-en" aria-hidden="true">STATUS</span><b class="wh-jp">プレイヤー</b></div>
      <div class="box" style="display:flex;flex-direction:column;gap:12px">
        <div class="pl"><div><div class="nm">${esc(po.name)}</div><div class="pile">手札 ${po.hand.length - (exTempOk(po) ? 1 : 0)}・山札 ${po.deck.length}${(po.ex || []).length ? ` EX ${po.ex.length}` : ""}<button class="chip" data-grave="op:grave">墓地 ${po.grave.length}</button>${(po.exile || []).length ? `<button class="chip" data-grave="op:exile">廃棄 ${po.exile.length}</button>` : ""}</div></div>${lpBox(po, "op")}${lpPips(po)}</div>${potRow(po, false)}
        <div class="pl"><div><div class="nm">${esc(pm.name)}${G.spectate ? "" : "（あなた）"}</div><div class="pile"><button class="chip" data-grave="me:deck">山札 ${pm.deck.length}</button>${(pm.ex || []).length ? `<button class="chip exchip" data-exopen>EX ${pm.ex.length}</button>` : ""}<button class="chip" data-grave="me:grave">墓地 ${pm.grave.length}</button>${(pm.exile || []).length ? `<button class="chip" data-grave="me:exile">廃棄 ${pm.exile.length}</button>` : ""}</div></div>${lpBox(pm, "me")}${lpPips(pm)}</div>${potRow(pm, !G.spectate, !G.spectate)}
        ${G.mode === "online" ? `<div class="note">部屋 ${esc(G.code)}</div>` : ""}
        ${boptOpenHTML()}${G.mode === "cpu" ? `<label class="row cpuspd" style="gap:8px">CPUの速さ<select data-cpuspd aria-label="CPUの速さ">${Object.entries(CPU_SPD).map(([k, v]) => `<option value="${k}"${cpuSpd() === k ? " selected" : ""}>${v[1]}</option>`).join("")}</select></label><label class="row cpuspd" style="gap:8px">CPUのつよさ<select data-cpulv aria-label="CPUのつよさ">${Object.entries(CPU_LV).map(([k, v]) => `<option value="${k}"${cpuLv() === k ? " selected" : ""}>${v}</option>`).join("")}</select></label>` : ""}${boptCloseHTML()}
      </div>
      ${G.test ? testBoxHTML(st, pm) : ""}
      ${manualPanelOn() || G.test ? `<div class="box">
        <h3>手動で効果を処理${G.test ? "" : `<button class="small ghost" data-act="manualOff" style="float:right;margin-top:-2px">かくす</button>`}</h3>
        <div class="adj">
          <span>自分のLP</span><div class="seg">${[-100, -50, 50, 100].map(d => `<button data-adj="me" data-d="${d}" ${st.winner ? "disabled" : ""}>${d > 0 ? "+" : "−"}${Math.abs(d)}</button>`).join("")}</div>
          <span>相手のLP</span><div class="seg">${[-100, -50, 50, 100].map(d => `<button data-adj="op" data-d="${d}" ${st.winner ? "disabled" : ""}>${d > 0 ? "+" : "−"}${Math.abs(d)}</button>`).join("")}</div>
        </div>
        <div class="row" style="margin-top:10px"><button class="small" data-act="draw" ${st.winner ? "disabled" : ""}>1枚引く</button><button class="small" data-act="graveHand" ${st.winner ? "disabled" : ""}>墓地から手札へ</button></div>
        <label class="row" style="gap:6px;margin-top:8px;cursor:pointer;flex-wrap:nowrap;align-items:center"><input type="checkbox" style="flex:none;width:auto" data-manualtog ${manualOn() ? "checked" : ""}> 場のカードに手動ボタン（ATK±・墓地へ送る）を出す</label>
        <div class="row" style="margin-top:8px"><button class="small danger" data-act="surrender" ${st.winner ? "disabled" : ""}>${G.surArm ? "本当に投了" : "投了"}</button><button class="small ghost" data-act="leave">ぬける</button>${soundBtnHTML()}</div>
      </div>` : `<div class="box"><div class="row"><button class="small danger" data-act="surrender" ${st.winner ? "disabled" : ""}>${G.surArm ? "本当に投了" : "投了"}</button><button class="small ghost" data-act="leave">ぬける</button>${soundBtnHTML()}<button class="small ghost" data-act="manualOn" title="LP±・1枚引く・墓地から手札へ・場のカードの手動ボタン">手動ボタンを出す</button></div></div>`}
      </div>
      <div class="sd-b"><div class="wh in"><span class="wh-en" aria-hidden="true">LOG</span><b class="wh-jp">対戦の記録</b></div>${recentHTML}<div class="box"><h3>ログ</h3><ul class="log">${logHTML}</ul></div></div>
      ${mb ? `<div class="mainbar pc">${mb}</div>` : ""}
    </aside>
  </div>`;
  keepTop.forEach(([q, y]) => { const e = y && $("#board " + q); if (e) e.scrollTop = y; });
  renderDetail(currentDetail());
  playEvents(prev, { me: pm.lp, op: po.lp });
}

/* ================= animations ================= */
const reduceMotion = (() => { try{ return matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){ return false; } })();
const sideOf = s => s === G.slot ? "me" : "op";
// まとめて表示しているモンスターは、代表の1枚（data-grpm にまとめた番号が入っている）を返す
const zoneEl = (s, kind, i) => document.querySelector(`#board [data-z="${kind}"][data-s="${sideOf(s)}"][data-i="${i}"]`) || (kind === "mz" ? document.querySelector(`#board [data-z="mz"][data-s="${sideOf(s)}"][data-grpm~="${i}"]`) : null);
const center = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; };
function fxEl(cls, html, x, y){
  const d = document.createElement("div"); d.className = "fxa " + cls; d.innerHTML = html;
  if (x != null){ d.style.left = x + "px"; d.style.top = y + "px"; }
  document.body.appendChild(d);
  d.addEventListener("animationend", () => d.remove());
  setTimeout(() => d.remove(), 2500);
  return d;
}
function burst(el, text){ if (!el) return; const c = center(el); fxEl("fxburst", `<span>${text}</span>`, c.x, c.y); }
function spark(x, y){ fxEl("fxspark", "", x, y); }
function playEvents(prevLp, nowLp){
  if (!G || !G.st) return;
  const st = G.st, seen = G.evSeen == null ? (st.evn || 0) : G.evSeen;
  const pending = (st.ev || []).filter(e => e.n > seen);
  // The EX reveal already includes the ace quote. Keep draws private.
  const list = pending.filter((e,i) => !(e.type === "ace" && !e.draw &&
    pending.slice(0,i).some(x => x.type === "fusion" && x.s === e.s && x.c === e.c)));
  G.evSeen = st.evn || 0;
  for (const k of ["me", "op"]){
    if (prevLp && prevLp[k] != null && nowLp[k] !== prevLp[k]){
      const el = [...document.querySelectorAll(`[data-lp="${k}"]`)].find(x => x.offsetParent) || document.getElementById("lp-" + k); if (!el) continue;
      const c = center(el), d = nowLp[k] - prevLp[k];
      setTimeout(() => fxEl("fxfloat " + (d < 0 ? "neg" : "pos"), (d > 0 ? "+" : "−") + Math.abs(d), c.x, c.r.top), reduceMotion ? 0 : list.length * 200);
    }
  }
  if (reduceMotion){ const s = list.map(sfxFor).find(Boolean); if (s) sfx(s); sfxEnd(); return; }
  // one after another: a spell banner gets time to show before its hits, each hit gets its own beat (ツインストライク → 2 hits)
  const GAP = { shieldBreak: 2400, spell: 900, summon: 900, attack: 560, hit: 420, fusion: 3250, turn: 1250, gj: 1500 };
  let t = 0;
  list.forEach(e => { setTimeout(() => { try{ animateEvent(e); }catch(err){} try{ const s = sfxFor(e); if (s) sfx(s); }catch(err){} }, t); t += e.type === "ace" ? (aceShown(e) ? cinematicDurations[cinematicMode(e)] * 1000 + 50 : 0) : GAP[e.type] || 320; });
  setTimeout(sfxEnd, t);
}
// 融合召喚の演出: 素材がうずを巻いて中心に吸いこまれ、光って、融合モンスターが現れる
function aceShown(e){ return !e.draw || (!!G && !G.spectate && e.s === G.slot); }
// Shared timing for the workshop preview, battle animation queue and audio.
const cinematicDurations = [2.4,3,3.2,3.2,3.2];
function cinematicMode(e){
  if (e.type !== "fusion") return aceOf(card(e.c))?.style === "ring" ? 1 : 0;
  const kind = e.kind || (e.lbl ? sxOf(card(e.c))?.k : "cf");
  return kind === "xyz" ? 3 : kind === "syn" ? 4 : 2;
}
const cinematicSounds = new Map();
let activeCutSound = null;
function cutSound(ctx, gain, mode){
  if (!cinematicSounds.has(mode)){
    const buffer = ctx.createBuffer(1,Math.round(24000*cinematicDurations[mode]),24000);
    synthCut(buffer.getChannelData(0),mode);
    cinematicSounds.set(mode,buffer);
  }
  if (activeCutSound) activeCutSound.stop();
  gain.gain.value *= .72;
  const src = ctx.createBufferSource();
  src.buffer = cinematicSounds.get(mode); src.connect(gain); src.start();
  activeCutSound = src;
  src.onended = () => { if (activeCutSound === src) activeCutSound = null; };
}
// 24 kHz: filtered air, steel transients, low impact and short room reflections.
function synthCut(v,m){
 const sr=24000,hit=[.45,.84,1.28,1.28,1.28][m],pi=2*Math.PI;
 let seed=8581+m,lo=0,mid=0,sub=0;
 const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1};
 for(let i=0;i<v.length;i++){
   const t=i/sr,u=t-hit,n=noise(),rush=Math.exp(-Math.abs(u+.075)*(u<-.075?6:28));
   lo+=.058*(n-lo);mid+=(.12+.54*rush)*(n-mid);sub+=.012*(n-sub);
   v[i]=(1.22*lo+.33*(mid-lo)+.045*n)*rush+sub*Math.min(1,t*4)*Math.exp(-Math.abs(u)*2)*1.35;
   if(m===2 && u<0)v[i]+=(.9*lo+.16*mid)*(.5-.5*Math.cos(14*t+9*t*t))*Math.min(t*2,1);
   if(u>=0){
     const phase=pi*((m===3?39:51)*u+4.7*(1-Math.exp(-32*u)));
     v[i]+=(.62*Math.sin(phase)+.23*Math.sin(phase*2.014)+.11*Math.sin(phase*3.01))*Math.exp(-5.3*u);
     v[i]+=2.8*lo*Math.exp(-6*u)+.72*(n-mid)*Math.exp(-90*u)+.34*mid*Math.exp(-17*u);
   }
 }
 function strike(time,f,g,tail){
   const start=Math.floor(time*sr);
   for(let j=0;j<Math.min(v.length-start,sr*tail);j++){
     const t=j/sr,x=t*pi*f;
     v[start+j]+=g*(.44*noise()*Math.exp(-130*t)+(.5*Math.sin(x)+.26*Math.sin(x*1.491)+.16*Math.sin(x*2.707)+.08*Math.sin(x*4.19))*Math.exp(-6*t/tail));
   }
 }
 if(m===0){strike(.115,1730,.22,.43);strike(.446,1190,.41,1.09);strike(.458,1241,.25,1.26)}
 if(m===1){strike(.12,347,.3,1.65);strike(.68,1040,.16,1.45)}
 if(m===2){strike(.17,235,.34,1.2);strike(.672,157,.34,1.1)}
 if(m===3){[.29,.59,.89].forEach((t,i)=>{strike(t,184-i*24,.73,.36);strike(t+.016,1800-i*210,.26,.26)})}
 if(m===4){[.21,.43,.65,.87].forEach((t,i)=>strike(t,[987,1318,1480,1975][i],.24,1.1))}
 strike(hit+.014,[246,440,185,105,659][m],.39,1.72);
 strike(hit+.021,[247,441,183,108,661][m],.26,1.92);
 let peak=0;
 for(let i=0;i<v.length;i++){
   let x=v[i]+.24*(v[i-847]||0)-.19*(v[i-1401]||0)+.16*(v[i-2117]||0)+.14*(v[i-3699]||0);
   v[i]=Math.tanh(1.38*x)*Math.min(1,(v.length-i)/3900,i/240);peak=Math.max(peak,Math.abs(v[i]));
 }
 for(let i=0;i<v.length;i++)v[i]*=.88/peak;
}

function fusionFx(e){
  document.querySelectorAll(".fxa.fxspell").forEach(x => x.remove());
  showCut(e,card(e.c),cinematicMode(e));
}
function aceFx(e){
  if (aceShown(e)) showCut(e,card(e.c),cinematicMode(e));
}
function showCut(e, hero, mode, preview=false){
  const draw = !!e.draw, settings = aceOf(hero);
  const enemy = !preview && G && (G.spectate || sideOf(e.s) !== "me");
  const level = lvOf(hero);
  const loadArt = x => {
    if (!x?.img) return null;
    const im = new Image(); im.src = artSrc(x.img); return im;
  };
  const art = preview ? $("#cv") : loadArt(hero);
  const materials = preview && mode >= 2 ? [1,2,3].map(n=>({name:"素材 "+n})) : (e.mats || []).slice(0,6).map(id=>card(id));
  const matImages = materials.map(loadArt);
  const cv = document.createElement("canvas"), c = cv.getContext("2d");
  if (!c) return;
  const W=720,H=1280;
  cv.width=W; cv.height=H;
  cv.className="cinematic-cut";cv.setAttribute("aria-hidden","true");
  cv.style.cssText="position:fixed;left:0;top:0;width:100%;height:100%;object-fit:contain;pointer-events:none;z-index:8600";
  document.querySelectorAll(".cinematic-cut").forEach(el=>el.remove());
  document.body.appendChild(cv);
  const dur=()=>cinematicDurations[mode], cl=x=>Math.min(1,Math.max(0,x)),r=(t,a,b)=>cl((t-a)/(b-a)),out=x=>1-(1-x)**4,smooth=x=>x*x*(3-2*x),tau=Math.PI*2;
function save(x=0,y=0,rot=0,s=1){c.save();c.translate(x,y);c.rotate(rot);c.scale(s,s)}
function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function stroke(d,col,w=1){c.lineWidth=w;c.strokeStyle=col;c.stroke(new Path2D(d))}
function shape(d,col,edge,w=1){const path=new Path2D(d);c.fillStyle=col;c.fill(path);if(edge)stroke(d,edge,w)}
function txt(s,x,y,n,col='#fff',font='Zen',max=700,align='center'){c.fillStyle=col;c.font='700 '+n+'px ' + (font==='CP'?'Chakra Petch,Oxanium,sans-serif':'Zen Kaku Gothic New,M PLUS 1,sans-serif');c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y,max)}
function light(x,y,rad,col){let g=c.createRadialGradient(x,y,0,x,y,rad);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');rect(x-rad,y-rad,2*rad,2*rad,g)}
function line(x,y,X,Y,col,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
function flare(x,y,s,col){save(x,y,0,s);c.globalCompositeOperation='lighter';light(0,0,70,col);shape('M-170 0L-5 -4 0 -60 6 -4 170 0 6 4 0 60 -5 4Z','#ffffff');c.restore()}
function random(i){let x=Math.sin(i*425.563+11)*47829.428;return x-Math.floor(x)}
function bolt(x,y,X,Y,t,i,w){let d='M'+x+' '+y;for(let j=1;j<=14;j++){let n=(random(i*151+j+Math.floor(t*13)*37)-.5)*Math.sin(j*Math.PI/14);d+=' L'+(x+(X-x)*j/14+80*n)+' '+(y+(Y-y)*j/14+100*n)}stroke(d,accent+'4d',w*5);stroke(d,accent,w*2);stroke(d,'#ffffff',w)}

const summonNames=['雷光一閃','星環召喚','融合召喚','エクシーズ召喚','シンクロ召喚'];
const summonEN=['OVERDRIVE','SUMMON','FUSION','XYZ','SYNCHRO'];
const palette=['#16edff','#ffbe42','#dd65ff','#598aff','#5affc7'];
const edge=['#ff3685','#42dfff','#ff884a','#ffcb42','#85cdff'];
  const accent=mode>=2?palette[mode]:settings?.col||palette[mode], secondary=edge[mode];
  function picture(im,x,y,w,h){
    if(!im || !(im.naturalWidth || im.tagName==="CANVAS")) return false;
    const scale=Math.max(w/im.width,h/im.height);
    save();c.beginPath();c.rect(x,y,w,h);c.clip();
    c.drawImage(im,x+(w-im.width*scale)/2,y+(h-im.height*scale)/2,im.width*scale,im.height*scale);
    c.restore();return true;
  }
  function drawArt(t){
    if(!picture(art,0,0,720,720)){
      save(360,360);ring(t,236,.5);flare(0,0,1.3,accent);
      txt(Array.from(hero.name||"★")[0],0,0,180,"white");c.restore();
    }
  }
  function material(j,col){
    const mat=materials[j];
    rect(-82,-118,164,236,"#061425");
    stroke("M-82 -118H82V118H-82Z",col,4);
    if(!picture(matImages[j],-77,-109,154,158)){
      save(0,-20,0,.19);ring(.3,320,.4);c.restore();flare(0,-16,.58,col);
    }
    txt(mat.name||"素材",0,82,24,col,"Zen",146);
  }
function artBox(x,y,s,t){save(x,y,0,s/720);c.beginPath();c.rect(0,0,720,720);c.clip();drawArt(t);c.restore()}
function drawFace(t){let a=accent;shape('M-199 -303H180L214 -269V281L193 303H-193L-214 281V-283Z','#071120',a,5);stroke('M-204 -248V-278L-192 -292H171M204 176V271L186 292H-130', '#fff',3);
rect(-198,-217,396,396,'#091322');artBox(-198,-217,396,t);stroke('M-198 -217H198V180H-198Z',a,2);
shape('M-192 -256L-175 -283H-142L-126 -256 -142 -229H-175Z',a);txt(level||'★',-159,-255,37,'#041324','CP');txt(hero.name||'切り札',20,-255,32,'#fff','Zen',267);
txt(summonEN[mode],-178,209,16,a,'CP',210,'left');line(-181,232,174,232,'#507184');txt(cardType(hero)==='monster'?'ATK':'',48,262,21,'#b3cada','CP');txt(cardType(hero)==='monster'?fmtN(baseAtk(hero)):TYPE_LABEL[cardType(hero)],132,260,42,'white','CP',106);for(let j=0;j<22;j++)rect(-176+j*6,252,random(j)*4+1,20,'#a1cde0');
}
function ring(t,radius,dir){save(0,0,t*dir);for(let i=0;i<96;i++){c.rotate(tau/96);line(radius,0,radius-(i%8?7:25),0,accent,i%8?1:5)}for(let i=0;i<6;i++){c.rotate(tau/6);c.beginPath();c.arc(0,0,radius+6,0,.9);c.strokeStyle=accent;c.lineWidth=5;c.stroke();line(radius,0,-radius/2,radius*.866,accent+'87',2)}c.restore()}
function caption(t,hit){
 const v=out(r(t,hit,hit+.27)), name=hero.name||'切り札',quote=mode>=2?(aceOn(hero,'use') && settings?.t || summonNames[mode]+'！'):settings?.t||(draw?'切り札を引いた！':'切り札、登場！');
 save(360+640*(1-v),mode?969:897,-.065);
 shape('M-435 -64H442L389 64H-444Z','#020710f5');rect(-415,-65,830,4,accent);rect(-420,62,800,4,secondary);
 shape('M-300 -110H-59L-90 -64H-332Z',accent);txt(mode>=2?summonEN[mode]:draw?'ACE   DRAW':enemy?'ENEMY ACE':'ACE   CARD',-199,-87,26,'#020715','CP');
 txt(name,3,5,66,secondary,'Zen',626);txt(name,0,0,66,'white','Zen',626);
 flare(278-510*(1-v),-64,.8,accent);
 c.restore();
 let h=out(r(t,hit+.12,hit+.41));
 save(360-480*(1-h),mode?1104:1040,-.065);
 let ls=Array.from(quote),n=Math.ceil(ls.length/14),per=Math.ceil(ls.length/n);
 for(let i=0;i<n;i++){let l=ls.slice(i*per,i*per+per).join('');c.shadowColor='#000';c.shadowBlur=8;txt(l,0,i*44,n>1?37:48,'white','Zen',643)}
 c.restore()
}
function exStage(t,end){
 const p=r(t,0,1.28),a=accent,b=secondary,z=out(r(t,1.27,1.72)),st=1-smooth(r(t,.86,1.3));
 save(360,531);
 if(mode===2){
   for(let j=0;j<2;j++){
     const col=j?b:a;
     save(0,0,j*Math.PI+t*2.2+5*p*p);
     for(let k=0;k<15;k++){
       c.rotate(.043);let R=405-14*k+40*Math.sin(4*t);
       c.beginPath();c.arc(0,0,R*(.37+.63*st),0,2.05);
       c.strokeStyle=col+(k%4?'55':'dd');c.lineWidth=k%4?4:10;c.stroke()
     }
     c.restore()
   }
 }else if(mode===3){
   light(0,0,470,a+'cc');c.beginPath();c.arc(0,0,244,0,tau);c.fillStyle='#010410';c.fill();
   for(let k=0;k<3;k++){
     save(0,0,-.55+k*.42);c.scale(1,.36);ring(t,332+k*36,k===1?-1:1);
     let x=Math.cos(t*5+k*2.1)*355,y=Math.sin(t*5+k*2.1)*355;
     c.scale(1,1/.36);flare(x,y*.36,.8,b);c.restore();
   }
 }else{
   const n=Math.max(2,Math.min(12,level||6));
   for(let j=0;j<n;j++){
     let y=(j-(n-1)/2)*580/n*st;
     save(0,y,j*.04*st);c.scale(1,.23+.68*z);
     const rad=228+47*Math.sin(t*6-j*.7);
     c.beginPath();c.arc(0,0,rad,0,tau);c.lineWidth=5;c.strokeStyle=j%2?a:'#ecffff';c.stroke();c.restore();
     flare(Math.cos(j*2.4+t*3)*195,y,.5,a)
   }
   rect(-6,-720,12,1500,a);rect(-2,-720,4,1500,'#fff');
 }
 if(t<1.3){
   const count=materials.length;
   for(let j=0;j<count;j++){
     const angle=j*tau/count+Math.PI+(mode===2?5.3*p*p:0);
     let x=214*Math.cos(angle)*st,y=190*Math.sin(angle)*st;
     if(mode===3){const u=1-out(r(t,.03+j*.6/Math.max(1,count-1),.29+j*.6/Math.max(1,count-1)));x=(j%2?1:-1)*420*u+13*j*st;y=280*u-21*j*st}
     if(mode===4){x*=.78;y+=Math.cos(angle)*147*st}
     save(x,y,mode===2?2.8*p*p:mode===3?-.2+j*.1:0,(.4+.6*st)*(.97-.06*Math.max(0,count-3))*out(r(t,0,.21)));
     material(j,j%2?b:a);c.restore()
   }
   light(0,0,30+305*(1-st),'#ffffff');
 }
 if(z>0){
   save(0,0,0,1.3-z*.3);ring(t,333,.44);c.restore();
   save(0,0,0,(.38+z*.61+.09*Math.sin(z*Math.PI))*(1-.3*end));drawFace(t);c.restore();
   flare(176,-259,1.1,a)
 }
 c.restore();
 if(t<1.29){
  txt(summonNames[mode],360,979,58,'#ffffff','Zen',635);
  txt(summonEN[mode]+'   /   '+String(materials.length).padStart(2,'0'),360,1042,26,a,'CP');
 }
}

function frame(t){
 const a=accent,p=secondary,D=dur(),hit=mode>=2?1.28:mode ? .84 : .45, end=r(t,D-.35,D),power=r(t,0,.17)*(1-end);
 c.save();c.resetTransform();c.clearRect(0,0,W,H);c.globalAlpha=power;
 if(!power){c.restore();return}
 rect(0,0,W,H,'#020711');light(320,530,545,a+'55');
 const pulse=Math.exp(-Math.abs(t-hit)*14),impact=t<hit?0:pulse*18;
 c.translate(impact*Math.sin(t*114),impact*Math.cos(t*127));
 for(let j=0;j<90;j++){
 const angle=random(j)*tau,rad=(random(3*j)*740+Math.max(0,t-hit)*210+out(r(t,hit,hit+.5))*260)%770;
 save(360,550,angle);line(rad,0,rad+random(j*11)*(8+110*pulse),0,(j%4?a:p)+'98',1+random(j*9)*3);c.restore()}
 if(mode>=2)exStage(t,end);else if(!mode){
 const k=out(r(t,.12,.54))*(1-end),s=1.44-.26*out(r(t,.34,1.9));
 save(360,514,-.23);
 for(let j=0;j<38;j++){let y=random(42+j)*1080-540,x=((t*1800+j*597)%1500)-950;rect(x,y,340,random(j)*5,j%2?p+'9a':a+'8a')}
 rect(-650,-320*k,1300,640*k,'#071424');
 c.save();c.beginPath();c.rect(-650,-320*k,1300,640*k);c.clip();
 light(-140,0,564,a+'66');light(230,105,360,p+'77');
 save(-72+(1-k)*730,26,.23,s);c.translate(-360,-360);drawArt(t);c.restore();
 c.restore();
 for(let z of [-1,1]){rect(-600,z*320*k,1200,6,a);rect(-620,z*(320*k+12),1240,2,'#fff');for(let j=0;j<14;j++)rect(-465+j*62,z*(320*k+26),34,6,j%3?p:a)}
 flare(-630+1250*r(t,.05,.48),0,2*(1-r(t,.4,.6)),a);c.restore();
 if(t>.4){bolt(0,765,230,605,t,1,3);bolt(587,240,725,481,t,2,2)}
 if(t<.42){save(360,548,-.23);rect(-550,-2,1100,4,'#fff');c.restore()}
 }else{
 let k=out(r(t,0,.83));save(360,563,0,k||.001);ring(t,339,.45);ring(t,298,-.64);c.restore();
 save(360,840,0,k||.001);c.scale(1,.24);light(0,0,460,a);ring(t,400,-.8);ring(t,366,.8);c.restore();
 for(let j=0;j<22;j++){let x=random(j)*720;rect(x,880-((random(j)*620+t*500)%720),1+j%3,74,a+'73')}
 const h=out(r(t,.23,.94));
 save(360,835-h*298-10*Math.sin(4*t),(-.48*(1-h)+.04*Math.sin(t*3)),(.12+.89*h+.09*pulse)*(1-.8*end));
 c.scale(.05+.95*Math.abs(Math.cos((1-h)*Math.PI*1.5)),1);drawFace(t);c.restore();
 if(t>.67){bolt(-10,815,148,460,t,2,2);bolt(578,507,730,170,t,3,2);flare(553,257,1+.25*Math.cos(10*t),a)}
 }
 for(let j=0;j<50;j++){let x=random(j+5)*720,y=(1780+random(j*4)*1150-t*(64+40*random(j)))%1200;save(x,y,j+t);rect(-3,-5,3+random(j)*5,9,j%3?a:p);c.restore()}
 if(t>=hit)caption(t,hit);
 save(360,105);txt(mode>=2?summonEN[mode]+'    /    EX':draw?'D R A W':enemy?'ENEMY ACE':summonEN[mode],0,0,22,a,'CP');line(-320,0,-175,0,a,2);line(175,0,320,0,a,2);c.restore();
 if(mode<2&&t<hit){txt(draw?'DRAW':mode?'SUMMON':'LOCK ON',360,550,62,'white','CP')}
 if(pulse>.01){c.globalAlpha=power*pulse*.63;rect(0,0,W,H,'#e6ffff')}
 c.restore()
}

  const start = performance.now(), game = G;
  function render(now){
    if(!cv.isConnected) return;
    const t=Math.max(0,(now-start)/1000);
    if(t>=dur() || (!preview && game!==G)){cv.remove();return}
    cv.style.backgroundColor="rgba(1,5,14,"+(.92*r(t,0,.17)*(1-r(t,dur()-.35,dur())))+")";
    frame(t);requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
  setTimeout(()=>cv.remove(),dur()*1000+160);
}

function turnCut(e){
  document.querySelectorAll(".fxcut").forEach(x => x.remove());
  const me = !G.spectate && sideOf(e.s) === "me", nm = G.st && G.st.players[e.s] ? G.st.players[e.s].name : "";
  const t = e.xt ? (me ? "あなたの追加ターン！" : `${nm}の追加ターン！`) : me ? "あなたのターン" : G.spectate ? `${nm}のターン` : G.mode === "cpu" ? `${nm || "CPU"}のターン` : "相手のターン";
  const en = e.xt ? "EXTRA TURN" : me ? "YOUR TURN" : "ENEMY TURN", sub = e.first ? (me ? "あなたの先攻" : "相手の先攻") : `ターン ${e.no || ""}`;
  const d = document.createElement("div"); d.className = "fxcut " + (me ? "mine" : "theirs"); d.setAttribute("aria-hidden", "true");
  d.innerHTML = `<div class="cut-band"><div class="cut-lines"></div><div class="cut-in"><span class="cut-en">${esc(en)}</span><b class="cut-t">${esc(t)}</b><span class="cut-no">${esc(sub)}</span></div></div>`;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1500);
}
function animateEvent(e){
  if (!G) return;
  if (e.type === "turn"){ turnCut(e); return; }
  if (e.type === "ace"){ aceFx(e); return; }
  // シールドブレイク: 割られたシールドを見せる（中身が見えるのは持ち主だけ。相手・観戦は裏向き）
  if (e.type === "shieldBreak"){
    const own = sideOf(e.s) === "me" && !G.spectate, ids = (e.c || []).slice(0, 12), n = ids.length || e.n || 1, small = innerWidth < 640;
    const cards = (own && ids.length ? ids.map(id => `<div class="shd-c">${cardHTML(card(id), small ? "sm" : "", "", mOpt(e.s))}${card(id) && card(id).strig ? `<span class="shd-trig">S・トリガー</span>` : ""}</div>`) : Array.from({ length: n }, () => `<div class="shd-c">${backHTML(small ? "sm" : "", "", P(G.st, e.s).sleeve)}</div>`)).join("");
    fxEl("fxspell fxshd " + (own ? "mine" : "theirs"), `<div class="lbl">${own ? "シールドがブレイクされた！" : "シールドブレイク！"}${n > 1 ? ` ×${n}` : ""}</div><div class="shd-row">${cards}</div>`);
    return;
  }
  if (e.type === "summon" && e.c){
    fxEl("fxspell " + (sideOf(e.s) === "me" ? "mine" : "theirs"), `<div class="lbl">モンスター登場！</div>${cardHTML(card(e.c), "lg", "", mOpt(e.s))}`);
  }
  if (e.type === "summon" || e.type === "equip"){
    const el = zoneEl(e.s, "mz", e.z); if (!el) return;
    if (e.type === "summon") el.animate([{ transform: "translateY(-46px) scale(1.3) rotate(-4deg)", opacity: 0 }, { transform: "translateY(4px) scale(.96)", opacity: 1, offset: .65 }, { transform: "none", opacity: 1 }], { duration: 480, easing: "ease-out" });
    else el.animate([{ filter: "brightness(1)" }, { filter: "brightness(1.6) drop-shadow(0 0 10px #57d1b6)" }, { filter: "brightness(1)" }], { duration: 600 });
    const c = center(el); fxEl(e.type === "summon" ? "fxring" : "fxring eq", "", c.x, c.y);
  }
  if (e.type === "attack"){
    const a = zoneEl(e.s, "mz", e.from);
    const t = e.to === "direct" ? (sideOf(e.s) === "me" ? visEl(["#board .mbar", "#board .table>.mstat.op", "#lp-op", "#board .ohand"]) : visEl(["#board .table>.mstat:not(.op)", "#lp-me", "#board .hand"])) : zoneEl(e.s === "a" ? "b" : "a", "mz", e.to);
    if (!a || !t) return;
    arrowFlash(a, t, sideOf(e.s) !== "me");
    const ca = center(a), ct = center(t), dx = (ct.x - ca.x) * .78, dy = (ct.y - ca.y) * .78;
    // a ghost copy flies, so the lunge still shows even if the attacker is already destroyed
    const g = fxEl("fxghost", cardHTML(card(e.c), "", "", mOpt(e.s)), ca.r.left, ca.r.top);
    g.firstChild.style.setProperty("--w", ca.r.width + "px");
    g.animate([{ transform: "none" }, { transform: `translate(${dx * .15}px,${dy * .15 - 14}px) scale(1.12) rotate(-6deg)`, offset: .25 }, { transform: `translate(${dx}px,${dy}px) scale(1.08)`, offset: .55 }, { transform: "none" }], { duration: 640, easing: "cubic-bezier(.3,.7,.4,1)" }).onfinish = () => g.remove();
    setTimeout(() => { spark(ct.x, ct.y); t.animate([{ transform: "none" }, { transform: "translateX(-6px) rotate(-2deg)" }, { transform: "translateX(6px) rotate(2deg)" }, { transform: "none" }], { duration: 260 }); }, 340);
  }
  if (e.type === "destroy") burst(zoneEl(e.s, e.k || "mz", e.z), e.k === "sz" ? "破壊！" : "撃破！");
  if (e.type === "hit"){
    const el = e.z != null ? zoneEl(e.s, "mz", e.z) : document.querySelector(sideOf(e.s) === "me" ? "#board .hand" : "#board .ohand");
    if (!el) return;
    const c = center(el), y = e.z != null ? c.y : c.y - 10;
    if (e.d > 0){ spark(c.x + (Math.random() * 30 - 15), y); el.animate([{ transform: "none" }, { transform: "translateX(-7px) rotate(-1.5deg)" }, { transform: "translateX(7px) rotate(1.5deg)" }, { transform: "none" }], { duration: 240 }); }
    fxEl("fxhit" + (e.d > 0 ? "" : " blk"), `${e.d > 0 ? "−" + e.d : "0"}${e.blk ? `<small>ブロック −${e.blk}</small>` : ""}`, c.x, y - 20);
  }
  if (e.type === "spell"){
    const c = card(e.c), t = cardType(c);
    const label = t === "trap" ? "罠発動！" : isQuick(c) ? "速攻魔法！" : t === "equip" ? "装備！" : "魔法発動！";
    fxEl("fxspell " + (sideOf(e.s) === "me" ? "mine" : "theirs"), `<div class="lbl">${label}</div>${cardHTML(c, "lg", "", mOpt(e.s))}`);
  }
  if (e.type === "fusion") fusionFx(e);
  if (e.type === "counter") fxEl("fxstamp", "打ち消し！");
  if (e.type === "gj"){ const mine = sideOf(e.s) === "me", one = (id, v) => `<div class="gj-side">${id != null ? cardHTML(card(id), "", "", mOpt(e.s)) : `<div class="gj-none">山札なし</div>`}<b>${e.power ? "ATK" : "コスト"} ${id != null ? esc(fmtN(v)) : "−"}</b></div>`;
    fxEl("fxspell fxgj " + (mine ? "mine" : "theirs"), `<div class="lbl">${e.power ? "パワーガチンコ・ジャッジ" : "ガチンコ・ジャッジ"}</div><div class="gj-row">${one(e.a, e.va)}<span class="gj-vs">VS</span>${one(e.b, e.vb)}</div><div class="gj-res ${e.win ? "win" : "lose"}">${(mine ? e.win : !e.win) ? "あなたの勝ち！" : "あなたの負け…"}</div>`); return; }
  if (e.type === "roll") fxEl("fxstamp roll", e.kind === "die" ? `<span class="die-face">${e.v}</span><small>サイコロ${e.faces && e.faces !== 6 ? `（${e.faces}面）` : ""}</small>` : e.cn > 1 && Array.isArray(e.fl) ? `<span class="coin-row">${e.fl.map(x => `<span class="coin-face ${x ? "h" : "t"}">${x ? "表" : "裏"}</span>`).join("")}</span><small>表${e.v}枚・裏${e.cn - e.v}枚</small>` : `<span class="coin-face ${e.v ? "h" : "t"}">${e.v ? "表" : "裏"}</span><small>コイントス</small>`);
  if (e.type === "gain"){
    const mine = sideOf(e.s) === "me", who = mine ? "" : "相手が";
    if (e.what === "card"){ const c = card(e.c); fxEl("fxspell " + (mine ? "mine" : "theirs"), `<div class="lbl">${who}カード獲得！</div>${cardHTML(c, "", "", mOpt(e.s))}`); return; }
    const d = e.what === "potion" ? potionDef(e.k) : relicDef(e.k); if (!d) return;
    fxEl("fxgain " + (mine ? "mine" : "theirs"), `<div class="lbl">${who}${e.what === "potion" ? "ポーション" : "レリック"}獲得！</div>${d.img ? `<img alt="" src="${d.img}">` : `<span class="gi">${e.what === "potion" ? "🧪" : "🏺"}</span>`}<b>${esc(d.name)}</b>`);
  }
  if (e.type === "blast") fxEl("fxstamp blast", `自爆！<small>ATK${fmtN(e.x)}以下を破壊</small>`);
}

/* ================= card detail panel ================= */
function detailInfo(z, s, i){
  if (!G || !G.st || !G.st.started) return null;
  const owner = s === "me" ? G.slot : O(G.slot), X = P(G.st, owner);
  if (z === "hand" && G.spectate) return null;
  if (z === "hand") return X.hand[i] ? { id: X.hand[i], where: "手札", mana: !!X.mana, hfN: (X.hf || {})[X.hand[i]] || 0 } : null;
  const slot = X[z] && X[z][i]; if (!slot) return null;
  if (z === "sz" && (s === "op" || G.spectate) && !slot.face) return { hidden: true, sleeve: X.sleeve };
  const info = { mana: !!X.mana, id: slot.c, mod: z === "mz" ? modOf(slot) : 0, attacked: slot.attacked, where: z === "mz" ? (s === "me" ? "自分の場" : "相手の場") : (slot.face ? "魔法・罠ゾーン" : "セット中"), setTurn: z === "sz" ? slot.turn : null };
  if (z === "mz"){
    const es = eqsOf(slot);
    info.equips = es.map((e, k) => `「${card(e.c).name}」${eqMult(es, k) > 1 ? "（×2）" : ""}${e.o !== owner ? "（相手の）" : ""}${e.used ? "（使用ずみ）" : ""}`);
    info.cap = `${eqUsed(slot)} / ${eqCapOf(card(slot.c))}`;
    info.mats = (slot.mats || []).map(id => card(id).name); info.xyz = isXyz(card(slot.c)); { const A = monAttrs(slot); if (A.join() !== attrsOf(card(slot.c)).join()) info.attrs = A; } info.evoU = (slot.evoU || []).map(x => card(x.c).name); info.xbFx = (slot.xb || []).filter(b => b.xfr); info.xbNo = (slot.xb || []).filter(b => !b.xfr);
    info.gab = monAbs(G.st, owner, i).filter(a => a.gab).map(a => { const x = { ...a, n: a.n0 != null ? a.n0 : a.n }; return (ABS[a.k].kw ? kwStr(x) : abPhrase(x)) + (a.stat ? `（「${a.from}」が場にいる間）` : a.until ? `（${a.until >= G.st.turnNo + 1 ? "次の自分のターンの終わりまで" : "このターンだけ"}）` : ""); });
    info.abs = [...new Set(monAbs(G.st, owner, i).filter(a => a.eqU).map(a => ABS[a.k].text && ABS[a.k].n ? ABS[a.k].text((a.n || 0) * a.mult, a.name || "") : ABS[a.k].label))];
    info.eqList = es.map((e, k) => ({ c: e.c, mult: eqMult(es, k), used: !!e.used, opp: e.o !== owner, mana: !!P(G.st, e.o).mana }));
    if (slot.hfN) info.hfN = slot.hfN;
    { const L = glGroup(G.st, owner, i); if (L.length > 1) info.glIds = L.map(j => { const m = P(G.st, owner).mz[j]; return { id: m.c, mod: modOf(m), me: j === i }; }); }
    { const L = glGroup(G.st, owner, i); if (L.length > 1) info.gl = `${L.map(j => `「${card(P(G.st, owner).mz[j].c).name}」`).join("と")}がリンクして1体のモンスター（ATKは合計、能力は全員ぶん、攻撃は合わせて1回）`; }
    if ((slot.seals || []).length) info.seal = `封印 ${slot.seals.length}（ないものとして扱う。同じタグのモンスターを出すと1つはがれる）`;
    if (charmActive(G.st, slot)) info.charm = `魅了されている（「${card(slot.charm.c).name}」）`;
  }
  return info;
}
function currentDetail(){
  if (!G || !G.lastDetail) return null;
  if (G.lastDetail[0] === "id") return { id: G.lastDetail[1], where: G.lastDetail[2] || "墓地" };
  return detailInfo(...G.lastDetail);
}
const CLOSE = `<button class="x ghost" data-popclose aria-label="とじる">×</button>`;
function openDetail(key, keepBack){ if (!G) return; const was = G.detailOpen; if (!keepBack) G.detailBack = null; G.lastDetail = key; G.detailOpen = true; renderDetail(currentDetail(), !was); }
{
  const host = t => t && t.closest && t.closest(".detailcard, .cv-card");
  const tilt = (el, x, y) => { const card = el.querySelector(".card"); if (!card) return; const r = el.getBoundingClientRect(), px = Math.max(0, Math.min(1, (x - r.left) / r.width)), py = Math.max(0, Math.min(1, (y - r.top) / r.height));
    card.style.transform = `perspective(700px) rotateY(${(px - .5) * 22}deg) rotateX(${(.5 - py) * 22}deg) scale(1.03)`; card.style.setProperty("--hx", (px * 100).toFixed(1) + "%"); card.style.setProperty("--hy", (py * 100).toFixed(1) + "%"); card.style.setProperty("--ha", (.35 + Math.hypot(px - .5, py - .5)).toFixed(2)); card.classList.add("tilting"); };
  const reset = el => { const card = el && el.querySelector(".card"); if (!card) return; card.style.transform = ""; card.classList.remove("tilting"); ["--hx", "--hy", "--ha"].forEach(k => card.style.removeProperty(k)); };
  let cur = null;
  const reduce = (() => { try{ return matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){ return false; } })();
  document.addEventListener("pointermove", e => { if (reduce) return; const h = host(e.target); if (cur && cur !== h) reset(cur); cur = h; if (h) tilt(h, e.clientX, e.clientY); }, { passive: true });
  document.addEventListener("pointerleave", () => { reset(cur); cur = null; });
  document.addEventListener("pointerup", e => { if (e.pointerType !== "mouse"){ reset(cur); cur = null; } });
}
function renderDetail(info, anim){
  const box = $("#detailPop"); if (!box) return;
  if (!G || !G.detailOpen || !info){ box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false; box.classList.toggle("anim", !!anim); box.classList.toggle("at-bottom", !!G.detailBottom);
  if (info.hidden){ box.innerHTML = `${CLOSE}<h3>カード詳細</h3><div class="detailcard">${backHTML("detail", "", info.sleeve)}</div><p class="note" style="margin:0">相手がセットしたカード。中身はひみつ。</p>`; return; }
  const c = info.attrs ? { ...card(info.id), attrs: info.attrs } : card(info.id), t = cardType(c), ft = fxText(c, true), lim = cardLimit(c);
  const rows = [["種類", isQuick(c) ? "速攻魔法（相手のターンにも使える）" : typeLabel(c)]];
  if (hasCost(c) && info.mana !== false) rows.push(["コスト", String(costLabel(c))]);
  if (!c.starter) rows.push(["使えるデッキ", DECK_LABEL[deckModeOf(c)]]);
  if (t === "monster"){
    const base = baseAtk(c), now = Math.max(0, base + (info.mod || 0));
    rows.push(["ATK", info.mod ? `${fmtN(now)}（もとは ${fmtN(base)}、${info.mod > 0 ? "+" : ""}${info.mod}）` : fmtN(base)]);
  }
  if (t === "equip"){ const et = eqText(c); if (et) rows.push(["装備の効果", et]); rows.push(["装備コスト", String(eqCostOf(c))]); }
  if (info.eqTo) rows.push(["装備先", info.eqTo]);
  if (info.cap) rows.push(["装備キャパ", info.cap]);

  if (info.seal) rows.push(["封印", info.seal]);
  if (info.gl) rows.push(["ゴッドリンク", info.gl]);
  if (info.hfN) rows.push(["フュージョン", `${info.hfN}枚フュージョンしている`]);
  if (info.charm) rows.push(["状態", info.charm]);
  if (info.evoU && info.evoU.length) rows.push(["下のカード", `${info.evoU.length}枚：${info.evoU.map(n => `「${n}」`).join("")}`]);
  if (info.mats && info.mats.length) rows.push([info.xyz ? "エクシーズ素材" : "質量", `${info.mats.length}枚：${info.mats.map(n => `「${n}」`).join("")}`]);
  if (info.abs && info.abs.length) rows.push(["装備でついた能力", info.abs.join("／")]);
  if (info.gab && info.gab.length) rows.push(["効果でついた能力", info.gab.join("／")]);
  if (ft) rows.push([freeText(c) ? "本来の効果" : "自動の効果", ft]);
  if (c.effect) rows.push([ft || monAbsText(c) || (t === "equip" && eqText(c)) ? "カードの文" : "効果", plainRuby(c.effect), rubyHTML(c.effect)]);
  if (c.flavor) rows.push(["フレーバー", plainRuby(c.flavor), rubyHTML(c.flavor)]);
  if (t === "monster" && monAbsText(c)) rows.push(["能力（もとから）", monAbsText(c)]);
  if (!ft && !c.effect && t !== "equip" && !absOf(c).length) rows.push(["効果", "なし"]);
  if (c.modded && c.modOf) rows.push(["書きかえ", `もとのカードは「${card(c.modOf).name}」`]);
  rows.push(["場所", info.where || "—"]);
  if (info.attacked) rows.push(["状態", "このターンは攻撃ずみ"]);
  if (t === "trap" && info.setTurn != null) rows.push(["発動", info.setTurn < G.st.turnNo ? "いま発動できる" : "次のターンから発動できる"]);
  rows.push(["デッキ上限", lim ? `${lim}枚まで` : "制限なし"]);
  if (tagsOf(c).length) rows.push(["タグ", tagsOf(c).map(t => "#" + t).join(" ")]);
  rows.push(["作った人", c.author || "？"]);
  // 合成でついた効果: カードの効果の下に、同じ枠の行で（アイコンがないカードからついた効果はアイコンなしの行）
  const xbIn = (info.xbFx && info.xbFx.length ? fxRowsHTML({ ...c, blocks: info.xbFx }, true) : "") + (info.xbNo && info.xbNo.length ? fxRowsHTML({ ...c, blocks: info.xbNo }, true, true) : "");
  const xbFx = xbIn ? `<div class="fxr-big fxr-xb"><div class="fxr-ttl">合成でついた効果</div>${xbIn}</div>` : "";
  const ownFx = c.fxRows && !freeText(c) ? `<div class="fxr-big">${fxRowsHTML(c)}</div>` : "";
  // equips stuck on this monster, shown as cards from left to right (tap one to read it)
  const eqRow = info.eqList && info.eqList.length ? `<div class="eqrow"><div class="eqlbl">装備（左から順）　${esc(info.cap || "")}</div><div class="eqlist">${info.eqList.map((e, k) => `${k ? `<span class="eqarr">→</span>` : ""}<button class="eqi" data-eqcid="${esc(e.c)}" aria-label="「${esc(card(e.c).name)}」の詳細">${cardHTML(card(e.c), "xs", "", { mana: e.mana })}${e.mult > 1 || e.used || e.opp ? `<span class="eqtag">${[e.mult > 1 ? "×2" : "", e.used ? "使用ずみ" : "", e.opp ? "相手の" : ""].filter(Boolean).join("・")}</span>` : ""}</button>`).join("")}</div></div>` : "";
  const back = G.detailBack ? `<button class="small ghost eqback" data-detailback>← もどる</button>` : "";
  box.innerHTML = `${CLOSE}<h3>カード詳細</h3>${back}${info.glIds && info.glIds.length > 1 ? `<div class="detailcard gl-join" style="--gln:${info.glIds.length}">${info.glIds.map(x => cardHTML(card(x.id), "detail" + (x.me ? " gl-me" : ""), "", { mod: x.mod, mana: info.mana })).join("")}</div><p class="note gl-cap" style="margin:4px 0 0;text-align:center">${info.glIds.map(x => `「${esc(card(x.id).name)}」`).join("＋")}がGリンク中</p>` : `<div class="detailcard">${cardHTML(c, "detail", "", { mod: info.mod, mana: info.mana })}</div>`}${eqRow}${ownFx}${xbFx}<dl class="dl">${lvAttrRowsIn(rows, c).map(([k, v, h]) => `<dt>${k}</dt><dd>${h || tkLink(esc(v))}</dd>`).join("")}</dl>${actDetail(c)}`;
  upgradeArt(box);
}
// 詳細: 起動効果を持つ自分の場のモンスターなら「発動する」
function actDetail(c){
  const k = G.lastDetail, fm = k && k[0] === "mz" ? P(G.st, k[1] === "me" ? G.slot : O(G.slot)).mz[+k[2]] : null; if (fm) c = monCard(fm); if (!hasTrig(c, "act")) return "";
  const tx = blocksOf(c).filter(b => b.trig === "act").map(b => blockText(c, b)).join("。");
  const mineF = k && k[0] === "mz" && k[1] === "me" && !G.spectate, why = mineF ? actWhy(G.st, G.slot, +k[2]) : "", mm = mineF ? P(G.st, G.slot).mz[+k[2]] : null;
  return `<div class="act-detail"><div class="act-h">${ACT_ICON}<b>起動効果</b></div><p>${tkLink(esc(tx))}</p>${mineF ? `${mm ? `<p class="muted">${esc(actLeftText(G.st, G.slot, mm))}</p>` : ""}<button class="primary" data-actmon="${+k[2]}" ${why ? "disabled" : ""}>発動する${why ? `（${esc(why)}）` : ""}</button>` : `<p class="muted">場に出ているとき、自分のターンに使える</p>`}</div>`;
}
$("#overlay").addEventListener("click", e => {
  if (!G || G.actAsk == null) return;
  if (e.target.closest("[data-actno]")){ G.actAsk = null; renderAll(); return; }
  const go = e.target.closest("[data-actgo]"); if (go && !go.disabled){ const i = G.actAsk, bi = go.dataset.actgo; G.actAsk = null; act(st => activateMon(st, G.slot, i, bi === "" ? null : +bi)); }
});
$("#detailPop").addEventListener("click", e => {
  if (!G) return;
  { const am = e.target.closest("[data-actmon]"); if (am){ e.stopPropagation(); G.actAsk = +am.dataset.actmon; G.detailOpen = false; renderDetail(null); renderAll(); return; } }
  if (e.target.closest("[data-popclose]")){ G.detailOpen = false; G.detailBack = null; renderDetail(null); return; }
  const q = e.target.closest("[data-eqcid]");
  if (q){ e.stopPropagation(); const prev = G.lastDetail; G.detailBack = prev; openDetail(["id", q.dataset.eqcid, "装備中（" + card(prev && prev[0] !== "id" ? (detailInfo(...prev) || {}).id : "").name + "に付いている）"], true); return; }
  if (e.target.closest("[data-detailback]") && G.detailBack){ e.stopPropagation(); const b = G.detailBack; G.detailBack = null; openDetail(b, true); }
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && G && G.detailOpen){ G.detailOpen = false; renderDetail(null); } });
// close the popup when clicking anywhere except the popup itself or another card
document.addEventListener("click", e => {
  if (!G || !G.detailOpen) return;
  const t = e.target;
  if (t.closest && (t.closest("#detailPop") || t.closest("[data-act=mdetail]") || t.closest(".card[data-z]") || t.closest("[data-cid]") || t.closest("[data-cname]"))) return;
  G.detailOpen = false; renderDetail(null);
});

// floating buttons for the battle screen: 「選択にもどる」 (after 盤面を見る) and the menu toggle on phones
function battleChrome(peekOn){
  let pb = $("#ovBack"); if (!pb){ pb = document.createElement("button"); pb.id = "ovBack"; pb.className = "primary"; pb.textContent = "◀ 選択にもどる"; pb.hidden = true; pb.addEventListener("click", () => { if (G) G.ovHide = false; renderAll(); }); document.body.appendChild(pb); }
  pb.hidden = !peekOn;
  const inB = !!(G && G.st && G.st.started && S.tab === "play");
  document.body.classList.toggle("in-battle", inB);
  // スマホ: 対戦がはじまったら、盤面が見えるように一番上へ
  if (inB && !document.body.dataset.mtop && mobUI()){ document.body.dataset.mtop = "1"; scrollTo(0, 0); } if (!inB) delete document.body.dataset.mtop;
  let nb = $("#navTog"); if (!nb){ nb = document.createElement("button"); nb.id = "navTog"; nb.className = "ghost"; nb.textContent = "≡ メニュー"; nb.addEventListener("click", () => document.body.classList.toggle("navopen")); document.body.appendChild(nb); }
  nb.hidden = !inB; if (!inB) document.body.classList.remove("navopen");
  if (!inB){ const ar = document.getElementById("atkArrow"); if (ar) ar.remove(); }
}
function renderOverlay(){
  const ov = $("#overlay");
  if (!G || !G.st || !G.st.started || S.tab !== "play"){ ov.hidden = true; ov.innerHTML = ""; battleChrome(false); return; }
  const st = G.st, me = G.slot;
  let html = "", peek = false, dock = false;
  const myP = !G.spectate && st.players && st.players[me], rp = myP && !st.winner ? myP.relicPick : null;
  if (G.actAsk != null && (st.winner || G.spectate || actWhy(st, me, G.actAsk))) G.actAsk = null;
  if (G.actAsk != null){
    const m = P(st, me).mz[G.actAsk], c = card(m.c), L = actBlocks(st, me, m);
    const rowsH = L.map(([b, bi]) => { const ok = actFree(st, me, m, c, bi, b); return `<div class="act-opt"><p>${tkLink(esc(blockText(c, b)))}</p><button class="primary" data-actgo="${bi}" ${ok ? "" : "disabled"}>${ok ? "発動する" : "もう使えない"}</button></div>`; }).join("");
    html = `<div class="box act-ask"><h2 style="margin:0">「${esc(c.name)}」の能力を発動しますか？</h2><div class="act-prev">${cardHTML(c, "sm", "", { mod: modOf(m), ...mOpt(me) })}<div class="act-opts">${rowsH}</div></div><p class="muted" style="margin:0">${esc(actLeftText(st, me, m))}</p><div class="row"><button class="ghost" data-actno>やめる</button></div></div>`;
  } else if (rp === "sprout"){
    const L = [...myP.deck.map((id, i) => ["deck:" + i, id]), ...myP.hand.map((id, i) => ["hand:" + i, id])].sort((a, b) => card(a[1]).name.localeCompare(card(b[1]).name, "ja"));
    const list = L.map(([k, id]) => cardHTML(card(id), "sm pick", `data-sprout="${k}" tabindex="0" role="button"`, mOpt(me))).join("");
    html = `<div class="box"><h2 style="margin:0">若葉：変えるカードをえらぶ</h2><p class="muted" style="margin:0">デッキの${L.length}枚からえらんだ1枚が、ランダムなスパイア風カードに変わります（手札はこのあと引きます）</p><div class="gallery">${list || '<p class="muted">カードがありません</p>'}</div></div>`;
  } else if (Array.isArray(rp)){
    html = `<div class="box"><h2 style="margin:0">ネオーの祝福：レリックを1つえらぶ</h2><p class="muted" style="margin:0">スパイアデッキのはじまりに、どれか1つだけ手に入る</p><div class="relic-pick">${rp.map(k => [k, relicDef(k)]).filter(x => x[1]).map(([k, d]) => `<button data-relic="${esc(k)}">${d.img ? `<img class="rl-img" alt="" src="${d.img}">` : ""}<b>${esc(d.name)}</b>${esc(d.text)}</button>`).join("")}</div></div>`;
  } else if (myP && myP.mullPick && !st.winner){
    html = `<div class="box"><h2 style="margin:0">マリガンする？</h2><p class="muted" style="margin:0">手札を全部山札にもどして混ぜ、同じ枚数を引き直せます（1回だけ）</p><div class="gallery">${myP.hand.map(id => cardHTML(card(id), "sm", "", mOpt(me))).join("")}</div><div class="row"><button class="primary" data-mull="no">このままでOK</button><button data-mull="yes">マリガンする</button><button class="ghost" data-peek>盤面を見る</button></div></div>`; peek = true;
  } else if (st.askQ && st.askQ.ans == null && st.askQ.to === me && !G.spectate && !st.winner){
    const aq = st.askQ;
    html = aq.opts ? `<div class="box"><h2 style="margin:0">${esc(P(st, aq.by).name)} の「${esc(aq.name)}」</h2><p style="margin:0;font-size:18px;font-weight:700">${esc(aq.text)}</p><div class="p1list">${aq.opts.map((o, k) => `<button type="button" class="p1" data-askpick="${k}"><b>【${esc(o.name)}】</b><span>${esc(o.text)}</span></button>`).join("")}</div><div class="row"><button class="ghost" data-peek>盤面を見る</button></div></div>`
      : `<div class="box"><h2 style="margin:0">${esc(P(st, aq.by).name)} の「${esc(aq.name)}」からの質問</h2><p style="margin:0;font-size:18px;font-weight:700">${esc(aq.text)}</p><p class="muted" style="margin:0">あなたの答えで相手のカードの効果が変わります</p><div class="row"><button class="primary" data-askq="yes">はい</button><button data-askq="no">いいえ</button><button class="ghost" data-peek>盤面を見る</button></div></div>`; peek = true;
  } else if (G.fusPick && !st.winner){
    const f = G.fusPick, fc = card(f.target), X = P(st, f.q.s);
    const cand = [...X.hand.map((id, i) => ({ k: "hand:" + i, id, where: "手札" })), ...X.mz.map((m, i) => m ? { k: "mz:" + i, id: m.c, where: "場", m } : null).filter(Boolean)].filter(x => fc.fusion.some(y => fusionMatOk(x.id, y)));
    const picks = f.picked.map(k => { const [from, i] = k.split(":"); return { from, i: +i }; }), ok = picks.length === f.need && !!fusionPlanFrom(st, f.q.s, fc, picks);
    const item = x => `<div class="g-item">${cardHTML(card(x.id), "sm pick" + (f.picked.includes(x.k) ? " sel" : ""), `data-fpick="${x.k}" tabindex="0" role="button" aria-pressed="${f.picked.includes(x.k)}"`, x.m ? { mod: modOf(x.m), ...mOpt(f.q.s) } : mOpt(f.q.s))}<div class="meta">${x.where}</div></div>`;
    const hd = cand.filter(x => x.where === "手札"), fd = cand.filter(x => x.where === "場");
    html = `<div class="box"><h2 style="margin:0">「${esc(fc.name)}」の素材をえらぶ</h2><div class="fus-need"><span class="note">必要な素材：</span>${fc.fusion.map(x => `<span class="chip">${esc(fusionMatText(x))}</span>`).join("<span>＋</span>")}</div>${hd.length ? `<h3 style="margin:0">手札</h3><div class="gallery">${hd.map(item).join("")}</div>` : ""}${fd.length ? `<h3 style="margin:0">自分の場</h3><div class="gallery">${fd.map(item).join("")}</div>` : ""}<p class="${ok || f.picked.length < f.need ? "muted" : "warn"}" style="margin:0">${f.picked.length} / ${f.need} 枚えらんだ${f.picked.length === f.need && !ok ? "（この組み合わせでは素材がそろわない）" : ""}</p><div class="row acts-sticky"><button class="primary" data-fgo ${ok ? "" : "disabled"}>融合する！</button><button class="ghost" data-fback>融合モンスターをえらびなおす</button><button class="ghost" data-peek>盤面を見る</button></div></div>`;
    peek = true;
  } else if (G.chooseQ.length && G.chooseQ[0].ask){
    const q = G.chooseQ[0];
    const yesTxt = q.yesTxt || (q.pick1 ? "" : q.block ? effsText(q.c, q.block.b.then) + (q.block.b.else.length ? `／「いいえ」なら：${effsText(q.c, q.block.b.else)}` : "") : fxKindText(q.fx));
    html = `<div class="box"><h2 style="margin:0">${q.to ? `${esc(P(st, q.s).name)} の「${esc(q.c.name)}」からの質問` : `「${esc(q.c.name)}」`}</h2><p style="margin:0;font-size:18px;font-weight:700">${esc(q.fx.ask)}</p>${q.pick1 ? `<div class="p1list">${q.pick1.map((o, k) => `<button type="button" class="p1" data-p1="${k}"><b>【${esc(o.name)}】</b><span>${esc(o.text)}</span></button>`).join("")}</div><div class="row">` : `<p class="muted" style="margin:0">${q.to ? "相手のカードの効果" : ""}「はい」なら：${esc(yesTxt)}</p><div class="row"><button class="primary" data-ask="yes">はい</button><button data-ask="no">いいえ</button>`}<button class="ghost" data-peek>盤面を見る</button></div></div>`; peek = true;
  } else if (G.chooseQ.length){
    const q = G.chooseQ[0], TS = q.ctx && q.ctx.side === "me" ? q.s : O(q.s), opts = (fxTargets(st, q.s, q.fx, q.ctx) || []).filter(o => !(q.fx.distinct && q.ctx.hit && (q.ctx.hit.picked || []).includes(String(o))));
    const t = fxTgt(q.fx);
    const list = opts.map(o => {
      if (t === "deckTop") return cardHTML(card(P(st, q.s).deck[o]), "sm pick", `data-opt="${o}" tabindex="0" role="button"`, mOpt(q.s));
      if (t === "grave" || t === "draft" || t === "graveAny" || t === "tagPick" || t === "deckType" || t === "oppGrave") return cardHTML(card(o), "sm pick", `data-opt="${esc(o)}" tabindex="0" role="button"`, mOpt(q.s));
      if (t === "hand") return cardHTML(card(P(st, q.s).hand[o]), "sm pick", `data-opt="${o}" tabindex="0" role="button"`, mOpt(q.s));
      if (t === "oppHand") return cardHTML(card(P(st, O(q.s)).hand[o]), "sm pick", `data-opt="${o}" tabindex="0" role="button"`, mOpt(O(q.s)));
      if (t === "board"){
        if (o === "field"){ const f = st.field; return `<div class="g-item">${cardHTML(card(f.c), "sm pick", `data-opt="field" tabindex="0" role="button"`, mOpt(f.o))}<div class="meta">フィールド</div></div>`; }
        const [os, zk, oi] = String(o).split(":"), X = P(st, os), who = os === me ? "自分" : "相手";
        if (zk === "mz"){ const m = X.mz[+oi]; return `<div class="g-item">${cardHTML(card(m.c), "sm pick", `data-opt="${o}" tabindex="0" role="button"`, { mod: modOf(m), ...mOpt(os) })}<div class="meta">${who}のモンスター</div></div>`; }
        if (zk === "mana"){ const x = (X.manaZ || [])[+oi]; return `<div class="g-item">${cardHTML(card(x.c), "sm pick", `data-opt="${o}" tabindex="0" role="button"`, mOpt(os))}<div class="meta">${who}のマナゾーン</div></div>`; }
        if (zk === "eq"){ const e = X.standingEq[+oi]; return `<div class="g-item">${cardHTML(card(e.c), "sm pick", `data-opt="${o}" tabindex="0" role="button"`, mOpt(os))}<div class="meta">${who}の待機中の装備</div></div>`; }
        const z = X.sz[+oi], vis = z.face || os === me;
        return `<div class="g-item">${vis ? cardHTML(card(z.c), "sm pick", `data-opt="${o}" tabindex="0" role="button"`, mOpt(os)) : backHTML("sm pick", `data-opt="${o}" tabindex="0" role="button"`, X.sleeve)}<div class="meta">${who}の${z.face ? "魔法・罠" : "セット中"}</div></div>`;
      }
      if (t === "szOpp"){ const X = P(st, O(q.s)), z = X.sz[o]; return `<div class="g-item">${z.face ? cardHTML(card(z.c), "sm pick", `data-opt="${o}" tabindex="0" role="button"`, mOpt(O(q.s))) : backHTML("sm pick", `data-opt="${o}" tabindex="0" role="button"`, X.sleeve)}<div class="meta">${z.face ? "表向き" : "セット中"}</div></div>`; }
      if (t === "any"){ const [os, oi] = o.split(":"), m = P(st, os).mz[+oi]; return `<div class="g-item">${cardHTML(card(m.c), "sm pick", `data-opt="${o}" tabindex="0" role="button"`, { mod: modOf(m), ...mOpt(os) })}<div class="meta">${os === me ? "自分" : "相手"}</div></div>`; }
      if (o === "p"){ const X = P(st, TS); return `<button class="pick-player" data-opt="p">${esc(X.name)}<br><small>LP ${X.lp}${X.block ? `・ブロック ${X.block}` : ""}</small></button>`; }
      if (typeof o === "string" && o.startsWith("m:")){ const i = +o.slice(2), m = P(st, TS).mz[i]; return cardHTML(card(m.c), "sm pick", `data-opt="${o}" tabindex="0" role="button"`, { mod: modOf(m), ...mOpt(TS) }); }
      const X = t === "opp" ? P(st, TS) : P(st, q.s);
      return cardHTML(card(X.mz[o].c), "sm pick", `data-opt="${o}" tabindex="0" role="button"`, { mod: modOf(X.mz[o]), ...mOpt(t === "opp" ? TS : q.s) });
    }).join("");
    html = `<div class="box"><h2 style="margin:0">「${esc(q.c.name)}」${q.fx.kind === "discardPeek" || fxTgt(q.fx) === "oppHand" ? `：相手の手札から${q.fx.how === "exhaust" ? "廃棄する" : q.fx.how === "deck" ? "山札に戻す" : "捨てさせる"}カードをえらぶ` : q.fx.kind === "scry" ? "：山札の一番上に置くカードをえらぶ（のこりは一番下へ）" : q.fx.kind === "look" ? `：${q.fx.keep === "hand" ? "手札に加える" : "山札の一番上に置く"}カードをえらぶ（のこりは${q.fx.rest === "grave" ? "墓地へ" : "一番下へ"}）` : /^search/.test(q.fx.kind) ? "：山札から手札に加えるカードをえらぶ" : q.fx.kind === "fetch" ? `：${FE_FROM[q.fx.from] || ""}から${q.fx.dest === "field" ? "場に出す" : "手札に加える"}カードをえらぶ` : q.fx.kind === "gen" ? "：コピーする手札をえらぶ" : "の対象をえらぶ"}</h2><p class="muted" style="margin:0">${esc(q.ctx.spireAtk ? fxText0(q.c) : fxKindText(q.fx))}</p><div class="gallery">${list || '<p class="muted">対象がいません</p>'}</div><div class="row"><button class="ghost" data-close="choose">使わない</button><button class="ghost" data-peek>盤面を見る</button></div></div>`; peek = true;
  } else if (G.costPick && !st.winner){
    const cp = G.costPick, pm = P(st, me), L = pm.hand.map((id, j) => j).filter(j => j !== cp.hi && (!cp.tag || hasTag(pm.hand[j], cp.tag)));
    const list = L.map(j => { const on = cp.picked.includes(j); return cardHTML(card(pm.hand[j]), `sm pick ${on ? "sel" : ""}`, `data-cpick="${j}" tabindex="0" role="button" aria-pressed="${on}"`, mOpt(me)); }).join("");
    html = `<div class="box"><h2 style="margin:0">「${esc(cp.name)}」のコスト</h2><p class="muted" style="margin:0">捨てる手札を${cp.need}枚えらんでね（${cp.picked.length} / ${cp.need}）</p><div class="gallery">${list}</div><div class="row"><button class="primary" data-cpgo ${cp.picked.length === cp.need ? "" : "disabled"}>捨てて使う</button><button class="ghost" data-close="costpick">やめる</button></div></div>`;
  } else if (st.pending && st.pending.wait && st.pending.by !== me && !st.winner && !G.spectate && !respAuto(st)){
    const pd = st.pending, A = P(st, pd.by);
    const win = chainWindow(st);
    const opts = responseOptions(st, me, win);
    const rs = G.respSel ? opts.find(o => `${o.from}:${o.i}` === G.respSel) : null; if (G.respSel && !rs) G.respSel = null;
    const list = opts.map(o => { const k = `${o.from}:${o.i}`; return `<div class="g-item">${cardHTML(o.c, "sm pick" + (G.respSel === k ? " sel" : ""), `data-resp="${k}" tabindex="0" role="button"`, mOpt(me))}<div class="meta">${o.from === "hand" ? "手札から" : o.from === "eq" ? "装備の力" : o.from === "blk" ? "ブロッカー" : o.from === "act" ? "起動効果" : "セット中"}</div></div>`; }).join("");
    let head, msg, focus = null;
    if (win === "attack"){
      const am = A.mz[pd.from];
      const tgt = pd.to === "direct" ? "あなたに直接攻撃" : `「${card(P(st, me).mz[pd.to]?.c).name}」に攻撃`;
      head = "攻撃されています！"; msg = `${A.name} の「${am ? card(am.c).name : "？"}」（ATK ${am ? fmtN(atkOf(am)) : 0}）が${tgt}してきた。罠か速攻魔法を使う？`;
      if (am) focus = { id: am.c, mod: modOf(am), s: pd.by, lbl: `攻撃してきたモンスター（ATK ${fmtN(atkOf(am))}）` };
    } else if (win === "end"){ head = `${A.name} がターンを終えようとしています`; msg = "ターンが変わる前に、速攻魔法か罠を使う？"; }
    else if (win === "summoned"){ const sm = A.mz[pd.z]; head = `「${sm ? card(sm.c).name : "？"}」が${pd.special ? "特殊召喚" : "召喚"}された！`; msg = "「相手がモンスターを召喚・特殊召喚したとき」のカードを使う？"; if (sm) focus = { id: sm.c, mod: modOf(sm), s: pd.by, lbl: "出てきたモンスター" }; }
    else {
      const top = st.chain[st.chain.length - 1];
      head = top.summon ? `「${card(top.c).name}」が${top.special ? "特殊召喚" : "召喚"}されようとしている！` : `「${card(top.c).name}」が発動された！`;
      msg = "罠か速攻魔法でチェーンする？（あとから発動したものから順に処理されます）";
      focus = { id: top.c, s: top.s, lbl: top.summon ? "召喚しようとしているモンスター" : `${top.s === me ? "あなた" : esc(P(st, top.s).name)} が発動したカード` };
    }
    const fHTML = focus ? `<div class="resp-focus">${cardHTML(card(focus.id), "sm pick", `data-cid="${esc(focus.id)}" tabindex="0" role="button"`, { mod: focus.mod || 0, ...mOpt(focus.s) })}<div class="rf-txt"><span class="rf-lbl">${focus.lbl}</span><b>「${esc(card(focus.id).name)}」</b><p>${tkLink(esc(fxText(card(focus.id)) || plainRuby(card(focus.id).effect || "") || "効果なし"))}</p><span class="note">カードを押すとくわしく見られます</span></div></div>` : "";
    const chainHTML = st.chain && st.chain.length ? `<div class="chainrow">${st.chain.map((l, k) => `<button type="button" class="link ${l.s === me ? "mine" : ""}" data-cid="${esc(l.c)}" data-where="チェーン${k + 1}">${k + 1}. ${l.summon ? (l.special ? "特殊召喚：" : "召喚：") : ""}${esc(card(l.c).name)}<small>${l.s === me ? "あなた" : esc(P(st, l.s).name)}</small></button>`).join('<span class="arr">→</span>')}</div>` : "";
    const prevHTML = rs ? `<div class="resp-prev">${cardHTML(rs.c, "sm", "", mOpt(me))}<div class="rf-txt"><b>「${esc(rs.c.name)}」${rs.from === "blk" ? "でブロックする？" : "を使う？"}</b><p>${rs.from === "blk" ? "このモンスターが代わりに攻撃を受けて、バトルする" : tkLink(esc(fxText(rs.c) || plainRuby(rs.c.effect || "") || "効果なし"))}</p><div class="row"><button class="primary" data-respgo>${rs.from === "blk" ? "ブロックする" : "発動する"}</button><button class="ghost" data-respcancel>やめる</button></div></div></div>` : opts.length ? `<p class="note" style="margin:0">使うカードを押すと効果が出ます（押しただけでは発動しません）</p>` : "";
    html = `<div class="box"><h2 style="margin:0">${esc(head)}</h2>${chainHTML}${fHTML}<p style="margin:0">${esc(msg)}</p><div class="gallery">${list}</div>${prevHTML}<div class="row"><button data-close="notrap">${win === "chain" || win === "chainAttack" ? "チェーンしない" : "使わない"}</button></div>${respModeHTML(win)}</div>`;
    dock = true;
  } else if (G.potPick != null && myP && potionDef((myP.potions || [])[G.potPick]) && canAct(st, me)){
    const k = myP.potions[G.potPick], d = potionDef(k);
    html = `<div class="box"><h2 style="margin:0">${esc(d.name)}</h2><div class="pi-big">${d.img ? `<img alt="" src="${d.img}">` : "🧪"}</div><p style="margin:0;font-size:17px">${esc(d.text)}</p><p class="muted" style="margin:0">マナはいらない。使うとなくなる</p><div class="row"><button class="primary" data-potuse="${G.potPick}">使う</button><button class="ghost" data-close="potion">やめる</button></div></div>`;
  } else if (myP && !st.winner && (myP.rewards || []).length){
    const r = myP.rewards[0], pd = r.pot && potionDef(r.pot), rd = r.rel && relicDef(r.rel), full = (myP.potions || []).length >= POTION_MAX;
    const icon = (d, e) => d && d.img ? `<img class="rw-ic" alt="" src="${d.img}">` : `<span class="rw-ic">${e}</span>`;
    html = `<div class="box"><h2 style="margin:0">報酬${myP.rewards.length > 1 ? `（のこり${myP.rewards.length}回）` : ""}</h2>`
      + (pd && !r.pd ? `<div class="rw-item">${icon(pd, "🧪")}<div class="rw-txt"><b>ポーション「${esc(pd.name)}」</b><span>${esc(pd.text)}</span></div><button class="primary" data-rw="pot:1" ${full ? "disabled" : ""}>${full ? "いっぱい（3つまで）" : "受け取る"}</button><button class="ghost" data-rw="pot:0">いらない</button></div>` : "")
      + (rd && !r.rd ? `<div class="rw-item">${icon(rd, "🏺")}<div class="rw-txt"><b>レリック「${esc(rd.name)}」</b><span>${esc(rd.text)}</span></div><button class="primary" data-rw="rel:1">受け取る</button><button class="ghost" data-rw="rel:0">いらない</button></div>` : "")
      + (r.cd ? "" : `<h3 style="margin:6px 0 0">カードを1枚えらぶ</h3><p class="muted" style="margin:0">えらんだカードは墓地に入り、山札がなくなったときデッキにまざります</p><div class="gallery reward-pick">${r.ids.filter(id => S.cards.has(id)).map(id => cardHTML(card(id), "sm pick", `data-rw="card:${esc(id)}" tabindex="0" role="button"`, mOpt(me))).join("")}</div>`)
      + `<div class="row">${r.cd ? "" : `<button class="ghost" data-rw="card:">カードはいらない</button>`}<button class="ghost" data-rw="done">報酬をおわる${r.cd && r.pd && r.rd ? "" : "（のこりはスキップ）"}</button></div></div>`;
  } else if (G.mugPick && !st.winner){
    const mp = G.mugPick, pm = P(st, mp.s), x = mugCands(st, mp.s).find(d => d.id === mp.id);
    if (!x){ G.mugPick = null; }
    else {
      const one = (cc, on, attr, o) => cardHTML(cc, `sm pick ${on ? "sel" : ""}`, `${attr} tabindex="0" role="button" aria-pressed="${on}"`, o);
      const fl = x.fAll.map(i => one(card(pm.mz[i].c), mp.pf.includes(i), `data-mugf="${i}"`, { mod: modOf(pm.mz[i]), ...mOpt(mp.s) })).join("");
      const gl = x.gAll.map(k => one(card(pm.grave[k]), mp.pg.includes(k), `data-mugg="${k}"`, mOpt(mp.s))).join("");
      const ok = mp.pf.length === x.nf && mp.pg.length === x.ng;
      html = `<div class="box"><h2 style="margin:0">「${esc(card(mp.id).name)}」の無月の門</h2><p class="muted" style="margin:0">下に重ねるカードをえらんでね</p>${x.nf ? `<h3 style="margin:6px 0 0">場のモンスター（${mp.pf.length} / ${x.nf}）</h3><div class="gallery">${fl}</div>` : ""}${x.ng ? `<h3 style="margin:6px 0 0">墓地のカード（${mp.pg.length} / ${x.ng}）</h3><div class="gallery">${gl}</div>` : ""}<div class="row"><button class="primary" data-muggo ${ok ? "" : "disabled"}>重ねて召喚する</button><button class="ghost" data-close="mugpick">やめる</button></div></div>`;
    }
  } else if (G.hfPick && canAct(st, me) && hfOf(card(P(st, me).hand[G.hfPick.hi]))){
    const hp = G.hfPick, pm = P(st, me), c = card(pm.hand[hp.hi]), opts = hfOpts(st, me, hp.hi);
    const list = opts.map(i => { const on = hp.picked.includes(i); return cardHTML(card(pm.hand[i]), `sm pick ${on ? "sel" : ""}`, `data-hfpick="${i}" tabindex="0" role="button" aria-pressed="${on}"`, mOpt(me)); }).join("");
    html = `<div class="box"><h2 style="margin:0">「${esc(c.name)}」にフュージョンする</h2><p class="muted" style="margin:0">フュージョンする${esc(hfDesc(hfOf(c)))}を好きなだけえらんでね（${hp.picked.length}枚）。フュージョンしたカードは廃棄札になります</p><div class="gallery">${list}</div><div class="row"><button class="primary" data-hfgo ${hp.picked.length ? "" : "disabled"}>フュージョンする</button><button class="ghost" data-close="hfpick">やめる</button></div></div>`;
  } else if (G.sxPick && canAct(st, me)){
    // シンクロ・エクシーズ召喚: 素材をえらぶ
    const sp = G.sxPick, pm = P(st, me), c = card(sp.id), x = sxK(c), C = sxUsable(st, me, c);
    sp.picked = sp.picked.filter(i => C.includes(i));
    const sum = sp.picked.reduce((a, i) => a + matLv(card(pm.mz[i].c)), 0), ok = sxPicksOk(st, me, c, sp.picked), how = x.k === "cf" ? "融合召喚" : x.k === "xyz" ? "エクシーズ召喚" : "シンクロ召喚";
    const list = C.map(i => { const on = sp.picked.includes(i), mc = card(pm.mz[i].c); return `<div class="sx-pk">${cardHTML(mc, `sm pick ${on ? "sel" : ""}`, `data-sxpick="${i}" tabindex="0" role="button" aria-pressed="${on}"`, { mod: modOf(pm.mz[i]), ...mOpt(me) })}<span class="sx-lv">Lv${matLv(mc)}${x.k === "syn" && sxHit(mc.id, x.t) ? "・チューナー役" : ""}</span></div>`; }).join("");
    const need = x.k === "cf" ? `${c.fusion.map(fusionMatText).join("＋")}（えらんだ ${sp.picked.length}/${c.fusion.length}）` : x.k === "xyz" ? `レベル${lvOf(c)}のモンスター${x.n}体${x.ov ? `、または${ovText(x.ov)}1体` : ""}（えらんだ ${sp.picked.length}体）` : `${sxMatText(x.t)}1体＋${sxMatText(x.o, x.t)}1体以上で、レベルの合計${lvOf(c)}（いま ${sum}）`;
    html = `<div class="box"><h2 style="margin:0">「${esc(c.name)}」を${how}</h2><p class="muted" style="margin:0">${x.k === "xyz" ? "重ねて素材にする" : "墓地へ送る"}自分のモンスターをえらんでね：${esc(need.replace(/[《》]/g, ""))}</p><div class="gallery">${list}</div><div class="row"><button class="primary" data-sxgo ${ok ? "" : "disabled"}>${how}する</button><button class="ghost" data-close="sxpick">やめる</button></div></div>`;
  } else if (G.ssPick && canAct(st, me)){
    const sp = G.ssPick, pm = P(st, me), c = card(pm.hand[sp.hi]);
    const opts = sp.kind === "evo" ? evoBases(st, me, c) : sp.kind === "tribute" ? pm.mz.map((m, i) => m && !monCannotLeave(m) && (!sp.tag || hasTag(m.c, sp.tag)) ? i : -1).filter(i => i >= 0) : sp.kind === "mass" ? pm.grave.map((id, i) => i) : pm.hand.map((id, i) => i).filter(i => i !== sp.hi);
    const list = opts.map(i => { const on = sp.picked.includes(i), cc = sp.kind === "tribute" || sp.kind === "evo" ? card(pm.mz[i].c) : sp.kind === "mass" ? card(pm.grave[i]) : card(pm.hand[i]); return cardHTML(cc, `sm pick ${on ? "sel" : ""}`, `data-sspick="${i}" tabindex="0" role="button" aria-pressed="${on}"`, sp.kind === "tribute" || sp.kind === "evo" ? { mod: modOf(pm.mz[i]), ...mOpt(me) } : mOpt(me)); }).join("");
    html = `<div class="box"><h2 style="margin:0">「${esc(c.name)}」を${sp.kind === "evo" ? "進化" : sp.kind === "mass" ? "召喚（質量）" : sp.normal ? "生贄召喚" : "特殊召喚"}</h2><p class="muted" style="margin:0">${sp.kind === "evo" ? "上に重ねる進化元のモンスターを1体えらんでね" : sp.kind === "mass" ? `質量としてモンスターの下に重ねる墓地のカードを${sp.need}枚えらんでね` : sp.kind === "tribute" ? `墓地へ送るモンスターを${sp.need}体えらんでね` : `捨てる手札を${sp.need}枚えらんでね`}（${sp.picked.length} / ${sp.need}）</p><div class="gallery">${list}</div><div class="row"><button class="primary" data-ssgo ${sp.picked.length === sp.need ? "" : "disabled"}>${sp.kind === "evo" ? "進化する" : sp.kind === "mass" ? "質量にして召喚する" : sp.normal ? "生贄召喚する" : "特殊召喚する"}</button><button class="ghost" data-close="sspick">やめる</button></div></div>`;
  } else if (G.eqPlace){
    const ep = G.eqPlace, m = P(st, ep.s).mz[ep.i], id = P(st, me).hand[ep.hi];
    if (m && id){
      const es = eqsOf(m), ins = k => `<button class="ins" data-eqpos="${k}">ここ</button>`;
      html = `<div class="box"><h2 style="margin:0">「${esc(card(id).name)}」をどこに付ける？</h2><p class="muted" style="margin:0">「${esc(card(m.c).name)}」の装備の並び（左から）。「化身」のように左どなりに効く装備があるときは、並びが大事です</p><div class="eqplace">${ins(0)}${es.map((e, k) => cardHTML(card(e.c), "xs", "", mOpt(e.o)) + ins(k + 1)).join("")}</div><div class="row"><button class="ghost" data-close="eqplace">やめる</button></div></div>`;
    } else G.eqPlace = null;
  } else if (G.exView && myP){
    const L = myP.ex || [], can = canAct(st, me) && !st.winner;
    html = `<div class="box"><div class="row" style="justify-content:space-between"><h2 style="margin:0">EXデッキ（${L.length}枚）</h2></div><p class="note" style="margin:0">${can ? "使うカードを押すと手札に来て、いつもの「召喚・発動・セット・装備」ができます（使わなかったらEXデッキに戻ります）" : "自分のターンに使えます"}</p><div class="gallery">${L.map((id, k) => cardHTML(card(id), "sm pick" + (can ? "" : " dim"), `${can ? `data-exuse="${k}"` : `data-cid="${esc(id)}"`} tabindex="0" role="button"`, { mana: !!myP.mana })).join("") || '<p class="muted">EXデッキは空っぽ</p>'}</div><div class="row"><button data-close="exview">とじる</button></div></div>`;
  } else if (G.view){
    // 山札・墓地・廃棄札を見る（相手は墓地と廃棄札だけ。山札は並び順がわからないようにコスト順に並べ替える）
    const [who, pile0] = String(G.view).split(":"), mine = who === "me", X = mine ? P(st, me) : P(st, O(me));
    const piles = mine ? ["deck", "grave", "exile"] : ["grave", "exile"], pile = piles.includes(pile0) ? pile0 : "grave";
    const LBL = { deck: "山札", grave: "墓地", exile: "廃棄札" }, list = pile === "deck" ? deckSortIds(X.deck.slice(), !!X.mana) : pile === "exile" ? (X.exile || []).slice() : X.grave.slice();
    const tabs = `<div class="seg pile-tabs">${piles.map(k => `<button type="button" data-grave="${who}:${k}" aria-pressed="${k === pile}">${LBL[k]} ${k === "deck" ? X.deck.length : k === "exile" ? (X.exile || []).length : X.grave.length}</button>`).join("")}</div>`;
    const note = pile === "deck" ? "並び順はひみつ（コスト順に並べ替えて表示）" : pile === "exile" ? "廃棄されたカード（このゲームではもう使えない）" : "上から古い順";
    html = `<div class="box"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${esc(X.name)} の${LBL[pile]}（${list.length}枚）</h2>${tabs}</div><p class="note" style="margin:0">${note}</p><div class="gallery">${list.map(id => cardHTML(card(id), "sm pick", `data-cid="${esc(id)}" tabindex="0" role="button"`, { mana: !!X.mana })).join("") || '<p class="muted">まだ空っぽ</p>'}</div><div class="row"><button data-close="view">とじる</button></div></div>`;
  } else if (G.lpView){
    // LPの増減の履歴（自分・相手）
    const who = G.lpView === "op" ? "op" : "me", X = who === "me" ? P(st, me) : P(st, O(me)), L = (X.lpLog || []).slice().reverse();
    const tabs = `<div class="seg pile-tabs">${["me", "op"].map(k => `<button type="button" data-lpv="${k}" aria-pressed="${k === who}">${esc((k === "me" ? P(st, me) : P(st, O(me))).name)}</button>`).join("")}</div>`;
    const sum = (X.lpLog || []).reduce((a, e) => { const d = +e.d; if (isFinite(d)){ if (d < 0) a.dn += -d; else a.up += d; } return a; }, { up: 0, dn: 0 });
    const rows = L.map(e => { const d = typeof e.d === "number" ? e.d : String(e.d), neg = typeof d === "number" ? d < 0 : d.startsWith("-"); return `<li class="lph-row"><span class="lph-t">${e.n}T</span><b class="lph-d ${neg ? "neg" : "pos"}">${neg ? "−" : "+"}${esc(typeof d === "number" ? fmtN(Math.abs(d)) : d.replace("-", ""))}</b><span class="lph-lp">→ ${esc(typeof e.lp === "number" ? fmtN(e.lp) : String(e.lp))}</span><span class="lph-w">${e.w ? esc(e.w) : "<span class='muted'>（理由不明）</span>"}</span></li>`; }).join("");
    html = `<div class="box"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${esc(X.name)} のLPの増減</h2>${tabs}</div><p class="note" style="margin:0">いまのLP ${esc(fmtN(X.lp))}・合計 −${fmtN(sum.dn)} / +${fmtN(sum.up)}（新しい順、最大40件）</p><ul class="lph">${rows || '<li class="muted">まだLPは変わっていない</li>'}</ul><div class="row"><button class="ghost" data-close="lpv">とじる</button></div></div>`;
  } else if (G.graveHand){
    const ids = [...new Set(P(st, me).grave)];
    html = `<div class="box"><h2 style="margin:0">墓地から手札に戻すカードをえらぶ（手動）</h2><div class="gallery">${ids.map(id => cardHTML(card(id), "sm pick", `data-gh="${esc(id)}" tabindex="0" role="button"`, mOpt(me))).join("") || '<p class="muted">墓地は空っぽ</p>'}</div><div class="row"><button class="ghost" data-close="gh">やめる</button></div></div>`;
  }
  const hideIt = !!(html && peek && G.ovHide);
  ov.hidden = !html || hideIt; ov.innerHTML = hideIt ? "" : html; ov.classList.toggle("resp-dock", !!(html && dock));
  battleChrome(hideIt);
  if (!hideIt && G.respSel) requestAnimationFrame(() => { const pv = ov.querySelector(".resp-prev"); if (pv) pv.scrollIntoView({ block: "nearest", behavior: "smooth" }); });
}
$("#overlay").addEventListener("click", e => {
  { const gv = e.target.closest("[data-grave]"); if (gv && G){ G.view = gv.dataset.grave; renderAll(); return; } }
  { const lv = e.target.closest("[data-lpv]"); if (lv && G){ G.lpView = lv.dataset.lpv; renderAll(); return; } }
  { const xu = e.target.closest("[data-exuse]"); if (xu && G && !G.spectate){ const k = +xu.dataset.exuse, me = G.slot; let hi = -1, id = null; { const xid = P(G.st, me).ex[k], xc = card(xid); if (sxK(xc)){ const why = sxWhy(G.st, me, xc); if (why){ toast(why); return; } G.exView = false; G.sxPick = { id: xid, picked: [] }; renderAll(); return; } } if (isFusion(card(P(G.st, me).ex[k]))){ toast("融合モンスターは「融合召喚」の効果でだけ出せます"); return; } G.exView = false; act(st => { const p = P(st, me); if (!canAct(st, me) || p.ex[k] == null) return false; exReturnP(st, me); id = p.ex.splice(k, 1)[0]; p.hand.push(id); hi = p.hand.length - 1; p.exTemp = { id, i: hi }; G.sel = { z: "hand", s: "me", i: hi }; G.atkFrom = null; }); if (hi < 0) renderAll(); return; } }
  if (!G) return;
  { const ap = e.target.closest("[data-askpick]"); if (ap){ const k = +ap.dataset.askpick; act(st => { if (!st.askQ || st.askQ.to !== G.slot || st.askQ.ans != null || !st.askQ.opts) return false; st.askQ.ans = k; log(st, G.slot, `「${st.askQ.name}」で「${(st.askQ.opts[k] || {}).name || "？"}」をえらんだ`); }); return; } }
  { const aq = e.target.closest("[data-askq]"); if (aq){ const yes = aq.dataset.askq === "yes"; act(st => { if (!st.askQ || st.askQ.to !== G.slot || st.askQ.ans != null) return false; st.askQ.ans = yes; log(st, G.slot, `「${st.askQ.name}」の質問「${st.askQ.text}」に「${yes ? "はい" : "いいえ"}」と答えた`); }); return; } }
  { const p1 = e.target.closest("[data-p1]"); if (p1 && G.chooseQ.length && G.chooseQ[0].pick1){ const q = G.chooseQ.shift(), k = +p1.dataset.p1; act(st => { q.p1go(st, k); }); return; } }
  const ak = e.target.closest("[data-ask]");
  if (ak && G.chooseQ.length && G.chooseQ[0].ask){
    const q = G.chooseQ.shift(), yes = ak.dataset.ask === "yes";
    if (q.block){ act(st => { log(st, q.s, `「${q.c.name}」：${q.to ? "相手に" : ""}「${q.fx.ask}」→ ${yes ? "はい" : "いいえ"}`); q.block.go(st, q.block.fin(yes)); }); return; }
    act(st => { log(st, q.s, `「${q.c.name}」：「${q.fx.ask}」→ ${yes ? "はい" : "いいえ"}`); if (yes) runEffect(st, q.s, q.c, q.ctx, q.then, { ...q.fx, ask: "" }); else q.then && q.then(st); });
    return;
  }
  const cpk = e.target.closest("[data-cpick]");
  if (cpk && G.costPick){ const j = +cpk.dataset.cpick, cp = G.costPick; if (cp.picked.includes(j)) cp.picked = cp.picked.filter(x => x !== j); else if (cp.picked.length < cp.need) cp.picked.push(j); renderAll(); return; }
  if (e.target.closest("[data-cpgo]") && G.costPick){ const cp = G.costPick; G.costPick = null; cp.go(cp.picked.slice()); return; }
  { const xp = e.target.closest("[data-sxpick]"); if (xp && G.sxPick){ const i = +xp.dataset.sxpick, sp = G.sxPick; sp.picked = sp.picked.includes(i) ? sp.picked.filter(v => v !== i) : [...sp.picked, i]; renderAll(); return; } }
  if (e.target.closest("[data-sxgo]") && G.sxPick){ const sp = G.sxPick; G.sxPick = null; act(st => sxSummon(st, G.slot, sp.id, sp.picked)); return; }
  const spk = e.target.closest("[data-sspick]");
  { const mf = e.target.closest("[data-mugf]"), mg = e.target.closest("[data-mugg]"), mp = G.mugPick;
    if (mp && (mf || mg)){ const x = mugCands(st0(), mp.s).find(d => d.id === mp.id); if (x){ const key = mf ? "pf" : "pg", need = mf ? x.nf : x.ng, i = +(mf || mg).dataset[mf ? "mugf" : "mugg"]; if (mp[key].includes(i)) mp[key] = mp[key].filter(v => v !== i); else if (need === 1) mp[key] = [i]; else if (mp[key].length < need) mp[key].push(i); } renderAll(); return; }
    if (mp && e.target.closest("[data-muggo]")){ G.mugPick = null; act(st => { const x = mugPicked(st, mp.s, mp.id, mp.pf, mp.pg); if (x) mugDo(st, mp.s, x); else log(st, mp.s, "無月の門：えらんだカードが使えなくなっていた"); }); return; } }
  { const hk = e.target.closest("[data-hfpick]"); if (hk && G.hfPick){ const i = +hk.dataset.hfpick, hp = G.hfPick; hp.picked = hp.picked.includes(i) ? hp.picked.filter(x => x !== i) : [...hp.picked, i]; renderAll(); return; } }
  if (e.target.closest("[data-hfgo]") && G.hfPick){ const hp = G.hfPick; G.hfPick = null; act(st => fuseHand(st, G.slot, hp.hi, hp.picked)); return; }
  if (spk && G.ssPick){ const i = +spk.dataset.sspick, sp = G.ssPick; if (sp.picked.includes(i)) sp.picked = sp.picked.filter(x => x !== i); else if (sp.picked.length < sp.need) sp.picked.push(i); renderAll(); return; }
  if (e.target.closest("[data-ssgo]") && G.ssPick){ const sp = G.ssPick; G.ssPick = null; if (sp.kind === "evo") withDiscard(card(P(st0(), G.slot).hand[sp.hi]), sp.hi, d => act(st => summon(st, G.slot, sp.hi, sp.picked[0], d))); else if (sp.kind === "mass") withDiscard(card(P(st0(), G.slot).hand[sp.hi]), sp.hi, d => act(st => summon(st, G.slot, sp.hi, sp.zi ?? null, d, null, sp.picked))); else if (sp.normal) withDiscard(card(P(st0(), G.slot).hand[sp.hi]), sp.hi, d => act(st => summon(st, G.slot, sp.hi, null, d, sp.picked))); else act(st => specialSummon(st, G.slot, sp.hi, sp.picked)); return; }
  const ep = e.target.closest("[data-eqpos]");
  if (ep && G.eqPlace){ const x = G.eqPlace; G.eqPlace = null; G.sel = null; const pos = +ep.dataset.eqpos; withDiscard(card(P(st0(), G.slot).hand[x.hi]), x.hi, d => act(st => equip(st, G.slot, x.hi, x.s, x.i, pos, d))); return; }
  const rw = e.target.closest("[data-rw]");
  if (rw && !rw.disabled){ const [w, ...v] = rw.dataset.rw.split(":"); act(st => rewardAct(st, G.slot, w, v.join(":"))); return; }
  const pu = e.target.closest("[data-potuse]");
  if (pu){ const i = +pu.dataset.potuse; G.potPick = null; act(st => usePotion(st, G.slot, i, () => {})); return; }
  const mu = e.target.closest("[data-mull]");
  if (mu){ const y = mu.dataset.mull === "yes"; act(st => mulligan(st, G.slot, y)); return; }
  const rl = e.target.closest("[data-relic]");
  if (rl){ const k = rl.dataset.relic; act(st => chooseRelic(st, G.slot, k)); return; }
  const sw = e.target.closest("[data-sprout]");
  if (sw){ const k = sw.dataset.sprout; act(st => chooseRelic(st, G.slot, "sprout", k)); return; }
  { const fp = e.target.closest("[data-fpick]"); if (fp && G.fusPick){ const k = fp.dataset.fpick, P0 = G.fusPick.picked, at = P0.indexOf(k); if (at >= 0) P0.splice(at, 1); else if (P0.length < G.fusPick.need) P0.push(k); renderAll(); return; } }
  if (e.target.closest("[data-fgo]") && G.fusPick){ const f = G.fusPick, picks = f.picked.map(k => { const [from, i] = k.split(":"); return { from, i: +i }; }); G.fusPick = null; act(st => { applyEffect(st, f.q.s, f.q.c, f.target, { ...f.q.ctx, fusMats: picks }, f.q.fx); f.q.then && f.q.then(st); }); return; }
  if (e.target.closest("[data-fback]") && G.fusPick){ G.chooseQ.unshift(G.fusPick.q); G.fusPick = null; renderAll(); return; }
  const opt = e.target.closest("[data-opt]");
  if (opt && G.chooseQ.length && G.chooseQ[0].fx.kind === "fusion"){
    const q = G.chooseQ[0], target = opt.dataset.opt, fc = card(target), X = P(st0(), q.s);
    const pool = [...X.hand.map((id, i) => ["hand:" + i, id]), ...X.mz.map((m, i) => m ? ["mz:" + i, m.c] : null).filter(Boolean)].filter(([, id]) => fc.fusion.some(x => fusionMatOk(id, x)));
    G.chooseQ.shift();
    // only one way to do it → no need to ask
    if (pool.length === fc.fusion.length){ act(st => { applyEffect(st, q.s, q.c, target, q.ctx, q.fx); q.then && q.then(st); }); return; }
    G.fusPick = { q, target, need: fc.fusion.length, picked: [] }; renderAll(); return;
  }
  if (opt && G.chooseQ.length){
    const q = G.chooseQ.shift(); const t = fxTgt(q.fx);
    const raw = opt.dataset.opt, target = t === "grave" || t === "any" || t === "draft" || t === "graveAny" || t === "tagPick" || q.ctx.spireAtk || !/^-?\d+$/.test(raw) ? raw : +raw;
    act(st => { applyEffect(st, q.s, q.c, target, q.ctx, q.fx); q.then && q.then(st); });
    return;
  }
  if (e.target.closest("[data-peek]")){ G.ovHide = true; renderAll(); return; }
  const tr = e.target.closest("[data-resp]");
  if (tr){ G.respSel = G.respSel === tr.dataset.resp ? null : tr.dataset.resp; renderAll(); return; }
  if (e.target.closest("[data-respcancel]")){ G.respSel = null; renderAll(); return; }
  if (e.target.closest("[data-respgo]") && G.respSel){ const [from, i] = G.respSel.split(":"), X = P(st0(), G.slot), rc = from === "act" ? null : card(from === "hand" ? X.hand[+i] : from === "sz" && X.sz[+i] ? X.sz[+i].c : null); G.respSel = null; withDiscard(rc, from === "hand" ? +i : -1, d => act(st => respond(st, G.slot, { from, i: +i, disc: d }))); return; }
  const gh = e.target.closest("[data-gh]");
  if (gh){ const id = gh.dataset.gh; G.graveHand = false; act(st => { const p = P(st, G.slot), k = p.grave.indexOf(id); if (k < 0) return false; p.grave.splice(k, 1); p.hand.push(id); log(st, G.slot, `（手動）墓地の「${card(id).name}」を手札に戻した`); }); return; }
  const ci = e.target.closest("[data-cid]");
  if (ci){ G.detailBottom = false; openDetail(["id", ci.dataset.cid, ci.dataset.where || undefined]); return; }
  const cl = e.target.closest("[data-close]"); if (!cl) return;
  const k = cl.dataset.close;
  if (k === "choose"){ const q = G.chooseQ.shift(); act(st => { if (q.ctx && q.ctx.potion && potionCard(q.ctx.potion)){ const p = P(st, q.s); (p.potions = p.potions || []).push(q.ctx.potion); log(st, q.s, `「${q.c.name}」を使うのをやめた`); } else log(st, q.s, `「${q.c.name}」：効果を使わなかった`); q.then && q.then(st); }); }
  if (k === "notrap") act(st => respond(st, G.slot, null));
  if (k === "view"){ G.view = null; renderAll(); }
  if (k === "lpv"){ G.lpView = null; renderAll(); }
  if (k === "exview"){ G.exView = false; renderAll(); }
  if (k === "gh"){ G.graveHand = false; renderAll(); }
  if (k === "eqplace"){ G.eqPlace = null; renderAll(); }
  if (k === "sspick"){ G.ssPick = null; renderAll(); }
  if (k === "sxpick"){ G.sxPick = null; renderAll(); }
  if (k === "hfpick"){ G.hfPick = null; renderAll(); }
  if (k === "mugpick"){ G.mugPick = null; renderAll(); if (G.mode === "cpu") scheduleCpu(); }
  if (k === "potion"){ G.potPick = null; renderAll(); }
  if (k === "costpick"){ G.costPick = null; renderAll(); }
});
$("#overlay").addEventListener("keydown", e => { const h = e.target.closest("[role=button]"); if (h && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); h.click(); } });

// スマホ（640px以下）の対戦画面: 手札を上にスワイプで使う（召喚・発動・セット）
const mobUI = () => { try{ return matchMedia("(max-width:640px)").matches; }catch(e){ return false; } };
let mSwipe = null, mSwipeAt = 0;
$("#board").addEventListener("pointerdown", e => { const h = e.target.closest(".mhand [data-z=hand]"); mSwipe = h && mobUI() ? { i: +h.dataset.i, x: e.clientX, y: e.clientY, el: h } : null; });
$("#board").addEventListener("pointermove", e => { if (!mSwipe) return; const dy = Math.min(0, e.clientY - mSwipe.y); mSwipe.el.style.transform = dy < -8 ? `translateY(${dy}px)` : ""; });
$("#board").addEventListener("pointercancel", () => { if (mSwipe) mSwipe.el.style.transform = ""; mSwipe = null; });
$("#board").addEventListener("pointerup", e => {
  const s = mSwipe; mSwipe = null; if (!s) return; s.el.style.transform = "";
  if (e.clientY - s.y > -60 || Math.abs(e.clientX - s.x) > 90) return;
  mSwipeAt = Date.now(); if (!G || !G.st || !canAct(G.st, G.slot)) return;
  G.sel = { z: "hand", s: "me", i: s.i }; G.atkFrom = null; G.atkTo = null; renderAll();
  const b = ["summon", "activateHand", "ssummon", "set"].map(k => document.querySelector(`#board .msheet [data-act="${k}"]:not([disabled])`)).find(Boolean);
  if (b) b.click(); else toast("このカードはいま使えない（タップするとくわしく見られる）");
});
$("#board").addEventListener("click", e => {
  if (Date.now() - mSwipeAt < 450 && e.target.closest(".mhand")) return;
  if (e.target.closest("[data-field]") && G && G.st && G.st.field){ openCardView("field", [G.st.field.c], 0); return; }
  if (!G) return;
  const st = G.st, me = G.slot;
  { const tb = e.target.closest("[data-test]"); if (tb){ if (G.test && !tb.disabled) testAct(tb.dataset.test); return; } }
  { const gs = e.target.closest("[data-gsum]"); if (gs){ if (canAct(st, me)){ const gi = +gs.dataset.gsum, id = P(st, me).grave[gi]; if (!id) return; G.sel = null; act(st2 => { if (P(st2, me).grave[gi] !== id) return false; return graveSummon(st2, me, gi); }); } return; } }
  { const fb = e.target.closest("[data-fb]"); if (fb){ if (canAct(st, me)){ const gi = +fb.dataset.fb, id = P(st, me).grave[gi]; if (!id) return; G.sel = null; withDiscard(card(id), -1, d => act(st => activate(st, me, "grave", gi, d.length ? { disc: d } : {}))); } return; } }
  const pb = e.target.closest("[data-potion]");
  if (pb){ if (canAct(st, me)){ G.potPick = +pb.dataset.potion; renderAll(); } return; }
  { const ci = e.target.closest("[data-cid]"); if (ci){ G.detailBottom = ci.getBoundingClientRect().top < innerHeight / 2; openDetail(["id", ci.dataset.cid, ci.dataset.where || undefined]); return; } }
  { const cn = e.target.closest("[data-cname]"); if (cn){ const id = findCardIdByName(cn.dataset.cname); if (!id){ toast("そのカードが見つかりません"); return; } G.detailBottom = cn.getBoundingClientRect().top < innerHeight / 2; openDetail(["id", id, "ログに出たカード"]); return; } }
  { const gx = e.target.closest("[data-grpx]"); if (gx){ const k = (G.grpKeys || {})[gx.dataset.grpx]; if (k){ G.grpOpen = G.grpOpen || {}; G.grpOpen[k] = !G.grpOpen[k]; renderAll(); } return; } }
  { const eb = e.target.closest("[data-evomon]"); if (eb){ if (!eb.disabled) act(st => evolveMon(st, G.slot, +eb.dataset.evomon)); return; } }
  { const ab = e.target.closest("[data-actmon]"); if (ab){ if (!ab.disabled){ G.actAsk = +ab.dataset.actmon; renderAll(); } return; } }
  const zc = e.target.closest("[data-z]");
  if (zc){
    const z = zc.dataset.z, s = zc.dataset.s, i = +zc.dataset.i;
    G.detailBottom = zc.getBoundingClientRect().top < innerHeight / 2;
    const em = equipMode(st, me);
    if (em && z === "mz" && P(st, s === "me" ? me : O(me)).mz[i]){
      const ts = s === "me" ? me : O(me);
      if (!canEquipOn(st, em.id, ts, i)){ toast("装備キャパが足りないので付けられません"); return; }
      if (eqsOf(P(st, ts).mz[i]).length){ G.eqPlace = { hi: em.i, s: ts, i }; renderAll(); return; }
      G.sel = null; withDiscard(card(em.id), em.i, d => act(st => equip(st, me, em.i, ts, i, null, d))); return;
    }
    if (G.atkFrom != null && s === "op" && z === "mz" && P(st, O(me)).mz[i]){ const AT = atkTargets(st, me, G.atkFrom); if (!AT.L.includes(i)){ toast(AT.top && !AT.taunt ? "このモンスターは、相手の一番ATKが高いモンスターにしか攻撃できない" : "このモンスターには攻撃できない（ほかに狙わなきゃいけないモンスターがいる）"); return; } if (G.atkTo !== i && !mobUI()){ G.atkTo = i; renderAll(); return; } const from = G.atkFrom; G.atkFrom = null; G.atkTo = null; G.sel = null; act(st => declareAttack(st, me, from, i)); return; }
    if (G.atkMode){ G.atkMode = false; if (s === "me" && z === "mz" && atkReady(st, me).includes(i)){ G.sel = { z, s, i }; G.atkFrom = i; G.atkTo = null; renderAll(); return; } }
    const occupied = z === "hand" || P(st, s === "me" ? me : O(me))[z][i];
    if (!occupied){
      const dk = s === "me" ? dropTarget(st, me) : null;
      if (dk && dk === z){ const hi = G.sel.i; G.sel = null; if (dk === "mz" && massOf(card(P(st, me).hand[hi]))){ G.ssPick = { hi, zi: i, kind: "mass", need: massOf(card(P(st, me).hand[hi])), picked: [], normal: true }; renderAll(); } else if (dk === "mz"){ const tn = tribOf(card(P(st, me).hand[hi]), st, me); if (tn){ G.ssPick = { hi, kind: "tribute", need: tn, picked: [], normal: true, tag: card(P(st, me).hand[hi]).tribTag || "" }; renderAll(); } else withDiscard(card(P(st, me).hand[hi]), hi, d => act(st => summon(st, me, hi, i, d))); } else act(st => setCard(st, me, hi, i)); }
      return;
    }
    const same = G.sel && G.sel.z === z && G.sel.s === s && G.sel.i === i;
    G.sel = same ? null : { z, s, i }; G.atkFrom = null; if (!mobUI()) openDetail([z, s, i]); renderAll(); return;
  }
  if (e.target.closest("[data-exopen]")){ G.exView = true; renderAll(); return; }
  const gv = e.target.closest("[data-grave]");
  if (gv){ G.view = gv.dataset.grave; renderAll(); return; }
  { const lpE = e.target.closest("[data-lp]"); if (lpE && !e.target.closest("[data-adj]")){ G.lpView = lpE.dataset.lp === "op" ? "op" : "me"; renderAll(); return; } }
  const adj = e.target.closest("[data-adj]");
  if (adj){ const d = +adj.dataset.d, who = adj.dataset.adj === "me" ? me : O(me); act(st => { P(st, who).lp += d; log(st, me, `（手動）${nm(st, who)}のLPを${d > 0 ? "+" : ""}${d}`); }); return; }
  const ready = e.target.closest("[data-standing-eq]");
  if (ready){ const [k, ts, ti] = ready.dataset.standingEq.split(":"); act(st => attachStanding(st, me, +k, ts, +ti)); return; }
  const man = e.target.closest("[data-man]");
  if (man && G.sel){
    const sel = G.sel, owner = sel.s === "me" ? me : O(me), kind = man.dataset.man;
    G.sel = null;
    act(st => {
      const X = P(st, owner), z = X[sel.z][sel.i]; if (!z) return false;
      if (kind === "atk"){ const d = +man.dataset.d; z.mod = (z.mod || 0) + d; log(st, me, `（手動）「${card(z.c).name}」のATKを${d > 0 ? "+" : ""}${d}`); G.sel = sel; }
      if ((kind === "grave" || kind === "hand") && (sel.z === "mz" ? monCannotLeave(z) : cannotLeave(z.c))) return false;
      if (kind === "grave"){ if (sel.z === "mz") destroyMonster(st, owner, sel.i, "手動", { force: true }); else { X.sz[sel.i] = null; X.grave.push(z.c); log(st, me, `（手動）「${card(z.c).name}」を墓地へ`); } }
      if (kind === "hand"){ if (sel.z === "mz") detachEquips(st, owner, sel.i); X[sel.z][sel.i] = null; X.hand.push(z.c); log(st, me, `（手動）「${card(z.c).name}」を手札に戻した`); }
      if (kind === "give"){ if (sel.s !== "me" || sel.z !== "mz" || monCannotLeave(z)) return false; if (!giveMon(st, me, sel.i, "（手動）")) return false; }
      if (kind === "uneq"){ const k = +man.dataset.k, e = eqsOf(z)[k]; if (!e || cannotLeave(e.c)) return false; z.eqs.splice(k, 1); P(st, e.o).grave.push(e.c); log(st, me, `（手動）「${card(e.c).name}」を外して墓地へ`); G.sel = sel; }
    });
    return;
  }
  const a = e.target.closest("[data-act]"); if (!a) return;
  const k = a.dataset.act, sel = G.sel;
  if (k === "sound"){ setSoundVol(SND.vol > 0 ? 0 : .6); renderAll(); return; }
  if (k === "leave"){ leaveGame(); renderAll(); return; }
  if (k === "rematch"){ rematch(); return; }
  if (k === "skipIdle"){
    const i = idleInfo(); if (!i || i.w === G.slot || i.left > 0) return;
    act(st => {
      const w = i.w, nmW = P(st, w).name; st.idleSkips = st.idleSkips || {}; st.idleSkips[w] = (st.idleSkips[w] || 0) + 1;
      log(st, G.slot, `${nmW} が${TURN_IDLE / 60}分動かなかったので進めた（${st.idleSkips[w]}回目）`);
      if (st.idleSkips[w] >= 3){ st.winner = O(w); st.why = `${nmW} が3回時間切れになった`; return; }
      if (st.askQ && st.askQ.ans == null && st.askQ.to === w){ st.askQ.ans = st.askQ.opts ? 0 : false; log(st, G.slot, st.askQ.opts ? "えらばなかったので、1つめをえらんだあつかいになった" : "質問は「いいえ」あつかいになった"); return; }
      st.askQ = null;
      if (st.pending && st.pending.wait) respond(st, w, null); else { exReturnP(st, w); endTurn(st, w); }
    });
    return;
  }
  if (k === "liveWin"){
    const l = liveInfo(); if (!l || l.left > 0) return;
    act(st => { if (st.winner) return false; const o = O(me); st.winner = me; st.why = `${nm(st, o)} の接続が${LIVE_WIN / 60}分切れていた`; log(st, me, `${nm(st, o)} がもどらなかったので勝ちにした`); });
    return;
  }
  if (k === "surrender"){ if (!G.surArm){ G.surArm = true; renderAll(); setTimeout(() => { if (G){ G.surArm = false; renderAll(); } }, 3000); return; } act(st => { st.winner = O(me); st.why = `${nm(st, me)} が投了`; log(st, me, "投了した"); }); return; }
  if (k === "draw"){ act(st => drawN(st, me, 1, "（手動）")); return; }
  if (k === "graveHand"){ G.graveHand = true; renderAll(); return; }
  if (k === "manualOn" || k === "manualOff"){ ls.set("cb_manualPanel", k === "manualOn"); const o = document.getElementById("optManual"); if (o) o.checked = k === "manualOn"; renderAll(); return; }
  if (k === "mdetail"){ const x = G.atkFrom != null ? ["mz", "me", G.atkFrom] : sel ? [sel.z, sel.s, sel.i] : null; if (x){ G.detailBottom = false; openDetail(x); } return; }
  if (k === "mclose"){ G.sel = null; G.atkFrom = null; G.atkTo = null; renderAll(); return; }
  if (!canAct(st, me)) return;
  if (k === "endTurn" && endTurnHold(st, me)) return;
  if (k === "endTurn"){ G.endArm = 0; G.sel = null; G.atkFrom = null; G.atkMode = false; G.eqPlace = null; act(st => { exReturn(st); return endTurn(st, me); }); return; }
  if (k === "cancelAtk"){ G.atkFrom = null; G.atkTo = null; G.atkMode = false; renderAll(); return; }
  if (k === "atkMode"){ const L = atkReady(st, me); if (L.length === 1){ G.sel = { z: "mz", s: "me", i: L[0] }; G.atkFrom = L[0]; G.atkTo = null; } else G.atkMode = L.length > 0; renderAll(); return; }
  if (k === "atkModeOff"){ G.atkMode = false; renderAll(); return; }
  if (k === "atkGo"){ const from = G.atkFrom, to = G.atkTo; G.atkFrom = null; G.atkTo = null; G.sel = null; if (from == null || to == null) return; act(st => declareAttack(st, me, from, to)); return; }
  if (k === "cancelEq"){ G.equipFrom = null; renderAll(); return; }
  if (k === "direct"){ const from = G.atkFrom; G.atkFrom = null; G.sel = null; act(st => declareAttack(st, me, from, "direct")); return; }
  if (!sel) return;
  if (k === "hfuse" && sel && sel.z === "hand"){ G.sel = null; G.hfPick = { hi: sel.i, picked: [] }; renderAll(); return; }
  if (k === "summon" && isDmEvo(card(P(st, me).hand[sel.i]))){ G.sel = null; const hi = sel.i, B = evoBases(st, me, card(P(st, me).hand[hi])); if (B.length > 1){ G.ssPick = { hi, kind: "evo", need: 1, picked: [], normal: true }; renderAll(); } else withDiscard(card(P(st, me).hand[hi]), hi, d => act(st => summon(st, me, hi, B[0], d))); return; }
  if (k === "summon" && massOf(card(P(st, me).hand[sel.i]))){ G.sel = null; G.ssPick = { hi: sel.i, kind: "mass", need: massOf(card(P(st, me).hand[sel.i])), picked: [], normal: true }; renderAll(); return; }
  if (k === "cycle" || k === "cryst"){ const hi = sel.i, id = P(st, me).hand[hi]; G.sel = null; act(st2 => { if (P(st2, me).hand[hi] !== id) return false; return k === "cycle" ? cycleCard(st2, me, hi) : crystPlace(st2, me, hi); }); return; }
  if (k === "twin"){ const hi = sel.i, id = P(st, me).hand[hi]; G.sel = null; withDiscard(card(id + "~tw"), hi, d => act(st2 => { if (P(st2, me).hand[hi] !== id) return false; return castTwin(st2, me, hi, d.length ? { disc: d } : {}); })); return; }
  if (k === "charge"){ const hi = sel.i; G.sel = null; act(st => manaCharge(st, me, hi)); return; }
  if (k === "summon"){ G.sel = null; const tn = tribOf(card(P(st, me).hand[sel.i]), st, me); if (tn){ G.ssPick = { hi: sel.i, kind: "tribute", need: tn, picked: [], normal: true, tag: card(P(st, me).hand[sel.i]).tribTag || "" }; renderAll(); } else withDiscard(card(P(st, me).hand[sel.i]), sel.i, d => act(st => summon(st, me, sel.i, null, d))); }
  if (k === "ssummon"){
    const ss = ssOf(card(P(st, me).hand[sel.i])); G.sel = null;
    if (ss && (ss.cost === "tribute" || ss.cost === "discard")){ G.ssPick = { hi: sel.i, kind: ss.cost, need: ss.cn, picked: [] }; renderAll(); }
    else act(st => specialSummon(st, me, sel.i, []));
  }
  if (k === "set"){ G.sel = null; act(st => setCard(st, me, sel.i)); }
  if (/^activate(Hand|Set)(Kick)?$/.test(k)){
    const from = k.startsWith("activateHand") ? "hand" : "sz", kick = k.endsWith("Kick");
    const id = from === "hand" ? P(st, me).hand[sel.i] : P(st, me).sz[sel.i]?.c;
    const why = useBlockedWhy(st, me, card(id)); if (why){ toast(why); return; }
    const fx = normFx(card(id));
    if (isAtkReply(fx)){ toast("このカードは相手に攻撃されたときに使えます"); return; }
    const opts = useTargets(st, me, fx);
    if (opts && !opts.length){ toast("効果の対象がいないので発動できません"); return; }
    G.sel = null; withDiscard(card(id), from === "hand" ? sel.i : -1, d => act(st => activate(st, me, from, sel.i, { ...(d.length ? { disc: d } : {}), kick })));
  }
  if (k === "attack"){ G.atkFrom = sel.i; G.atkTo = null; renderAll(); }

});
$("#board").addEventListener("change", e => {
  const sp = e.target.closest("[data-cpuspd]"); if (sp){ ls.set("cb_cpuspd", sp.value); return; }
  const lv = e.target.closest("[data-cpulv]"); if (lv){ ls.set("cb_cpulv", lv.value); toast(`CPUのつよさ：${CPU_LV[cpuLv()]}`); return; }
  const tc = e.target.closest("[data-testcpu]"); if (tc && G && G.test){ G.test.cpu = tc.value; scheduleCpu(); return; }
  const mt = e.target.closest("[data-manualtog]"); if (mt){ ls.set("cb_manual", mt.checked); renderAll(); }
});
$("#board").addEventListener("input", e => { const n = e.target.closest("[data-testname]"); if (n && G && G.test) G.test.name = n.value; });
$("#board").addEventListener("keydown", e => { const h = e.target.closest("[role=button]"); if (h && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); h.click(); } });

/* ================= チュートリアル（練習バトル・カード工房の案内） =================
   画面を暗くして、押してほしいところだけ光らせる。吹き出しで説明。
   練習バトルは手札・山札が決まっていて、相手は台本どおりに動く（G.tut）。 */
const TUT = { on: false, kind: "", i: 0, steps: [], ack: -1, scrolled: -1, timer: null };
const tutVis = q => [...document.querySelectorAll(q)].find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.offsetParent !== null; }) || null;
const tutPm = () => P(G.st, G.slot), tutPo = () => P(G.st, O(G.slot));
const tutZone = id => G && G.st ? tutPm().mz.findIndex(m => m && m.c === id) : -1;
const tutMon = id => { const k = tutZone(id); return k >= 0 ? tutPm().mz[k] : null; };
const tutHandEl = id => { const k = tutPm().hand.indexOf(id); return k >= 0 ? tutVis(`#board .hand [data-z="hand"][data-i="${k}"]`) : null; };
const tutZoneEl = (k, s = "me") => tutVis(`#board [data-z="mz"][data-s="${s}"][data-i="${k}"]`);
const tutBtn = a => tutVis(`.hand-acts [data-act="${a}"]`) || tutVis(`[data-act="${a}"]`);
const tutSelHand = id => !!(G.sel && G.sel.z === "hand" && tutPm().hand[G.sel.i] === id);
// 手札のカードを選んで、ボタン（召喚・セット・発動）を押す
const tutPlay = (id, a) => () => tutSelHand(id) ? tutBtn(a) : tutHandEl(id);
// 場のモンスターで直接攻撃: モンスター → 「攻撃」 → 「直接攻撃！」
const tutAtk = id => () => { const k = tutZone(id); if (k < 0) return null; if (G.atkFrom === k) return tutBtn("direct"); if (G.sel && G.sel.z === "mz" && G.sel.s === "me" && G.sel.i === k) return tutBtn("attack"); return tutZoneEl(k); };
const tutAtked = id => { const m = tutMon(id); return !m || (m.atkCount || 0) > 0 || !!G.st.winner; };
const TUT_ME = "starter-6", TUT_HAYATE = "tut-hayate", TUT_TRAP = "starter-17", TUT_BOOM = "starter-13", TUT_HAT = "starter-14", TUT_ORC = "tut-orc", TUT_BOSS = "tut-boss";
function tutCards(){
  const cp = (id, from, ch) => { const b = card(from); S.cards.set(id, { ...b, id, starter: true, token: false, tut: true, ...ch }); };
  cp(TUT_HAYATE, "starter-5", { name: "はやてどすこい", atk: 400, abs: [{ k: "haste" }], effect: "", limit: 3 });
  cp(TUT_ORC, "starter-5", { name: "あばれどすこい", atk: 600, abs: [{ k: "haste" }], effect: "" });
  cp(TUT_BOSS, "starter-6", { name: "ヒトツメ大魔王", atk: 900, effect: "とにかく、もっとつよい。" });
}
const TUT_BATTLE = [
  { t: "ようこそ！ここでは<b>練習バトル</b>で遊び方を覚えるよ。5分くらいで終わるので、光っているところを順番に押してね。", next: "はじめる" },
  { t: "上が<b>相手の場</b>、下が<b>あなたの場</b>。一番下があなたの<b>手札</b>。<br>相手のLP（ライフ）を0にしたら勝ち！", next: "わかった" },
  { t: "まずはモンスターを出そう。手札の<b>「ヒトツメ大王」</b>を押してね。", el: tutPlay(TUT_ME, "summon"), done: () => tutSelHand(TUT_ME) || tutZone(TUT_ME) >= 0 },
  { t: "<b>「召喚する」</b>を押すと、モンスターが場に出るよ。召喚は1ターンに1回まで。", el: tutPlay(TUT_ME, "summon"), done: () => tutZone(TUT_ME) >= 0 },
  { t: "出せた！ 出したばかりのモンスターは、そのターンは攻撃できない（召喚酔い）。それに先攻の1ターン目は、だれも攻撃できないよ。", next: "次へ" },
  { t: "次は罠カードの<b>「おとしあな」</b>を押してね。", el: tutPlay(TUT_TRAP, "set"), done: () => tutSelHand(TUT_TRAP) || tutPm().sz.some(z => z && z.c === TUT_TRAP) },
  { t: "<b>「セットする」</b>を押そう。罠はふせて置いておき、相手のターンに条件がそろったら使えるよ。", el: tutPlay(TUT_TRAP, "set"), done: () => tutPm().sz.some(z => z && z.c === TUT_TRAP) },
  { t: "おとしあなは「相手が攻撃してきたとき、そのモンスターを破壊する」罠。相手の攻撃を待とう。<br><b>「ターン終了」</b>を押してね。", el: () => tutBtn("endTurn"), done: () => G.st.turn !== G.slot || G.st.turnNo > 1 },
  { t: "相手のターン…", wait: true, done: () => !!(G.st.pending && G.st.pending.wait && G.st.pending.type === "attack" && G.st.pending.by !== G.slot) || G.st.turnNo >= 3 },
  { t: "攻撃された！ 相手はATK600、こっちは500。このままだと負けちゃう…<br>セットしておいた<b>「おとしあな」</b>を押そう！", el: () => G.respSel ? tutVis("[data-respgo]") : tutVis('#overlay [data-resp]'), done: () => !tutPm().sz.some(z => z && z.c === TUT_TRAP) || G.st.turnNo >= 3 },
  { t: "罠が発動！ 攻撃してきたモンスターを破壊した。相手のターンが終わるのを待とう…", wait: true, done: () => G.st.turn === G.slot && G.st.turnNo >= 3 && !G.st.pending },
  { t: "あなたのターン。ターンのはじめに、カードを1枚引いたよ。<br>引いた<b>「はやてどすこい」</b>には《速攻》の能力がある。出たターンからすぐ攻撃できるんだ。", next: "次へ" },
  { t: "<b>「はやてどすこい」</b>を押して、召喚しよう。", el: tutPlay(TUT_HAYATE, "summon"), done: () => tutZone(TUT_HAYATE) >= 0 },
  { t: "相手の場にモンスターがいないので、相手に<b>直接攻撃</b>できる！<br>場の「ヒトツメ大王」→「攻撃」→「直接攻撃！」の順に押そう。", el: tutAtk(TUT_ME), done: () => tutAtked(TUT_ME) },
  { t: "ATKのぶんダメージが入った！ 《速攻》の「はやてどすこい」でも攻撃しよう。", el: tutAtk(TUT_HAYATE), done: () => tutAtked(TUT_HAYATE) },
  { t: "いい感じ！ <b>「ターン終了」</b>を押そう。", el: () => tutBtn("endTurn"), done: () => G.st.turnNo >= 4 },
  { t: "相手のターン…", wait: true, done: () => G.st.turn === G.slot && G.st.turnNo >= 5 && !G.st.pending },
  { t: "相手が<b>ATK900の「ヒトツメ大魔王」</b>を出してきた！ ATKでは勝てない…<br>そんなときは<b>魔法カード</b>の出番。", next: "次へ" },
  { t: "<b>「ドカーン」</b>は相手のモンスター1体を破壊する魔法。押して「発動する」→ 破壊するモンスターを選ぼう。", el: () => G.chooseQ.length ? tutVis("#overlay [data-opt]") : tutPlay(TUT_BOOM, "activateHand")(), done: () => !tutPo().mz.some(m => m && m.c === TUT_BOSS) },
  { t: "やった！ 次は<b>装備カード</b>。「ぼうし」を付けるとATKが+150されるよ。<br>手札の「ぼうし」→ 光っている「ヒトツメ大王」の順に押そう。", el: () => tutSelHand(TUT_HAT) ? tutZoneEl(tutZone(TUT_ME)) : tutHandEl(TUT_HAT), done: () => { const m = tutMon(TUT_ME); return !m || eqsOf(m).length > 0; } },
  { t: "ATKが650になった！ さあ、とどめだ。「ヒトツメ大王」で直接攻撃！", el: tutAtk(TUT_ME), done: () => tutAtked(TUT_ME) },
  { t: "最後に「はやてどすこい」でも攻撃！", el: tutAtk(TUT_HAYATE), done: () => !!G.st.winner },
  { t: "🎉 <b>クリア！</b> おつかれさま！<br>これで基本はばっちり。カードの文の下線つきの言葉（《速攻》など）は、カードの詳細で押すと説明が出るよ。<br>次は<b>自分のカードを描いて</b>、デッキを作ってみよう！", end: true }
];
const TUT_MAKER = [
  { t: "ここは<b>カード工房</b>。自分だけのカードを描いて、対戦で使えるよ。かんたんに案内するね。", next: "次へ" },
  { t: "ここが絵を描くところ。指やマウスで自由に描いてね。色や太さは「絵」のタブで変えられるよ。", el: () => tutVis("#cv"), next: "次へ" },
  { t: "カードの<b>名前</b>はここに書く。", el: () => tutVis("#mkNameR"), next: "次へ" },
  { t: "カードの<b>種類</b>を選ぼう。モンスター・魔法・装備・罠があるよ。", el: () => tutVis("#mkType"), next: "次へ" },
  { t: "<b>「効果・能力」</b>のタブで、カードの効果を選べる。文を選ぶだけで、対戦のときに自動で動くよ。", el: () => tutVis('#mkTabs [data-pane="fx"]'), next: "次へ" },
  { t: "できたら<b>保存</b>！ 保存したカードは「Deck」でデッキに入れて、対戦で使えるよ。", el: () => tutVis("#btnSave"), next: "おわる", fin: true }
];
function tutEls(){
  let root = document.getElementById("tutLayer");
  if (!root){
    root = document.createElement("div"); root.id = "tutLayer";
    root.innerHTML = `<div class="tut-sh" data-k="t"></div><div class="tut-sh" data-k="b"></div><div class="tut-sh" data-k="l"></div><div class="tut-sh" data-k="r"></div><div class="tut-hole"></div><div class="tut-bub" role="dialog" aria-live="polite"></div>`;
    document.body.appendChild(root);
    root.addEventListener("click", e => {
      const b = e.target.closest("[data-tutb]"); if (!b) return;
      const k = b.dataset.tutb;
      if (k === "next"){ const s = TUT.steps[TUT.i]; TUT.ack = TUT.i; if (s && s.fin){ tutEnd(); return; } tutTick(); }
      else if (k === "quit") tutQuit();
      else if (k === "maker"){ tutEnd(); leaveGame(); tutStart("maker"); }
      else if (k === "done"){ tutEnd(); leaveGame(); S.tab = "play"; ls.set("cb_tab", "play"); renderAll(); }
    });
  }
  return root;
}
function tutStart(kind){
  ls.set("cb_tutSeen", true);
  const ask = document.getElementById("tutAsk"); if (ask) ask.remove();
  TUT.on = true; TUT.kind = kind; TUT.i = 0; TUT.ack = -1; TUT.scrolled = -1;
  TUT.steps = kind === "maker" ? TUT_MAKER : TUT_BATTLE;
  if (kind === "battle") tutBattle();
  else { if (G) leaveGame(); S.tab = "make"; ls.set("cb_tab", "make"); renderAll(); if (typeof setMkPane === "function") setMkPane("draw"); window.scrollTo(0, 0); }
  document.body.classList.add("tut-on"); tutEls().hidden = false;
  clearInterval(TUT.timer); TUT.timer = setInterval(tutTick, 200); tutTick();
}
function tutEnd(){ TUT.on = false; clearInterval(TUT.timer); document.body.classList.remove("tut-on"); const r = document.getElementById("tutLayer"); if (r) r.hidden = true; }
function tutQuit(){ const battle = TUT.kind === "battle"; tutEnd(); if (battle){ leaveGame(); S.tab = "play"; renderAll(); } }
function tutBattle(){
  leaveGame(); tutCards();
  const filler = ["starter-0", "starter-1", "starter-2", "starter-3", "starter-7"];
  const pa = newPlayer([TUT_ME, TUT_TRAP, TUT_BOOM, TUT_HAT, TUT_HAYATE, ...filler, ...filler], null, false, false);
  pa.hand = [TUT_ME, TUT_TRAP, TUT_BOOM, TUT_HAT, "starter-1"]; pa.deck = [TUT_HAYATE, "starter-0", ...filler, ...filler];
  const pb = newPlayer([TUT_ORC, TUT_BOSS, ...filler, ...filler], "練習あいて", false, false);
  pb.hand = [TUT_ORC, TUT_BOSS, "starter-0", "starter-1", "starter-2"]; pb.deck = [...filler, ...filler]; pb.lp = 1900;
  const st = startState(pa, pb); st.first = "a"; st.turn = "a"; st.turnNo = 1; st.log = [{ t: Date.now(), m: "練習バトル スタート！ あなたの先攻" }];
  G = { mode: "cpu", tut: true, slot: "a", st, sel: null, atkFrom: null, chooseQ: [], evSeen: 0, recorded: true };
  S.tab = "play"; renderAll(); after(false); window.scrollTo(0, 0);
}
// 練習あいての台本: 2ターン目は速攻モンスターで攻撃、4ターン目は大きいモンスターを出すだけ
function tutCpu(st){
  const s = "b", p = P(st, s), me = P(st, O(s));
  if (st.turnNo === 2){
    if (!st.tutA){ st.tutA = 1; const i = p.hand.indexOf(TUT_ORC); if (i >= 0 && summon(st, s, i)) return; }
    if (st.tutA === 1){ st.tutA = 2; const z = p.mz.findIndex(m => m && m.c === TUT_ORC), t = me.mz.findIndex(Boolean); if (z >= 0 && t >= 0 && canAttack(st, s, z) && declareAttack(st, s, z, t)) return; }
  }
  if (st.turnNo === 4 && !st.tutB){ st.tutB = 1; const i = p.hand.indexOf(TUT_BOSS); if (i >= 0 && summon(st, s, i)) return; }
  endTurn(st, s);
}
function tutTick(){
  if (!TUT.on) return;
  if (TUT.kind === "battle" && (!G || !G.tut)){ tutEnd(); return; }
  let s = TUT.steps[TUT.i];
  // 終わったステップは飛ばす（「次へ」のステップは押されたら）
  for (let guard = 0; s && guard < 30; guard++){
    const passed = s.next ? TUT.ack === TUT.i : s.done ? s.done() : false;
    if (!passed) break;
    TUT.i++; s = TUT.steps[TUT.i];
  }
  if (!s){ tutEnd(); return; }
  if (TUT.kind === "battle" && G.st.winner && !s.end){ TUT.i = TUT.steps.findIndex(x => x.end); s = TUT.steps[TUT.i]; }
  const root = tutEls(), el = s.el ? s.el() : null, bub = root.querySelector(".tut-bub"), hole = root.querySelector(".tut-hole");
  // 押すところが変わったら、画面の外なら真ん中までスクロール
  if (el && TUT.lastEl !== el){ TUT.lastEl = el; const r0 = el.getBoundingClientRect(); if (r0.top < 70 || r0.bottom > innerHeight - 70) el.scrollIntoView({ block: "center" }); }
  const r = el ? el.getBoundingClientRect() : null, pad = 6, W = innerWidth, H = innerHeight;
  const box = r ? { l: Math.max(0, r.left - pad), t: Math.max(0, r.top - pad), r: Math.min(W, r.right + pad), b: Math.min(H, r.bottom + pad) } : null;
  const set = (k, x, y, w, h) => { const d = root.querySelector(`.tut-sh[data-k="${k}"]`); d.style.cssText = `left:${x}px;top:${y}px;width:${Math.max(0, w)}px;height:${Math.max(0, h)}px`; };
  if (box){ set("t", 0, 0, W, box.t); set("b", 0, box.b, W, H - box.b); set("l", 0, box.t, box.l, box.b - box.t); set("r", box.r, box.t, W - box.r, box.b - box.t); hole.hidden = false; hole.style.cssText = `left:${box.l}px;top:${box.t}px;width:${box.r - box.l}px;height:${box.b - box.t}px`; }
  else { set("t", 0, 0, W, H); set("b", 0, 0, 0, 0); set("l", 0, 0, 0, 0); set("r", 0, 0, 0, 0); hole.hidden = true; }
  const btns = s.end ? `<button class="primary" data-tutb="maker">カードを描きに行く</button><button data-tutb="done">おわる</button>` : `${s.next ? `<button class="primary" data-tutb="next">${s.next}</button>` : ""}<button class="ghost small" data-tutb="quit">やめる</button>`;
  const html = `<div class="tut-txt">${s.t}</div>${s.wait ? `<div class="tut-wait"><span></span><span></span><span></span></div>` : ""}<div class="row tut-btns">${btns}</div>`;
  if (bub.dataset.step !== TUT.kind + TUT.i){ bub.dataset.step = TUT.kind + TUT.i; bub.innerHTML = html; }
  const bw = Math.min(360, W - 24); bub.style.width = bw + "px";
  const bh = bub.offsetHeight;
  let top, left;
  if (box){ left = Math.max(12, Math.min(W - bw - 12, (box.l + box.r) / 2 - bw / 2)); top = box.b + 12 + bh < H ? box.b + 12 : box.t - 12 - bh >= 0 ? box.t - 12 - bh : (box.t > H / 2 ? 12 : Math.max(12, H - bh - 12)); }
  else { left = (W - bw) / 2; top = Math.max(12, (H - bh) / 2); }
  bub.style.left = left + "px"; bub.style.top = top + "px";
}
// はじめて来た人に「練習バトルをやる？」と聞く（1回だけ）
function tutAskFirst(){
  if (ls.get("cb_tutSeen", false) || document.getElementById("tutAsk") || G) return;
  const d = document.createElement("div"); d.id = "tutAsk"; d.className = "tut-ask"; d.hidden = S.tab !== "home";
  d.innerHTML = `<b>はじめての人へ</b><p>5分くらいの練習バトルで、遊び方を覚えよう！</p><div class="row"><button class="primary" data-tut="battle">練習バトルをやる</button><button class="ghost" data-tutno>あとで</button></div><p class="note">あとからでも「Guide」から始められます</p>`;
  document.body.appendChild(d);
}
document.addEventListener("click", e => {
  const t = e.target.closest && e.target.closest("[data-tut]"); if (t){ tutStart(t.dataset.tut); return; }
  if (e.target.closest && e.target.closest("[data-tutno]")){ ls.set("cb_tutSeen", true); const a = document.getElementById("tutAsk"); if (a) a.remove(); }
});
addEventListener("resize", () => { if (TUT.on) tutTick(); });
addEventListener("scroll", () => { if (TUT.on) tutTick(); }, { passive: true });
setTimeout(tutAskFirst, 1800);
{ const o = document.getElementById("optManual"); if (o){ o.checked = manualPanelOn(); o.addEventListener("change", () => { ls.set("cb_manualPanel", o.checked); }); } }
// 盤面のカードを大きく見る: PCはカーソルを乗せて少し待つと横に、スマホは長押しで画面のまん中に出る
(function(){
  let tm = null, cur = null, longFired = false, sx = 0, sy = 0;
  const box = () => { let z = document.getElementById("zoomCard"); if (!z){ z = document.createElement("div"); z.id = "zoomCard"; z.className = "zoom-card"; z.hidden = true; z.setAttribute("aria-hidden", "true"); document.body.appendChild(z); } return z; };
  const hide = () => { clearTimeout(tm); tm = null; cur = null; const z = document.getElementById("zoomCard"); if (z && !z.hidden){ z.hidden = true; z.innerHTML = ""; } };
  const place = (x, y) => { const z = document.getElementById("zoomCard"); if (!z || z.hidden || z.classList.contains("touch")) return; const w = z.offsetWidth, h = z.offsetHeight; let L = x + 20, T = y - h / 2; if (L + w > innerWidth - 8) L = x - w - 20; z.style.left = Math.max(8, L) + "px"; z.style.top = Math.max(8, Math.min(innerHeight - h - 8, T)) + "px"; };
  const show = (el, x, y, touch) => {
    if (typeof G === "undefined" || !G || !G.st) return;
    const info = detailInfo(el.z, el.s, +el.i); if (!info || info.hidden || !info.id) return;
    const z = box(); z.innerHTML = cardHTML(card(info.id), "zoom", "", { mod: info.mod, mana: info.mana }); z.classList.toggle("touch", !!touch); z.hidden = false;
    if (touch){ z.style.left = ""; z.style.top = ""; } else place(x, y);
  };
  // 盤面はときどき描きなおされるので、要素ではなく「どこのカードか」（z・s・i）をおぼえておく
  const target = e => { const el = e.target && e.target.closest && e.target.closest("#board .card[data-z][data-i]"); return el ? { z: el.dataset.z, s: el.dataset.s, i: el.dataset.i } : null; };
  const same = (a, b) => !!a && !!b && a.z === b.z && a.s === b.s && a.i === b.i;
  document.addEventListener("pointerover", e => { if (e.pointerType !== "mouse") return; const el = target(e); if (same(el, cur)) return; hide(); if (!el) return; cur = el; const x = e.clientX, y = e.clientY; tm = setTimeout(() => show(el, x, y, false), 350); });
  document.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse"){ if (cur) place(e.clientX, e.clientY); return; }
    if (cur && !longFired && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) hide();
  });
  document.addEventListener("pointerdown", e => { if (e.pointerType === "mouse"){ hide(); return; } hide(); const el = target(e); if (!el) return; cur = el; longFired = false; sx = e.clientX; sy = e.clientY; tm = setTimeout(() => { longFired = true; show(el, 0, 0, true); }, 450); });
  ["pointerup", "pointercancel"].forEach(t => document.addEventListener(t, e => { if (e.pointerType !== "mouse") hide(); }));
  // 長押しで見たあとの「はなした」は、カードを選ぶクリックにしない
  document.addEventListener("click", e => { if (longFired){ longFired = false; e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener("contextmenu", e => { if (target(e)) e.preventDefault(); });
  addEventListener("scroll", () => { if (cur) hide(); }, { passive: true });
})();


