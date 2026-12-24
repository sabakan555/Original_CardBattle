/* ================= effect catalog ================= */
const TYPE_LABEL = { monster: "モンスター", magic: "魔法", equip: "装備", trap: "罠" };
// スパイア風 cards use Slay-the-Spire style names for the same three kinds
const SPIRE_LABEL = { attack: "アタック", skill: "スキル", power: "パワー", monster: "アタック", magic: "スキル", equip: "装備", trap: "パワー" };
// スパイア風 kind: アタック / スキル are one-shot magic, パワー is 永続 magic (older cards: monster → アタック, trap → パワー)
const RARITY = { common: "コモン", uncommon: "アンコモン", rare: "レア" };
const rarityOf = c => c && RARITY[c.rarity] ? c.rarity : "common";
const spireKind = c => { const t = cardType(c); if (c && c.sk && t === "magic") return c.persist ? "power" : c.sk === "attack" ? "attack" : "skill"; return t === "monster" ? "attack" : t === "trap" || (t === "magic" && c.persist) ? "power" : "skill"; };
const typeLabel = c => { if (c && c.potionView) return "ポーション"; const t = cardType(c); if (t === "monster" && c && c.token) return "トークン"; if (t === "monster" && c && c.ex) return "EXモンスター"; return isQuick(c) ? "速攻魔法" : isField(c) ? "フィールド魔法" : isPersist(c) ? "永続" + TYPE_LABEL[t] : TYPE_LABEL[t]; };
const TRIGS = { evolve: "エボルヴしたとき", ctrReach: "カウンターが○個以上になったとき", summon: "召喚したとき", ssummon: "出されたとき（特殊召喚）", attack: "攻撃するとき", kill: "戦闘で相手を破壊したとき", destroyed: "破壊されたとき", battleLose: "バトルに負けたとき", turnStart: "自分のターンのはじめ", turnEnd: "自分のターンの終わり", oppTurnStart: "相手のターンのはじめ", oppTurnEnd: "相手のターンの終わり", enter: "場に出たとき", while: "場にいる間", anyUse: "魔法・罠が発動したとき", cardUse: "カードが使われたとき", attach: "装備したとき", fuse: "このカードにフュージョンしたとき（手札で）", myFuse: "自分がフュージョンしたとき", use: "発動したとき", act: "起動（ボタンで使う）", oppAttack: "相手が攻撃してきたとき", clash: "交戦（攻撃するとき・攻撃されたとき）", manaPut: "自分のマナゾーンにカードが置かれたとき（上陸）", brk: "このモンスターがシールドをブレイクしたとき", shieldBrk: "自分のシールドがブレイクされたとき" };
const MON_TRIGS = ["summon", "ssummon", "enter", "while", "act", "evolve", "ctrReach", "fuse", "myFuse", "anyUse", "cardUse", "attack", "oppAttack", "clash", "manaPut", "brk", "shieldBrk", "kill", "destroyed", "battleLose", "turnStart", "turnEnd", "oppTurnStart", "oppTurnEnd"];
// 攻撃に答える効果（攻撃を無効・攻撃モンスターを破壊など）: 罠のほか、「相手が攻撃してきたとき」の効果でも使える
const ATK_REPLY = ["negate", "atkDownAtk", "dmgAtkAtk", "killAtk"];
// 攻撃に答える効果か（「攻撃してきたモンスターを除去」もふくむ）
const isAtkReply = fx => !!fx && (ATK_REPLY.includes(fx.kind) || !!(FX_FORMS[fx.kind] && FX_FORMS[fx.kind].atkReply && FX_FORMS[fx.kind].atkReply(fx)));
const EQ_TRIGS = ["attach", "attack", "turnStart", "turnEnd", "oppTurnStart", "oppTurnEnd", "destroyed", "battleLose"];
// 永続魔法・永続罠 (スパイア風 のパワー): stay face-up in the magic/trap zone; their effect fires on one of these
const PERSIST_TRIG_LABEL = { use: "発動したとき", while: "場にある間", anyUse: "魔法・罠が発動したとき", oppAttack: "相手が攻撃してきたとき", turnStart: "自分のターンのはじめ", turnEnd: "自分のターンのおわり", oppTurnStart: "相手のターンのはじめ", oppTurnEnd: "相手のターンのおわり", cdEnd: "カウントダウンが0になったとき", manaPut: "自分のマナゾーンにカードが置かれるたび（上陸）", mySummon: "自分がモンスターを召喚するたび", oppSummonT: "相手がモンスターを召喚するたび", anySummonT: "どちらかがモンスターを召喚するたび", myPut: "自分の場にモンスターが出されるたび（特殊召喚）", oppPut: "相手の場にモンスターが出されるたび（特殊召喚）", anyPut: "どちらかの場にモンスターが出されるたび（特殊召喚）", exhaust: "自分のカードが廃棄されるたび", monDestroyed: "モンスターが破壊されるたび", myLoseLp: "自分のターンにLPを失うたび", blockGain: "自分がブロックを得るたび", vulnApply: "相手に弱体を付与するたび", atkPlay: "自分がアタックを使うたび", shieldBrk: "自分のシールドがブレイクされるたび" };
const PERSIST_TRIGS = Object.keys(PERSIST_TRIG_LABEL);
// レリック (カード以外): always on; 「手に入れたとき」 + the same timings as 永続 cards
const RELIC_TRIG_LABEL = { gain: "手に入れたとき", ...Object.fromEntries(Object.entries(PERSIST_TRIG_LABEL).filter(([k]) => k !== "use" && k !== "while")) };
const RELIC_TRIGS = Object.keys(RELIC_TRIG_LABEL);
const cannotLeave = id => !!(card(id) && card(id).cannotLeave);
const monCannotLeave = m => !!(m && (cannotLeave(m.c) || (m.evoU || []).some(x => cannotLeave(x.c))));
const fieldAbilityText = c => c ? [c.startOnField ? "《ゲーム開始時に場へ置く》" : "", c.cannotLeave ? "《場から離れない》" : "", c.noNeg ? "《打ち消されない》" : ""].filter(Boolean).join("。") : "";
const isPersist = c => !!(c && (c.persist || c.cannotLeave || +c.countdown > 0) && !c.field && (cardType(c) === "magic" || cardType(c) === "trap"));
// フィールド魔法: お互いに1枚だけ（場に1枚）。新しいフィールドが出ると、前のフィールドは持ち主の墓地へ。効果はどちらのプレイヤーにも効く
const isField = c => !!(c && c.field && cardType(c) === "magic");
const FIELD_TRIG_LABEL = { use: "出したとき", turnStart: "それぞれのターンのはじめ", turnEnd: "それぞれのターンのおわり", while: "場にある間", anyUse: "魔法・罠が発動したとき" };
const FIELD_TRIGS = Object.keys(FIELD_TRIG_LABEL);
// 「効果は出した人にだけ効く」フィールド（例: 空集合）: ターンのはじめ・おわりは出した人のターンだけ
const fieldMine = c => !!(c && c.fieldMine && isField(c));
const FIELD_MINE_LABEL = { ...FIELD_TRIG_LABEL, turnStart: "自分のターンのはじめ", turnEnd: "自分のターンのおわり" };
const fieldTrigLabel = (c, trig) => (fieldMine(c) ? FIELD_MINE_LABEL : FIELD_TRIG_LABEL)[trig];
const EQ_TRIG_LABEL = { attack: "装備したモンスターが攻撃するとき", destroyed: "装備したモンスターが破壊されたとき", battleLose: "装備したモンスターがバトルに負けたとき" };
const trigLabel = (t, k) => (t === "equip" && EQ_TRIG_LABEL[k]) || TRIGS[k];
const OLD_TRIG = { open: "summon", win: "kill", lose: "destroyed" };
// 「カードのコストを○にする」: どこの（手札・山札）・どれを（えらぶ・しぼる・すべて）・いくつに（決まった数・ランダム）・いつまで
const COST_SW = { hand: "手札", deck: "山札", both: "手札と山札" };
const COST_SD = { turn: "このターン", used: "使うまで", game: "この試合のあいだずっと" };
const costLo = e => Math.max(0, Math.min(99, Math.round(+e.lo || 0)));
const costHi = e => Math.max(costLo(e), Math.min(99, Math.round(e.hi == null || e.hi === "" ? 10 : +e.hi || 0)));
function costSetText(n, m){
  const sp = m.sp === "pick" ? "pick" : m.sp === "all" ? "all" : "filter", w = COST_SW[m.sw] || "手札", rnd = m.sv === "rand";
  const what = sp === "pick" ? "手札を1枚えらび、そのコスト" : sp === "all" ? `自分の${w}のカードすべてのコスト` : `自分の${w}の${usedPfText(m)}のコスト`;
  return `${what}を${rnd ? `${sp === "pick" ? "" : "1枚ずつ"}ランダムに${costLo(m)}〜${costHi(m)}` : n}にする（${COST_SD[m.sd] || "このターン"}）`;
}
const KINDS = {
  none:       { label: "なし" },
  heal:       { label: "自分のLPを回復", n: true, text: n => `自分のLPを${n}回復` },
  addShield:  { label: "盾を追加する（山札の上から○枚をシールドに加える・シールドデッキ用）", n: true, text: n => `山札の上から${n > 1 ? n + "枚" : "1枚"}を《シールド》に加える` },
  shieldToHand: { label: "シールド回収（自分のシールドを○枚手札に加える・ブレイクではない）", n: true, text: n => `自分の《シールド》を${n > 1 ? n + "枚" : "1枚"}手札に加える（ブレイクではないので、S・トリガーは使えない）` },
  shieldSwap: { label: "シールド交換（手札1枚とシールド1枚を入れかえる）", target: "hand", text: () => `自分の手札を1枚えらんで《シールド》に置き、かわりにランダムな《シールド》1枚を手札に加える` },
  shieldBurn: { label: "シールド焼却（相手のシールドを○枚墓地に置く・ブレイクではない）", n: true, text: n => `相手の《シールド》を${n > 1 ? n + "枚" : "1枚"}墓地に置く（ブレイクではないので、S・トリガーは使えない）` },
  shieldSend: { label: "シールド送り（相手のモンスター1体を持ち主のシールドに置く）", target: "opp", text: () => `相手のモンスター1体を持ち主の《シールド》に置く（シールドデッキでなければ墓地へ）` },
  tapMon:     { label: "相手のモンスター1体をタップする", target: "opp", text: () => `相手のモンスター1体を《タップ》する` },
  tapAll:     { label: "相手のモンスターをすべてタップする", text: () => `相手のモンスターをすべて《タップ》する` },
  untapMon:   { label: "自分のモンスター1体をアンタップする", target: "mine", text: () => `自分のモンスター1体をアンタップする` },
  untapAll:   { label: "自分のモンスターをすべてアンタップする", text: () => `自分のモンスターをすべてアンタップする` },
  strigLock:  { label: "トリガー封じ（このターン、相手はS・トリガーを使えない）", text: () => `このターン、相手は《S・トリガー》を使えない` },
  brkLock:    { label: "ブレイク封鎖（次の相手のターンの終わりまで、1回に1枚までしかブレイクされない）", text: () => `次の相手のターンの終わりまで、自分の《シールド》は1回に1枚までしかブレイクされない` },
  dmg:        { label: "相手にダメージ", n: true, text: n => `相手に${n}ダメージ` },
  draw:       { label: "カードを引く", n: true, text: n => `カードを${n}枚引く` },
  oppDeckDraw:{ label: "相手の山札からカードを引く", n: true, text: n => `相手の山札の上からカードを${n}枚引く（引いたカードは自分のものになる）` },
  discard:    { label: "相手の手札を捨てさせる", n: true, text: n => `相手の手札をランダムに${n}枚捨てさせる` },
  discardPeek:{ label: "相手の手札を見て、えらんで捨てさせる（ピーピングハンデス）", n: true, target: "oppHand", each: true, text: n => `相手の手札を見て、その中から${n}枚えらんで捨てさせる` },
  destroy:    { label: "相手のモンスター1体を破壊", target: "opp", text: () => `相手のモンスター1体を破壊` },
  destroyOwn: { label: "自分のモンスター1体を破壊（デメリット）", target: "mine", text: () => `自分のモンスター1体を破壊` },
  destroyThis: { label: "このモンスターを破壊（デメリット）", mon: true, text: () => `このモンスターを破壊` },
  giveThis: { label: "このモンスターを相手の場に移す（デメリット）", mon: true, text: () => `このモンスターを相手の場に移す（相手の場がいっぱいなら破壊）` },
  destroyOwnAll: { label: "自分のモンスターをすべて破壊（デメリット）", text: () => `自分のモンスターをすべて破壊` },
  destroySt:  { label: "相手の魔法・罠を1枚えらんで破壊", target: "szOpp", n: true, each: true, text: n => `相手の魔法・罠を${n}枚えらんで破壊` },
  destroyStRand: { label: "相手の魔法・罠をランダムに破壊", n: true, text: n => `相手の魔法・罠をランダムに${n}枚破壊` },
  destroyStAll: { label: "相手の魔法・罠をすべて破壊", text: () => `相手の魔法・罠をすべて破壊` },
  destroyField: { label: "フィールド魔法を破壊", text: () => `場のフィールド魔法を破壊` },
  destroyAll: { label: "相手のモンスターを全部破壊", text: () => `相手のモンスターをすべて破壊` },
  bounce:     { label: "相手のモンスターを手札に戻す（バウンス）", target: "opp", text: () => `相手のモンスター1体を持ち主の手札に戻す` },
  bounceAll:  { label: "相手のモンスターを全部手札に戻す", text: () => `相手のモンスターをすべて持ち主の手札に戻す` },
  stealMon:   { label: "相手のモンスターのコントロールをうばう（ずっと）", target: "opp", text: () => `相手のモンスター1体のコントロールをうばい、自分の場に出す` },
  stealMonTmp:{ label: "相手のモンスターのコントロールをうばう（このターンだけ）", target: "opp", text: () => `このターンの間、相手のモンスター1体のコントロールをうばう（ターンのおわりに持ち主の場に戻る）` },
  summonNamed:{ label: "名前を指定したモンスターを自分の場に出す（トークンなど）", n: true, name: true, need: true, text: (n, into) => `「${into || "？"}」を${n > 1 ? n + "体" : ""}自分の場に出す` },
  searchMon:  { label: "山札からモンスターを手札に加える", n: true, target: "deckType", each: true, text: n => `山札からモンスターを${n > 1 ? n + "枚" : "1枚"}えらんで手札に加える` },
  searchMagic:{ label: "山札から魔法を手札に加える", n: true, target: "deckType", each: true, text: n => `山札から魔法を${n > 1 ? n + "枚" : "1枚"}えらんで手札に加える` },
  searchTrap: { label: "山札から罠を手札に加える", n: true, target: "deckType", each: true, text: n => `山札から罠を${n > 1 ? n + "枚" : "1枚"}えらんで手札に加える` },
  scry:       { label: "山札の上を見て、1枚を一番上に・のこりを一番下に置く", n: true, target: "deckTop", text: n => `山札の上から${n || 3}枚を見て、1枚を山札の一番上に、のこりを山札の一番下に置く` },
  atkZero:    { label: "相手のモンスターのATKを0にする", target: "opp", text: () => `相手のモンスター1体のATKを0にする` },
  atkSet:     { label: "モンスターのATKを○にする", n: true, target: "opp", text: n => `相手のモンスター1体のATKを${n}にする` },
  atkSetAll:  { label: "相手のモンスター全部のATKを○にする", n: true, text: n => `相手のモンスターすべてのATKを${n}にする` },
  atkSwap:    { label: "このモンスターと相手のモンスターのATKを入れかえる", target: "opp", mon: true, text: () => `このモンスターと相手のモンスター1体のATKを入れかえる` },
  atkReset:   { label: "モンスターのATKを元の数字に戻す", target: "any", text: () => `場のモンスター1体のATKを、カードに書いてある数字に戻す（効果でのアップ・ダウンをなくす）` },
  banishMon:  { label: "相手のモンスターを除外する", target: "opp", text: () => `相手のモンスター1体を除外する（墓地に行かない）` },
  banishGrave:{ label: "相手の墓地のカードを除外する", n: true, target: "oppGrave", each: true, text: n => `相手の墓地のカードを${n > 1 ? n + "枚" : "1枚"}えらんで除外する` },
  banishGraveAll:{ label: "相手の墓地をすべて除外する", text: () => `相手の墓地のカードをすべて除外する` },
  destroyOthers: { label: "このカード以外の、お互いの場のカードをすべて破壊", text: () => `このカード以外の、お互いの場のカードをすべて破壊` },
  selfAtk:    { label: "このモンスターのATKアップ", n: true, mon: true, text: n => `このモンスターのATK+${n}` },
  selfAtkDown: { label: "このモンスターのATKダウン", n: true, mon: true, text: n => `このモンスターのATK−${n}` },
  myAtkDown:  { label: "自分のモンスター1体のATKダウン", n: true, target: "mine", text: n => `自分のモンスター1体のATK−${n}` },
  myAtkDownAll: { label: "自分のモンスターすべてのATKダウン", n: true, text: n => `自分のモンスターすべてのATK−${n}` },
  moveEquips: { label: "装備を別のモンスターに付けかえる", mon: true, target: "any", text: () => `このモンスターの装備（このカード以外）をすべて、ほかのモンスター1体（相手のでもOK）に付けかえる` },
  equipsToHand: { label: "ほかの装備を手札に戻す", mon: true, text: () => `いっしょに付いていたほかの装備を、持ち主の手札に戻す` },
  blast:      { label: "自爆（装備の枚数×○以下を全部破壊）", n: true, mon: true, text: n => `付いていた装備の枚数×${n}以下のATKのモンスターをすべて破壊し、破壊したうち一番低いATKぶんのダメージを相手に与える` },
  charm:      { label: "相手のモンスター1体を魅了（攻撃できなくする）", target: "opp", mon: true, text: () => `相手のモンスター1体を魅了する（このカードが場にある間、そのモンスターは攻撃できない）` },
  atkUp:      { label: "自分のモンスターのATKアップ", n: true, target: "mine", text: n => `自分のモンスター1体のATK+${n}` },
  block:      { label: "ブロックを得る（次の自分のターンまでダメージを肩代わり）", n: true, text: n => `ブロックを${n}得る` },
  vuln:       { label: "相手を弱体にする（受けるダメージ1.5倍・○ターン）", n: true, text: n => `相手を弱体${n}にする` },
  weak:       { label: "相手を脱力にする（与えるダメージ0.75倍・○ターン）", n: true, text: n => `相手を脱力${n}にする` },
  weakAll:    { label: "相手と相手のモンスター全部を脱力にする", n: true, text: n => `相手と相手のモンスターすべてを脱力${n}にする` },
  str:        { label: "筋力を得る（与えるダメージ+○）", n: true, text: n => `筋力${n}を得る` },
  strTemp:    { label: "このターンだけ筋力を得る", n: true, text: n => `このターン、筋力${n}を得る` },
  dex:        { label: "敏捷を得る（得るブロック+○）", n: true, text: n => `敏捷${n}を得る` },
  dexTemp:    { label: "このターンだけ敏捷を得る", n: true, text: n => `このターン、敏捷${n}を得る` },
  intang:     { label: "霊体を得る（受けるダメージが1になる・○ターン）", n: true, text: n => `霊体${n}を得る` },
  oppStr:     { label: "相手が筋力を得る", n: true, text: n => `相手は筋力${n}を得る` },
  oppStrDown: { label: "相手の筋力を下げる（相手の次のターンの終わりまで）", n: true, text: n => `相手の次のターンの終わりまで、相手は筋力${n}を失う` },
  loseLp:     { label: "自分のLPを失う", n: true, text: n => `自分のLPを${n}失う` },
  oppHeal:    { label: "相手のLPを回復（デメリット）", n: true, text: n => `相手のLPを${n}回復する` },
  lpSwap:     { label: "自分と相手のLPを入れかえる", text: () => `自分と相手のLPを入れかえる` },
  selfDisc:      { label: "自分の手札をえらんで捨てる（デメリット）", n: true, target: "hand", each: true, text: n => `自分の手札を${n}枚えらんで捨てる` },
  selfDiscRand:  { label: "自分の手札をランダムに捨てる（デメリット）", n: true, text: n => `自分の手札をランダムに${n}枚捨てる` },
  selfDiscAll:   { label: "自分の手札をすべて捨てる（デメリット）", text: () => `自分の手札をすべて捨てる` },
  exhaustHand:   { label: "手札をえらんで廃棄", n: true, target: "hand", each: true, text: n => `手札を${n}枚えらんで廃棄する` },
  exhaustRand:   { label: "手札をランダムに廃棄", n: true, text: n => `手札をランダムに${n}枚廃棄する` },
  exhaustAll:    { label: "手札をすべて廃棄", text: () => `手札をすべて廃棄する` },
  exhaustNonAtk: { label: "手札のアタック以外をすべて廃棄", text: () => `手札のアタック以外をすべて廃棄する` },
  graveToTop:    { label: "墓地のカードを山札の一番上に置く", n: true, target: "graveAny", each: true, text: n => `墓地のカードを${n}枚えらんで山札の一番上に置く` },
  playTop:       { label: "山札の一番上のカードをプレイ", n: true, text: n => `山札の一番上のカードを${n > 1 ? n + "枚" : ""}プレイする` },
  playTopEx:     { label: "山札の一番上のカードをプレイして廃棄", n: true, text: n => `山札の一番上のカードを${n > 1 ? n + "枚" : ""}プレイし、それを廃棄する` },
  noDraw:        { label: "このターン、もうカードを引けない", text: () => `このターン、これ以上カードを引けない` },
  drawUntil:     { label: "アタック以外を引くまで引く", text: () => `アタック以外のカードを引くまで、カードを引く` },
  barricade:  { label: "ブロックがターンのはじめに消えなくなる", text: () => `ブロックが自分のターンのはじめに消えなくなる` },
  plate:      { label: "プレートを得る（ターンのおわりにその分ブロック）", n: true, text: n => `プレート${n}を得る（自分のターンのおわりにブロック${n}を得る。LPを失うたび20減る）` },
  corrupt:    { label: "スキルのコストが0になり、使うと廃棄される", text: () => `スキルのコストが0になる。スキルを使うたび、それを廃棄する` },
  vulnBonus:  { label: "弱体の相手に与えるダメージがさらに○%ふえる", n: true, text: n => `弱体の相手に与えるダメージがさらに${n}%ふえる` },
  firstBlock2:{ label: "毎ターン最初にカードで得るブロックが2倍", text: () => `毎ターン、最初にカードで得るブロックが2倍になる` },
  rageNow:    { label: "このターン、アタックを使うたびブロックを得る", n: true, text: n => `このターン、アタックを使うたびブロックを${n}得る` },
  thornsNow:  { label: "次の自分のターンまで、攻撃されるたび反撃", n: true, text: n => `次の自分のターンのはじめまで、モンスターに攻撃されるたび、そのモンスターに${n}ダメージ` },
  absorbKill: { label: "バトルで倒した相手を、このモンスターの質量にする", text: () => `バトルで倒した相手のモンスターを、このモンスターの質量として取りこむ` },
  synth:      { label: "合成（手札のカードの効果を、場のモンスターに付ける）", text: () => `手札を1枚えらび、場のモンスター1体にそのカードの効果を付ける（効果1つにつき、墓地のカード1枚を質量として重ねる）` },
  synthHand:  { label: "（合成：手札をえらぶ）", target: "hand", text: () => `効果を付けたい手札のカードをえらぶ` },
  synthTo:    { label: "（合成：付けるモンスターをえらぶ）", target: "any", text: () => `効果を付ける場のモンスターをえらぶ` },
  graveShuf:  { label: "自分の墓地をすべて山札に戻してシャッフル", text: () => `自分の墓地のカードをすべて山札に戻してシャッフルする` },
  graveShufOpp:  { label: "相手の墓地をすべて山札に戻してシャッフル", text: () => `相手の墓地のカードをすべて山札に戻してシャッフルする` },
  graveShufBoth: { label: "お互いの墓地をすべて山札に戻してシャッフル", text: () => `お互いの墓地のカードをすべて山札に戻してシャッフルする` },
  pctDmg:     { label: "相手のLPを○%削る（割合ダメージ）", n: true, text: n => `相手に、相手のLPの${pctWord(n)}のダメージを与える` },
  loseAb:     { label: "モンスターの能力を消す", target: "any", text: (n, nm, m) => labText(m) },
  mill:       { label: "自分の山札の上から○枚を墓地へ", n: true, text: n => `自分の山札の上から${n}枚を墓地に送る` },
  millBoth:   { label: "お互いの山札の上から○枚を墓地へ", n: true, text: n => `お互いの山札の上から${n || 1}枚を墓地に送る` },
  graveHand:  { label: "墓地のカードをえらんで手札に戻す（どのカードでも）", target: "graveAny", text: () => `自分の墓地のカード1枚を手札に戻す` },
  matCopy:    { label: "分裂：場のモンスターの質量1枚をコピーして自分の場に出す", target: "any", text: () => `場のモンスター1体をえらび、その質量1枚をコピーして自分の場に出す` },
  matOut:     { label: "増殖：このモンスターの質量をできるだけ場に出す（出せない分は墓地へ）", mon: true, text: () => `このモンスターの下の質量をできるだけ自分の場に出す（出せなかった分は墓地へ）` },
  stealGrave: { label: "相手の墓地の一番上のカードを自分の墓地へ移す", n: true, text: n => `相手の墓地のカード${n || 1}枚を自分の墓地に移す` },
  fieldOut:   { label: "このフィールドの質量の半分（切り捨て）を、このカードのコピーとして場に出す", text: () => `このカードの質量の半分（切り捨て）を、このカードのコピーとして自分の魔法・罠ゾーンの1枠にストックする（コピーの数だけ効果が出る）` },
  skipTurn:   { label: "このターンの残りを飛ばす", text: () => `このターンの残りを飛ばす` },
  extraTurn:  { label: "追加ターン（このターンのあと、もう一度自分のターン）", n: true, text: n => `このターンのあと、もう${n > 1 ? n + "回" : "1回"}自分のターンをおこなう` },
  dblAtk:     { label: "次に使うアタックをもう1回プレイ", n: true, text: n => `このターン、次に使う${n > 1 ? n + "枚の" : ""}アタックをもう1回プレイする` },
  copyLastAtk:{ label: "直前に使ったアタックのコピーを手札に加える", text: () => `直前に使ったアタックのコピーを1枚手札に加える` },
  graveAtkToHand: { label: "墓地のランダムなアタックを手札に加える", n: true, text: n => `墓地のランダムなアタックを${n}枚手札に加える` },
  playHandAtk:{ label: "手札のランダムなアタックをプレイ", n: true, text: n => `手札のランダムなアタックを${n > 1 ? n + "枚" : "1枚"}プレイする` },
  transformHand: { label: "手札をえらんで変化させる", target: "hand", each: true, n: true, name: true, text: (n, into) => `手札を${n}枚えらんで、${intoText(into)}に変化させる` },
  transformRand: { label: "手札をランダムに変化させる", n: true, name: true, text: (n, into) => `手札をランダムに${n}枚、${intoText(into)}に変化させる` },
  transformAtk:  { label: "手札のアタックをすべて変化させる", name: true, text: (n, into) => `手札のアタックをすべて${intoText(into)}に変化させる` },
  transformAll:  { label: "手札をすべて変化させる", name: true, text: (n, into) => `手札をすべて${intoText(into)}に変化させる` },
  transformSelf: { label: "このカード自身を変化させる", name: true, text: (n, into) => `このカードを${intoText(into)}に変化させる` },
  modAdd:        { label: "カードに効果を追加する", mod: true, target: "hand", text: (n, into, e) => `${modTargetText(e)}に「${grantText(e)}」の効果を追加する` },
  modRep:        { label: "カードの効果を上書きする", mod: true, target: "hand", text: (n, into, e) => `${modTargetText(e)}の効果を「${grantText(e)}」に上書きする` },
  modClear:      { label: "カードの効果をなくす", mod: true, target: "hand", text: (n, into, e) => `${modTargetText(e)}の効果をなくす` },
  modName:       { label: "カードの名前を変える", mod: true, target: "hand", text: (n, into, e) => `${modTargetText(e)}の名前を「${(e && e.nm) || "？"}」に変える` },
  atkMul:        { label: "このモンスターのATKを○倍", n: true, mon: true, text: n => `このモンスターのATKを${n}倍にする` },
  summonSelf:    { label: "このカードを手札から特殊召喚", mon: true, text: () => `このカードを手札から特殊召喚する` },
  thisTopOnly:   { label: "このモンスターは相手の一番ATKが高いモンスターにしか攻撃できない", mon: true, text: () => `このモンスターは相手の場の一番ATKが高いモンスターにしか攻撃できない` },
  thisNoAtk:     { label: "このモンスターは攻撃できない（このターン）", mon: true, text: () => `このモンスターはこのターン攻撃できない` },
  selfNoAtk:     { label: "自分のモンスターは攻撃できない（このターン）", text: () => `このターン、自分のモンスターは攻撃できない` },
  oppNoAtk:      { label: "相手は攻撃できない（相手の次のターンの終わりまで）", text: () => `相手の次のターンの終わりまで、相手のモンスターは攻撃できない` },
  oppNoUse:      { label: "相手は魔法・罠を発動できない（相手の次のターンの終わりまで）", text: () => `相手の次のターンの終わりまで、相手は魔法・罠を発動できない` },
  oppSetNamed:   { label: "名前を指定した魔法・罠を相手の場にセットする", n: true, name: true, need: true, text: (n, into) => `「${into || "？"}」を${n > 1 ? n + "枚" : ""}相手の魔法・罠ゾーンにセットする` },
  oppDraw:       { label: "相手にカードを引かせる", n: true, text: n => `相手はカードを${n}枚引く` },
  oppGenHand:    { label: "名前を指定したカードを相手の手札に加える", n: true, name: true, need: true, text: (n, into) => `「${into || "？"}」を${n}枚相手の手札に加える` },
  oppGenDeck:    { label: "名前を指定したカードを相手の山札に混ぜる", n: true, name: true, need: true, text: (n, into) => `「${into || "？"}」を${n}枚相手の山札に混ぜる` },
  oppSummon:     { label: "名前を指定したモンスターを相手の場に出す", n: true, name: true, need: true, text: (n, into) => `「${into || "？"}」を${n > 1 ? n + "体" : ""}相手の場に出す` },
  genNamed:      { label: "名前を指定したカードを手札に加える", n: true, name: true, need: true, text: (n, into) => `「${into || "？"}」を${n}枚手札に加える` },
  autoPlay:      { label: "名前に○が入ったカードを引くたび自動で使う", name: true, need: true, text: (n, into) => `これから、名前に「${into || "？"}」が入ったカードを引くたび、それを自動で使う（ねらいはランダム）` },
  tagSearch:     { label: "山札からタグのカードを手札に加える", n: true, name: true, need: true, tag: true, target: "tagPick", each: true, text: (n, t) => `山札からタグ「${t || "？"}」のカードを${n}枚えらんで手札に加える` },
  tagGraveHand:  { label: "墓地からタグのカードを手札に加える", n: true, name: true, need: true, tag: true, target: "tagPick", each: true, text: (n, t) => `墓地からタグ「${t || "？"}」のカードを${n}枚えらんで手札に加える` },
  tagSummonHand: { label: "手札からタグのモンスターを場に出す", name: true, need: true, tag: true, target: "tagPick", text: (n, t) => `手札からタグ「${t || "？"}」のモンスター1体を自分の場に出す` },
  tagSummonDeck: { label: "山札からタグのモンスターを場に出す", name: true, need: true, tag: true, target: "tagPick", text: (n, t) => `山札からタグ「${t || "？"}」のモンスター1体を自分の場に出す` },
  fusion:        { label: "融合召喚する", target: "tagPick", text: () => `手札・場から素材のモンスターを墓地へ送り、EXデッキの融合モンスター1体を融合召喚する` },
  exSummon:      { label: "EXデッキのモンスターを場に出す", target: "tagPick", text: () => `EXデッキのモンスター1体を自分の場に出す` },
  tagSummonEx:   { label: "EXデッキからタグのモンスターを場に出す", name: true, need: true, tag: true, target: "tagPick", text: (n, t) => `EXデッキからタグ「${t || "？"}」のモンスター1体を自分の場に出す` },
  tagSummonGrave:{ label: "墓地からタグのモンスターを場に出す", name: true, need: true, tag: true, target: "tagPick", text: (n, t) => `墓地からタグ「${t || "？"}」のモンスター1体を自分の場に出す` },
  tagGen:        { label: "タグのついたランダムなカードを手札に加える", n: true, name: true, need: true, tag: true, text: (n, t) => `タグ「${t || "？"}」のついたランダムなカードを${n}枚手札に加える` },
  copyHand:   { label: "このカードのコピーを手札に加える", text: () => `このカードのコピーを1枚手札に加える` },
  copyDeck:   { label: "このカードのコピーを山札に混ぜる", text: () => `このカードのコピーを1枚山札に混ぜる` },
  genAttack:  { label: "ランダムなアタックを手札に加える", n: true, text: n => `ランダムなアタックを${n}枚手札に加える` },
  genAttack0: { label: "ランダムなアタックを手札に加える（このターンはコスト0）", n: true, text: n => `ランダムなアタックを${n}枚手札に加える（このターンはコスト0で使える）` },
  genSkill:   { label: "ランダムなスキルを手札に加える", n: true, text: n => `ランダムなスキルを${n}枚手札に加える` },
  genPower:   { label: "ランダムなパワーを手札に加える", n: true, text: n => `ランダムなパワーを${n}枚手札に加える` },
  bash:       { label: "相手にダメージ＋弱体2", n: true, text: n => `相手に${n}ダメージを与え、弱体2にする` },
  dmgRand:    { label: "ランダムな敵に○ダメージ（相手か相手のモンスター）", n: true, text: n => `ランダムな敵（相手か相手のモンスター）に${n}ダメージ` },
  dmgAll:     { label: "相手と相手のモンスター全部に○ダメージ", n: true, text: n => `相手と相手のモンスターすべてに${n}ダメージ` },
  copyGrave:  { label: "このカードのコピーを墓地に加える", text: () => `このカードのコピーを1枚墓地に加える` },
  freeAttack: { label: "次に使うアタックのコストを0にする", text: () => `次に使うアタックのコストを0にする` },
  freeSkill:  { label: "次に使うスキルのコストを0にする", text: () => `次に使うスキルのコストを0にする` },
  freePower:  { label: "次に使うパワーのコストを0にする", text: () => `次に使うパワーのコストを0にする` },
  draft:      { label: "スパイアのカードを○枚から1枚えらんで墓地に加える", n: true, target: "draft", text: n => `ランダムなスパイア風カード${n}枚から1枚えらんで墓地に加える` },
  atkAll:     { label: "自分のモンスター全部のATKアップ", n: true, text: n => `自分のモンスターすべてのATK+${n}` },
  charmAll:   { label: "相手のモンスター全部を魅了（攻撃できなくする）", mon: true, text: () => `相手のモンスターすべてを魅了する（このカードが場にある間、攻撃できない）` },
  vulnAll:    { label: "相手と相手のモンスター全部を弱体にする", n: true, text: n => `相手と相手のモンスターすべてを弱体${n}にする` },
  atkDownAll: { label: "相手のモンスター全部のATKダウン", n: true, text: n => `相手のモンスターすべてのATK−${n}` },
  atkDown:    { label: "相手のモンスターのATKダウン", n: true, target: "opp", text: n => `相手のモンスター1体のATK−${n}` },
  atkDownTmp: { label: "相手のモンスターのATKダウン（このターンだけ）", n: true, target: "opp", text: n => `このターンの間、相手のモンスター1体のATK−${n}` },
  atkDownTmpAll: { label: "相手のモンスター全部のATKダウン（このターンだけ）", n: true, text: n => `このターンの間、相手のモンスターすべてのATK−${n}` },
  revive:     { label: "墓地から手札に戻す", target: "grave", text: () => `墓地のモンスター1体を手札に戻す` },
  reborn:     { label: "墓地から場に出す", target: "grave", text: () => `墓地のモンスター1体を自分の場に出す` },
  cancel:     { label: "発動・召喚を無効（打ち消し）", chain: true, text: () => `魔法・罠の発動かモンスターの召喚を無効にする（打ち消し）` },
  reflectFx:  { label: "効果を跳ね返す（相手の魔法・罠を打ち消し、その効果を自分が使う）", chain: true, text: () => `相手が発動した魔法・罠を打ち消し、その効果を自分が使ったことにする（跳ね返す）` },
  reflectDmg: { label: "ダメージを跳ね返す（このターン、自分が受けるダメージを相手が受ける）", text: () => `このターン、自分が受けるダメージを相手に跳ね返す` },
  negate:     { label: "攻撃を無効にする（罠）", trap: true, text: () => `相手の攻撃を無効にする` },
  atkDownAtk: { label: "攻撃してきたモンスターのATKダウン", n: true, trap: true, text: n => `攻撃してきたモンスターのATK−${n}` },
  dmgAtkAtk:  { label: "攻撃してきたモンスターのATKぶんのダメージを相手に与える（罠）", trap: true, text: () => `攻撃してきたモンスターのATKぶんのダメージを相手に与える` },
  // 破壊輪など: この効果で場から除去したモンスターのATK（除去したときのATK。何体かいれば合計）ぶんのダメージ
  dmgRmAtk:     { label: "除去したモンスターのATKぶんのダメージを相手に与える", text: () => `除去したモンスターのATKぶんのダメージを相手に与える` },
  dmgRmAtkMe:   { label: "除去したモンスターのATKぶんのダメージを自分が受ける", text: () => `除去したモンスターのATKぶんのダメージを自分が受ける` },
  dmgRmAtkBoth: { label: "除去したモンスターのATKぶんのダメージをお互いが受ける", text: () => `除去したモンスターのATKぶんのダメージをお互いが受ける` },
  killAtk:    { label: "攻撃モンスターを破壊（罠）", trap: true, text: () => `攻撃してきたモンスターを破壊` },
  manaNow:    { label: "マナを回復（このターン）", n: true, text: n => `マナを${n}回復する` },
  manaMax:    { label: "最大マナを増やす", n: true, text: n => `最大マナを${n}増やす` },
  manaDrain:  { label: "相手のマナを減らす", n: true, text: n => `相手のマナを${n}減らす` },
  selfMana:   { label: "このカードをマナゾーンに置く", text: () => `このカードをマナゾーンに置く` },
  manaSummon: { label: "マナゾーンからモンスターを場に出す", name: true, tag: true, target: "tagPick", ph: "タグ（空ならどのモンスターでも）", text: (n, t) => `自分のマナゾーンから${t ? `タグ「${t}」の` : ""}モンスター1体を自分の場に出す` },
  manaBoost:  { label: "山札の上から○枚をマナゾーンに置く（マナ加速）", n: true, text: n => `山札の上から${n}枚をマナゾーンに置く` },
  manaHand:   { label: "手札を1枚マナゾーンに置く", target: "hand", text: () => `手札を1枚えらんでマナゾーンに置く` },
  manaGrave:  { label: "墓地のカードを○枚マナゾーンに置く", n: true, text: n => `自分の墓地のカードを${n}枚マナゾーンに置く（新しいものから）` },
  manaBreak:  { label: "相手のマナゾーンのカードを○枚墓地へ（マナ破壊）", n: true, text: n => `相手のマナゾーンのカードをランダムに${n}枚墓地へ置く` },
  manaBack:   { label: "自分のマナゾーンのカードを○枚手札に戻す（マナ回収）", n: true, text: n => `自分のマナゾーンのカードを${n}枚手札に戻す（コストが大きいものから）` },
  removeBoard:{ label: "場のカードを1枚えらんで除去（モンスター・魔法・罠・フィールド）", target: "board", text: (n, _, m) => `${RB_SIDE[m && m.rside] || RB_SIDE.op}の場のカード1枚をえらんで${RB_MODE[m && m.rm] || RB_MODE.destroy}` },
  ctrAdd:     { label: "カウンターを乗せる", n: true, ctr: true, text: (n, _, m) => m && m.ctr === CTR_ALL ? `${ctrWhereText(m)}に乗っているカウンターを、種類ごとに${n}個ずつ増やす（増殖）` : `${ctrWhereText(m)}に${ctrName(m && m.ctr)}を${n}個乗せる` },
  ctrDel:     { label: "カウンターを取り除く", n: true, ctr: true, text: (n, _, m) => m && m.ctr === CTR_ALL ? `${ctrWhereText(m)}に乗っているカウンターを、種類ごとに${n}個ずつ取り除く` : `${ctrWhereText(m)}の${ctrName(m && m.ctr)}を${n}個取り除く` },
  dblNext:    { label: "次に使う○をもう1回使う（種類・名前でしぼれる・このターン）", n: true, text: (n, nm, m) => `このターン、次に使う${usedPfText(m || {})}${n > 1 ? `${n}枚` : ""}はもう1回発動する` },
  freeNext:   { label: "次に使う○のコストを0にする（種類・名前でしぼれる）", n: true, text: (n, nm, m) => `次に使う${usedPfText(m || {})}${n > 1 ? `${n}枚` : ""}のコストを0にする` },
  drawTo:     { label: "手札が○枚になるまで引く", n: true, text: n => `手札が${n}枚になるまでカードを引く` },
  copyPick:   { label: "手札を1枚えらんで、コピーを手札に加える（いま／次のターンのはじめ）", n: true, target: "hand", text: (n, nm, m) => `手札を1枚えらび、${m && m.cpw === "next" ? "次の自分のターンのはじめに" : ""}そのコピーを${n}枚手札に加える` },
  setCost:    { label: "カードのコストを○にする（手札・山札／えらぶ・しぼる・すべて／決まった数・ランダム）", n: true, target: "hand", text: (n, nm, m) => costSetText(n, m || {}) },
  seal:       { label: "相手のモンスターに封印をつける（同じタグのモンスターを出されるまで、ないものとして扱う）", n: true, target: "opp", text: n => `相手のモンスター1体に《封印》を${n}つつける（自分の山札の上から${n}枚を裏向きで重ねる）` },
  dieWin:     { label: "サイコロの当たりの目を増やす（場にいる間）", name: true, ph: "サイコロを振るカードの名前（空なら自分のカードすべて）", text: (n, nm, m) => `${nm ? `「${nm}」` : "自分のカード"}のサイコロで${(m && m.wl) || 1}${m && m.wh && m.wh !== m.wl ? `〜${m.wh}` : ""}が出たときも、当たりになる` },
  giveAttr:   { label: "属性を付与する・変える", target: "any", text: (n, nm, m) => { const w = GAT_W[m && m.aw] ? m.aw : "opp1", a = (m && m.ga) || "火"; return m && m.gm === "set" ? `${GAT_W[w]}の属性を${a}にする` : `${GAT_W[w]}に${a}属性を加える`; } },
  giveAb:     { label: "モンスターに能力を付与する（成長・2回攻撃・ブロッカーなど）", target: "any", text: (n, nm, m) => gabText(m) },
  noLoseTurn: { label: "このターン、自分はゲームに負けない", text: () => `このターン、自分はゲームに負けない（LPが0になっても、山札がなくなっても）` },
  noLoseWhile: { label: "このカードが場にいる限り、自分はゲームに負けない", text: () => `このカードが場にいる限り、自分はゲームに負けない（LPが0になっても、山札がなくなっても）` },
  win:        { label: "ゲームに勝利する", text: () => `ゲームに勝利する` }
};
const CONDS = {
  none:  { label: "条件なし", text: () => "" },
  lp:    { label: "自分のLPが○以下", n: true, text: n => `自分のLPが${n}以下なら、` },
  grave: { label: "自分の墓地が○枚以上", n: true, text: n => `自分の墓地が${n}枚以上なら、` },
  hand:  { label: "手札にこのカードが○枚", n: true, text: n => `手札にこのカードが${n}枚そろっていたら、` }
};
const EQ_AB = { none: "なし", twice: "1ターンに2回攻撃できる", direct: "相手の場にモンスターがいても直接攻撃できる", guard: "戦闘では破壊されない" };
// abilities: stuck on a monster (its own, or given by an equip). only: "mon" = monster cards only, "eq" = equip cards only.
// self: the text is about this card itself, not "the monster"
// kw: キーワード名（カードには《速攻》のように短く出て、詳細でタップすると KW_DESC の説明が出る）
const ABS = {
  twice:      { label: "1ターンに2回攻撃できる", kw: "2回攻撃" },
  haste:      { label: "速攻（出たターンから攻撃できる）", kw: "速攻" },
  rush:       { label: "突進（出たターンから、相手のモンスターにだけ攻撃できる。シールドデッキのアンタップのモンスターにも攻撃できる）", kw: "突進" },
  first:      { label: "先制攻撃（バトルで相手を倒せるなら、先に倒して自分は破壊されない）", kw: "先制攻撃" },
  direct:     { label: "相手の場にモンスターがいても直接攻撃できる", kw: "直接攻撃" },
  guard:      { label: "戦闘では破壊されない", kw: "戦闘耐性" },
  noEffect:   { label: "効果では破壊されない", kw: "効果耐性" },
  noAttack:   { label: "攻撃できない", kw: "攻撃不可" },
  atkAttr:    { label: "○属性のモンスターにしか攻撃できない", name: true, ph: "属性の名前（例: 水）", text: (n, nm) => `相手の${String(nm || "？").replace(/属性$/, "")}属性のモンスターにしか攻撃できない` },
  topOnly:    { label: "相手の一番ATKが高いモンスターにしか攻撃できない（デメリット）", kw: "強者狙い", text: () => `相手の場の一番ATKが高いモンスターにしか攻撃できない` },
  taunt:      { label: "相手に狙われる（ほかのモンスターは攻撃・効果の対象にされない）", kw: "挑発" },
  dmgCut:     { label: "戦闘で受けるダメージを減らす", n: 300, kw: "鉄壁", kwx: n => `（${n}）`, text: n => `戦闘で受けるダメージが${n}減る` },
  pierce:     { label: "貫通（戦闘で倒したとき、ATKの差ではなくATKぶん全部のダメージ）", kw: "貫通" },
  lifelink:   { label: "吸収（戦闘で相手に与えたダメージぶん、自分のLPを回復）", kw: "吸収" },
  reflect:    { label: "反射（このモンスターの戦闘で自分が受けたダメージを、相手にも与える）", kw: "反射" },
  shield:     { label: "聖なる盾（1回だけ、破壊されるのを防ぐ）", kw: "聖なる盾" },
  flying:     { label: "飛行（飛行・対空にしか攻撃されない。相手に飛行・対空がいなければ直接攻撃できる）", kw: "飛行" },
  reach:      { label: "対空（飛行のモンスターにも攻撃できる）", kw: "対空" },
  stealth:    { label: "隠密（自分から攻撃するまで、相手の攻撃・効果の対象にならない）", kw: "隠密" },
  reborn:     { label: "復活（1回だけ、破壊されてもATK半分で同じ場所に戻ってくる）", kw: "復活" },
  evoAtk:     { label: "成長：攻撃を○回したら、そのターンのおわりに指定したカードに変化", only: "mon", n: 3, name: true, ph: "変化先のカード名", kw: "成長", kwx: (n, nm) => `（攻撃${n}回→「${nm || "？"}」）` },
  evoTurn:    { label: "成長：自分のターンのはじめを○回むかえたら、指定したカードに変化", only: "mon", n: 2, name: true, ph: "変化先のカード名", kw: "成長", kwx: (n, nm) => `（${n}ターン→「${nm || "？"}」）` },
  substitute: { label: "破壊されるとき、かわりにほかの装備を1枚墓地へ", only: "eq", self: true, text: () => `装備したモンスターが破壊されるとき、かわりにほかの装備1枚を墓地へ送る` },
  negateOnce: { label: "1回だけ、相手の発動・召喚を打ち消せる", only: "eq", self: true, text: () => `1回だけ、相手の魔法・罠の発動かモンスターの召喚を打ち消せる` },
  double:     { label: "左どなりの装備の効果を2倍にする", only: "eq", self: true, text: () => `このカードの左どなりの装備の効果は2倍になる` },
  bane:       { label: "必殺（戦闘したモンスターを、ATKに関係なく破壊する）", kw: "必殺" },
  bayB:       { label: "モンスターをマナにする（自分の場の攻撃していないモンスター1体を1マナとして、コストの支払いに使える。使ったモンスターはこのターン攻撃できない）", only: "mon", kw: "マナ化" },
  breaker:    { label: "ブレイカー（シールドデッキの相手に直接攻撃したとき、シールドを○枚ブレイクする。2ならW・ブレイカー）", only: "mon", n: 2, kw: "ブレイカー", kwf: n => brkName(n), kwx: n => brkName(n) === "ブレイカー" ? `（${n}枚）` : "" },
  blocker:    { label: "ブロッカー（相手が攻撃してきたとき、代わりに攻撃を受けられる・1ターンに1回）", only: "mon", kw: "ブロッカー" },
  exLife:     { label: "EXライフ（出たとき、山札の上から1枚をこのモンスターのシールドにする。場を離れるとき、かわりにそのシールドを墓地へ）", only: "mon", kw: "EXライフ" },
  noBreak:    { label: "シールドをブレイクできない（シールドデッキの相手に直接攻撃しても、シールドは減らない）", only: "mon", kw: "ブレイクできない" },
  burnBrk:    { label: "シールド焼却（直接攻撃したとき、シールドをブレイクするかわりに墓地へ。S・トリガーは使えない）", only: "mon", kw: "シールド焼却" },
  saver:      { label: "シールド・セイバー（自分のシールドがブレイクされるとき、かわりにこのモンスターが破壊される）", only: "mon", kw: "シールド・セイバー" },
  vigil:      { label: "警戒（攻撃してもタップしない）", only: "mon", kw: "警戒" },
  unblock:    { label: "ブロックされない（相手のブロッカーに止められない）", only: "mon", kw: "ブロックされない" },
  justDiver:  { label: "ジャストダイバー（出てから次の自分のターンまで、攻撃も効果の対象もされない）", only: "mon", kw: "ジャストダイバー" },
  ward:       { label: "護法（相手がこのモンスターを効果の対象にするとき、LPを払わないと効果が消える）", only: "mon", n: 200, kw: "護法", kwx: n => `（LP${n}）` },
  evolve:     { label: "エボルヴ（エボルヴポイントを使って、ATKアップ＋そのターン相手のモンスターに攻撃できる）", only: "mon", n: 200, kw: "エボルヴ", kwx: n => `（ATK+${n}）` },
  sbAtk:      { label: "スペルブースト（手札にある間、魔法を使うたびに、出たときのATKが上がる）", only: "mon", n: 100, kw: "スペルブースト", kwx: n => `（ATK+${n}）` },
  sympathy:   { label: "シンパシー：○○1枚につき、召喚するコストが下がる（コストデッキ用）", only: "mon", n: 1, name: true, ph: "タグか名前に入る文字（空ならぜんぶ）", kw: "シンパシー",
    sel: [["where", "どこの", [["field", "自分の場"], ["grave", "自分の墓地"], ["hand", "自分の手札"], ["oppField", "相手の場"], ["both", "お互いの場"]]], ["what", "なにを", [["monster", "モンスター"], ["magic", "魔法"], ["trap", "罠"], ["equip", "装備"], ["any", "カード（なんでも）"]]]],
    kwx: (n, nm, a) => `（${symWhat(a, nm)}${n > 1 ? `・1${symUnit(a)}につき${n}` : ""}）` },
  unaffected: { label: "相手の効果を受けない（相手のカードの効果の対象にならず、全体への効果も受けない）", kw: "効果を受けない" },
  noNegSummon:{ label: "召喚を打ち消されない（このカードの召喚・特殊召喚は無効にされない）", only: "mon", kw: "召喚を打ち消されない" },
  leaveMorph: { label: "変身：場を離れるとき、かわりに指定したカードに変身して場に残る", only: "mon", name: true, ph: "変身先のカード名", kw: "変身", kwx: (n, nm) => `（→「${nm || "？"}」）` },
  eqBonus:    { label: "特定の名前の装備を付けているとATKアップ", only: "mon", self: true, n: 300, name: true, text: (n, nm) => `名前に「${nm || "？"}」が入った装備を付けているとき、ATK+${n}` }
};
const KW_DESC = {
  "打ち消されない": "このカードの発動・召喚・特殊召喚は、相手の打ち消し・跳ね返しで無効にされない。相手には打ち消しのチャンスも出ない",
  "召喚を打ち消されない": "このカードの召喚・特殊召喚は、相手の打ち消し（罠・速攻・装備の打ち消し）で無効にされない。相手には召喚に答えるチャンスも出ない",
  "ゲーム開始時に場へ置く": "最初の手札とは別に、デッキから空いている場へコストなしで置く。召喚・発動時の効果は出ない。装備は待機状態、通常魔法・罠はセット状態で置く",
  "場から離れない": "破壊・手札戻し・除外・マナ送りでも場に残り、生贄や召喚素材には使えない。装備先が場を離れた装備は待機状態で場に残る",
  "ツインパクト": "モンスターと魔法の2つの面をもつカード。手札から、モンスターとして出すか、魔法として使うかを選べる。魔法として使ったあとはカードごと墓地へ",
  "土地": "MTG風のマナのカード。発動はできない。マナゾーンに置くと、置いたターンからマナとして使える（多色でもタップしない）。「土地（MTG式）」のルールでは、土地しかマナゾーンに置けない",
  "マナゾーン": "「マナチャージ」「土地」のルールで使う場所。1ターンに1枚、手札のカードを置ける。置いてあるカードの枚数がマナになり、使うときにタップする。カードを使うには、その属性のカードがタップしていないマナに要る。多色のカードはタップして置く",
  "シンクロ": "EXデッキから出すモンスター。自分の場のチューナー1体と、それ以外のモンスター1体以上を墓地へ送り、そのレベルの合計がこのカードのレベルと同じなら、EXデッキから出せる（特殊召喚）",
  "チューナー": "タグ「チューナー」がついたモンスター。シンクロ召喚の素材になる",
  "エクシーズ": "EXデッキから出すモンスター。このカードのランクと同じレベルのモンスターを、自分の場から決まった数だけ重ねて出す（特殊召喚）。重ねたカードは「エクシーズ素材」になり、起動効果のコストで取り除ける。エクシーズモンスターにはレベルがない",
  "属性": "カードの色のようなもの（火・水・自然・光・闇と、みんなが作った属性）。1枚に5つまで。効果の「しぼる」「もし」「1体につき」で使える。デュエマ風の枠は属性の色になる",
  "レベル": "カードの強さの目安（0〜12）。「レベルで生贄の数を決める」なら、5〜6は生贄1体、7以上は2体で召喚する",
  "ガチンコ・ジャッジ": "自分と相手は、山札の一番上のカードを1枚ずつ見せ合い、コストをくらべる。自分のほうがコストが同じか大きければ勝ち。見せたカードはそれぞれ山札の一番下へ。山札がない人は負け",
  "パワーガチンコ・ジャッジ": "自分と相手は、山札の一番上のカードを1枚ずつ見せ合い、ATKをくらべる（モンスター以外はATK0）。自分のほうがATKが同じか大きければ勝ち。見せたカードはそれぞれ山札の一番下へ。山札がない人は負け",
  "封印": "山札の上のカードを裏向きで重ねたもの。封印があるモンスターは、ないものとして扱う（攻撃も、能力も、効果も出ない。攻撃や効果の対象にもならない）。持ち主がそのモンスターと同じタグのモンスターを出すと、封印が1つはがれる（タグがないもの同士でもOK）",
  "エセリアル": "ターンの終わりにこのカードが手札にあると、廃棄される",
  "敏捷": "カードで得るブロックがこの数だけ増える",
  "霊体": "受けるダメージが1になる。自分のターンのはじめに1減る",
  "保留": "ターンの終わりに手札を捨てるとき（スパイアデッキ）、このカードは捨てずに手札に残る",
  "スライ": "このカードが手札から捨てられたとき（効果やコストで）、コストを払わずにこのカードを使う",
  "天賦": "ゲーム開始時と自分のターンのはじめに、このカードが山札にあれば山札の一番上に置く（だから最初の手札に来やすく、毎ターン引ける）",
  "反射": "このモンスターが戦闘して自分がダメージを受けたとき、同じダメージを相手にも与える",
  "必殺": "このモンスターと戦闘した相手のモンスターは、ATKに関係なく破壊される",
  "ブロッカー": "相手のモンスターが攻撃してきたとき、このモンスターが代わりに攻撃を受けられる（1ターンに1回。攻撃されたモンスター自身はできない）",
  "ジャストダイバー": "場に出てから次の自分のターンのはじめまで、相手の攻撃と効果の対象にならない",
  "護法": "相手がこのモンスターを効果の対象にするとき、相手は（ ）のLPを払う。払えないと、その効果は消える",
  "マナ化": "このモンスターが場にいる間、マナが足りないとき、自分の場の攻撃していないモンスター1体につき1マナぶん、コストを払える。払うのに使ったモンスターは、このターン攻撃できない",
  "エボルヴ": "自分の3ターン目から、1ターンに1回・ゲーム中に2回まで、場のモンスターのボタンからエボルヴできる。エボルヴするとATKが（ ）上がり、そのターンは出たばかりでも相手のモンスターに攻撃できる。「エボルヴしたとき」の効果も出る",
  "スペルブースト": "このカードが手札にある間、自分が魔法を使うたびに強くなる（コストが下がる・ATKが上がる）。同じカードが手札に何枚あっても、全部いっしょに強くなる",
  "シンパシー": "（ ）に書いてある場所の、そのカード1枚（1体）につき、このモンスターを召喚するコストが1（数が書いてあればその数）少なくなる。コストは1より少なくはならない。「 」はタグか、名前に入る文字",
  "フュージョン": "自分のターンに1回、手札のこのカードに、（ ）のカードを手札から好きな枚数フュージョンできる。フュージョンしたカードは廃棄札になる。フュージョンした枚数で強くなるカードがある（使ったときの枚数が、そのカードにずっと残る）",
  "続唱": "コストを払って手札から使ったとき（モンスターの召喚・魔法の発動）、山札の上から、このカードよりコストが小さいモンスターか魔法が出るまでめくる。それをタダで使ってもよい。めくった残りはランダムな順で山札の下に置く（コストを使うデッキでだけ働く）",
  "ゴッドリンク": "左Gは右どなり、右Gは左どなりのゾーンに、リンクできるゴッドがいると、リンクして1体のモンスターとして扱う。ATKは合計、能力は全員ぶん、攻撃は合わせて1回（1体でも召喚酔いでなければ攻撃できる）。破壊されるときは、ATKが一番低いゴッド1体だけが場を離れる",
  "2回攻撃": "1ターンに2回攻撃できる", "速攻": "出たターンから攻撃できる（召喚酔いしない）", "突進": "出たターンから攻撃できるが、相手のモンスターにだけ（直接攻撃はできない）。シールドデッキの相手の、アンタップのモンスターにも攻撃できる", "先制攻撃": "バトルで相手を倒せるとき（ATKが同じか上・必殺）、先に倒すので自分は破壊されない。お互いに先制攻撃ならふつうのバトル", "交戦": "このモンスターが攻撃するとき・攻撃されたときの、どちらでも出る効果", "直接攻撃": "相手の場にモンスターがいても、相手に直接攻撃できる",
  "戦闘耐性": "戦闘では破壊されない", "効果耐性": "効果では破壊されない", "攻撃不可": "攻撃できない", "強者狙い": "相手の場で一番ATKが高いモンスターにしか攻撃できない",
  "挑発": "相手はこのモンスターにしか攻撃できず、効果の対象にもこのモンスターしか選べない", "鉄壁": "戦闘で受けるダメージが（ ）の数だけ減る",
  "貫通": "相手のモンスターを戦闘で倒したとき、ATKの差ではなく、このモンスターのATKぶん全部のダメージを相手に与える",
  "吸収": "このモンスターが戦闘で相手に与えたダメージのぶん、自分のLPを回復する",
  "聖なる盾": "1回だけ、破壊されるのを防ぐ（戦闘でも効果でも）。防ぐと盾ははがれる",
  "飛行": "飛行か対空を持つモンスターにしか攻撃されない。相手の場に飛行・対空のモンスターがいなければ、相手に直接攻撃できる",
  "対空": "飛行を持つモンスターにも攻撃できる。相手の飛行モンスターは、対空がいると直接攻撃できない",
  "隠密": "自分から攻撃するまで、相手の攻撃や効果の対象にならない",
  "復活": "1回だけ、破壊されたときにATKが半分になって同じ場所に戻ってくる",
  "効果を受けない": "相手のカードの効果を受けない。相手の効果の対象にならず、相手の「すべて」「ランダム」などの効果からも外れる。戦闘や、自分のカードの効果はふつうに受ける",
  "変身": "破壊・手札戻し・除外・マナ送りで場を離れるとき、かわりに（ ）のカードに変身して同じ場所に残る。装備・カウンターはそのまま、ATKの増減とダメージはリセット。生贄やコストで墓地へ送るときは変身しない",
  "成長": "（ ）の条件を満たすと、そのカードに変化する。攻撃の回数はそのターンのおわりに、ターンの数は自分のターンのはじめに数える",
  "フラッシュバック": "墓地からもう1回だけ使える（自分のターンに、手札の下に出るボタンから）。使ったあとは廃棄される",
  "キッカー": "コストデッキで、コストに（ ）のマナを足して払うと「もし：キッカーを払った」の効果が出る", "エンハンス": "コストデッキで、（ ）のマナを足して払えるときは自動で払い、「もし：キッカーを払った」の効果が出る", "マナ武装": "自分のマナゾーンに、その属性のカードが決まった枚数以上あると出る効果", "マッドネス": "このモンスターが手札から捨てられたとき、コストを払わずに特殊召喚される", "サイクリング": "手札からこのカードを捨てて、カードを1枚引ける（マナがいるときもある）", "侵略": "決まったモンスターが攻撃するとき、手札からその上に重ねて出し、そのまま攻撃する", "S級侵略": "侵略を、手札だけでなく墓地・マナゾーン・場（自分のほかのモンスター）からもできる", "アタック・チャンス": "決まったモンスターが攻撃するとき、手札からこの魔法をタダで使える", "結晶": "安いコストで魔法・罠ゾーンに置き、カウントダウンが0になると場に出る", "カウントダウン": "自分のターンのはじめに1減り、0になると破壊される", "超次元": "EXデッキに入り、場を離れるとEXデッキに戻るモンスター", "アクセラレート": "モンスターのコストが払えないときだけ、魔法側として使える", "上陸": "自分のマナゾーンにカードが置かれるたびに出る効果",
  "S・トリガー": "シールドデッキでは、ブレイクされたシールドがこのカードなら、コストを払わずに使う（モンスターは召喚、魔法・罠は発動）。シールドデッキでないときは、相手に直接攻撃を宣言されたとき、山札の一番上がこのカードなら、ダメージを受ける前にコストを払わずに使う",
  "タップ": "シールドデッキのモンスターは、攻撃・ブロックするとタップ（横向き）になり、自分のターンのはじめにアンタップにもどる。アンタップのあいだは、突進を持つモンスターにしか攻撃されない。タップ中はブロックできない",
  "シールド": "シールドデッキのルール。ゲーム開始時に山札の上から5枚を裏向きで置く。相手のモンスターは場にモンスターがいても直接攻撃できる。直接攻撃を受けるとシールドがブレイクされて手札に加わる（S・トリガーならタダで使える）。シールドが0枚のときに直接攻撃を受けると負け。LPは使わない（ダメージはシールドのブレイクになる）。モンスターは《タップ》する",
  "EXライフ": "シールドデッキ用。このモンスターが場に出たとき、山札の上から1枚をこのモンスターのシールドとしてシールドに加える。このモンスターが場を離れるとき（破壊・手札戻し・除外・シールド送りなど）、かわりにそのシールドを墓地に置いて場に残る。そのシールドがもうない（ブレイクされた）ときは、ふつうに場を離れる。シールドデッキでないときはなにもしない",
  "ブレイクできない": "シールドデッキの相手に直接攻撃しても、シールドをブレイクしない（相手のシールドが0枚なら、ふつうに勝てる）",
  "シールド焼却": "このモンスターが直接攻撃したとき、シールドをブレイクするかわりに、その枚数を墓地に置く。ブレイクではないので、相手はS・トリガーを使えず、「ブレイクされたとき」も出ない",
  "シールド・セイバー": "自分のシールドがブレイクされるとき、かわりにこのモンスターが破壊される（1体につき1枚ぶん守る。自動で使う）",
  "警戒": "シールドデッキのモンスターでも、攻撃したときにタップしない（ブロックしたときはタップする）",
  "ブロックされない": "相手のブロッカーは、このモンスターの攻撃をブロックできない",
  "トリガー封じ": "このターン、相手はS・トリガーを使えない（ブレイクされたカードはそのまま手札に入る）",
  "ブレイカー": "シールドデッキの相手に直接攻撃したとき、シールドを書かれた枚数ブレイクする",
  "W・ブレイカー": "シールドデッキの相手に直接攻撃したとき、シールドを2枚ブレイクする",
  "T・ブレイカー": "シールドデッキの相手に直接攻撃したとき、シールドを3枚ブレイクする",
  "Q・ブレイカー": "シールドデッキの相手に直接攻撃したとき、シールドを4枚ブレイクする",
  "ワールド・ブレイカー": "シールドデッキの相手に直接攻撃したとき、シールドをすべてブレイクする"
};
// ブレイカーの名前: 2→W・ブレイカー、3→T、4→Q、99以上→ワールド・ブレイカー
const brkName = n => ({ 2: "W・ブレイカー", 3: "T・ブレイカー", 4: "Q・ブレイカー" })[n] || (n >= 99 ? "ワールド・ブレイカー" : "ブレイカー");
const kwStr = a => `《${ABS[a.k].kwf ? ABS[a.k].kwf(a.n || 0) : ABS[a.k].kw}》${ABS[a.k].kwx ? ABS[a.k].kwx(a.n || 0, a.name || "", a) : ""}`;
// シンパシー: どこの・なにを（むかしのカードは「自分の場のモンスター」）
const SYM_WHERE = { field: "自分の場", grave: "自分の墓地", hand: "自分の手札", oppField: "相手の場", both: "お互いの場" };
const SYM_WHAT = { monster: "モンスター", magic: "魔法", trap: "罠", equip: "装備", any: "カード" };
const symW = a => SYM_WHERE[a && a.where] ? a.where : "field", symT = a => SYM_WHAT[a && a.what] ? a.what : "monster";
const symUnit = a => symT(a) === "monster" && /field|both/i.test(symW(a)) ? "体" : "枚";
const symWhat = (a, nm) => `${SYM_WHERE[symW(a)]}の${nm ? `「${nm}」の` : ""}${SYM_WHAT[symT(a)]}`;
// 《キーワード》 → 下線つきの言葉（詳細でタップすると説明）
const kwLink = html => html ? html.replace(/《([^《》<]{1,12})》/g, (m, w) => KW_DESC[w] ? `<span class="kwd" data-kw="${w}" role="button" tabindex="0">${w}</span>` : m) : html;
const absOf = c => !c ? [] : Array.isArray(c.abs) ? c.abs.filter(a => a && ABS[a.k]) : (c.eqAb && c.eqAb !== "none" && ABS[c.eqAb] ? [{ k: c.eqAb }] : []);
const abPhrase = a => ABS[a.k].text ? ABS[a.k].text(a.n || 0, a.name || "") : ABS[a.k].label;
function absText(c, who){
  const L = absOf(c), kws = L.filter(a => !ABS[a.k].self && ABS[a.k].kw), mon = L.filter(a => !ABS[a.k].self && !ABS[a.k].kw), self = L.filter(a => ABS[a.k].self);
  const parts = [];
  if (kws.length) parts.push(who === "このモンスター" ? kws.map(kwStr).join("") : `${who}は${kws.map(kwStr).join("")}を得る`);
  if (mon.length) parts.push(`${who}は${mon.map(abPhrase).join("、")}`);
  self.forEach(a => parts.push(abPhrase(a)));
  return parts.join("。");
}
function eqText(c){
  const n = c.eqN || 0, parts = [];
  if (n) parts.push(`装備したモンスターのATK${n > 0 ? "+" : "−"}${Math.abs(n)}`);
  const ab = absText(c, "装備したモンスター"); if (ab) parts.push(ab);
  return parts.join("。");
}
const monAbsText = c => absText(c, "このモンスター");
// equip capacity: a monster holds equips whose costs add up to its capacity (blank = ATK÷100)
const eqCostOf = c => Math.max(0, Math.round(+(c && c.eqCost) || 0));
const hasEqCap = c => !!c && c.eqCap != null && c.eqCap !== "" && !isNaN(+c.eqCap);
function eqCapOf(c){ if (hasEqCap(c)) return Math.max(0, Math.round(+c.eqCap)); const b = baseAtk(c); return isFinite(b) ? Math.floor(b / 100) : 99; }
const eqsOf = m => (m && m.eqs) || [];
// a 化身-type equip doubles the equip on its left
const eqMult = (list, k) => 1 + (list[k + 1] && absOf(card(list[k + 1].c)).some(a => a.k === "double") ? 1 : 0);
const eqUsed = m => eqsOf(m).reduce((t, e) => t + eqCostOf(card(e.c)), 0);
// g: どんな感じのフォントか（カード工房のフォント選びで分けて見せる）
const FONT_GROUPS = { std: "ふつう", cool: "かっこいい", wa: "和風・重厚", cute: "かわいい", game: "ゲーム・遊び" };
const FONTS = {
  klee:   { label: "手書き（標準）", g: "std", css: `"Klee One",var(--hand)` },
  maru:   { label: "まるゴシック", g: "std", css: `"Zen Maru Gothic",var(--ui)` },
  bold:   { label: "極太ゴシック", g: "cool", css: `"Dela Gothic One",var(--ui)` },
  heavy:  { label: "ヘビーゴシック", g: "cool", css: `"Zen Kaku Gothic New",var(--ui)` },
  murecho:{ label: "スタイリッシュ極太", g: "cool", css: `"Murecho",var(--ui)` },
  lubri:  { label: "シャープ（Lubrifont）", g: "cool", css: `"WDXL Lubrifont JP N",var(--ui)` },
  rock:   { label: "ロック", g: "cool", css: `"RocknRoll One",var(--ui)` },
  reggae: { label: "ギザギザ", g: "cool", css: `"Reggae One",var(--ui)` },
  rampart:{ label: "立体アウトライン", g: "cool", css: `"Rampart One",var(--ui)` },
  train:  { label: "ネオン線", g: "cool", css: `"Train One",var(--ui)` },
  serifH: { label: "極太明朝", g: "wa", css: `"Noto Serif JP",var(--hand)` },
  shipM:  { label: "力強い明朝", g: "wa", css: `"Shippori Mincho B1",var(--hand)` },
  antique:{ label: "アンティーク", g: "wa", css: `"Shippori Antique B1",var(--hand)` },
  zenAnt: { label: "古風な明朝", g: "wa", css: `"Zen Antique",var(--hand)` },
  boku:   { label: "筆（力強い）", g: "wa", css: `"Yuji Boku",var(--hand)` },
  syuku:  { label: "筆（すっきり）", g: "wa", css: `"Yuji Syuku",var(--hand)` },
  decol:  { label: "おしゃれ明朝", g: "wa", css: `"Kaisei Decol",var(--hand)` },
  round:  { label: "まるっと太字", g: "cute", css: `"M PLUS Rounded 1c",var(--ui)` },
  mochiy: { label: "ポップ極太", g: "cute", css: `"Mochiy Pop One",var(--ui)` },
  potta:  { label: "筆ポップ", g: "cute", css: `"Potta One",var(--ui)` },
  daruma: { label: "ぽってり", g: "cute", css: `"Darumadrop One",var(--ui)` },
  pop:    { label: "まるポップ", g: "cute", css: `"Hachi Maru Pop",var(--ui)` },
  magic:  { label: "マジック書き", g: "cute", css: `"Yusei Magic",var(--hand)` },
  pencil: { label: "えんぴつ", g: "cute", css: `"Yomogi",var(--hand)` },
  logo:   { label: "ロゴたいぷゴシック", g: "cool", css: `"LogoTypeGothic",var(--ui)` },
  genjyu: { label: "源柔ゴシック", g: "std", css: `"GenJyuuGothic",var(--ui)` },
  dot:    { label: "ドット", g: "game", css: `"DotGothic16",var(--ui)` },
  stick:  { label: "棒きれ", g: "game", css: `"Stick",var(--ui)` }
};
const fontCss = c => FONTS[c && c.font] ? FONTS[c.font].css : "";
// text size per card (name / effect+flavor)
const SIZES_T = { s: { label: "小さめ", k: .82 }, m: { label: "ふつう", k: 1 }, l: { label: "大きめ", k: 1.2 } };
const sizeK = v => (SIZES_T[v] || SIZES_T.m).k;
// furigana: ｜漢字《かんじ》, or just 漢字《かんじ》 right after kanji
// 文字の色: [#d8382b]赤い文字[/]、箔は [金]…[/]・[銀]・[銅]・[虹]（[/] がなければ文の最後まで）。改行はそのままカードでも改行になる
const TFOIL = { "金": "gold", "銀": "silver", "銅": "bronze", "虹": "rainbow" };
const FOIL_TAG = { gold: "金", silver: "銀", bronze: "銅", rainbow: "虹" };
const COLOR_RE = /\[(?:#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})|[金銀銅虹])\]/g;
// 前の「名前の箔」（カード全体の foil）を、名前の文字の [金]…[/] に置きかえる
const foilName = (nm, foil) => FOIL_TAG[foil] && !/\[(?:#[0-9a-fA-F]{3,6}|[金銀銅虹])\]/.test(nm) ? `[${FOIL_TAG[foil]}]${nm}[/]` : nm;
function colorHTML(h){
  let open = 0;
  h = h.replace(/\[#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\]|\[([金銀銅虹])\]|\[\/\]/g, (m, col, fo) => { if (col){ open++; return `<span class="tcol" style="color:#${col}">`; } if (fo){ open++; return `<span class="tfoil tfoil-${TFOIL[fo]}">`; } if (!open) return ""; open--; return "</span>"; });
  return h + "</span>".repeat(open);
}
function rubyHTML(t){
  return colorHTML(esc(t).replace(/[｜|]([^｜|《》\n]+?)《([^《》\n]*?)》/g, "<ruby>$1<rt>$2</rt></ruby>")
    .replace(/([\u3400-\u9FFF\uF900-\uFAFF々〆ヵヶ]+)《([^《》\n]*?)》/g, "<ruby>$1<rt>$2</rt></ruby>")).replace(/\r?\n/g, "<br>");
}
const plainRuby = t => String(t || "").replace(/[｜|]([^｜|《》\n]+?)《[^《》\n]*?》/g, "$1").replace(/《[^《》\n]*?》/g, "").replace(COLOR_RE, "").replace(/\[\/\]/g, "");
const cardType = c => (c && (c.type === "magic" || c.type === "trap" || c.type === "equip")) ? c.type : "monster";
const MAX_MANA = 10;
// cost is only what the card's creator set; no cost means 0
const hasCost = c => !!c && c.cost != null && c.cost !== "" && !isNaN(+c.cost);
// ゴッドリンク（デュエマ）: { l: 左どなりとリンク, r: 右どなりとリンク, w: リンクできる相手（名前かタグに入る文字・空ならどのゴッドとも） }
const glOf = c => c && cardType(c) === "monster" && c.gl && (c.gl.l || c.gl.r) ? c.gl : null;
const glKw = c => { const g = glOf(c); return g ? `《ゴッドリンク》（${[g.r ? "左G" : "", g.l ? "右G" : ""].filter(Boolean).join("・")}${g.w ? `・「${g.w}」` : ""}）` : ""; };
// デュエマ枠の絵柄: 左G は絵が右はしまで、右G は左はしまで、左右G は両はしまで
const glFrameCls = c => { const g = glOf(c); return !g ? "" : g.l && g.r ? "dmg-lr" : g.r ? "dmg-r" : "dmg-l"; };
// フュージョン（シャドバの融合）: 手札のこのカードに、条件に合うほかの手札をフュージョンする。{ m: any|tag|part|name|monster|magic, w: 文字 }
const HF_M = { any: "カード", monster: "モンスター", magic: "魔法", tag: "タグ", part: "名前に入る文字", name: "名前がぴったり" };
const hfOf = c => c && (cardType(c) === "monster" || cardType(c) === "magic") && c.hf && HF_M[c.hf.m] ? c.hf : null;
const hfDesc = g => { const w = String(g.w || "").trim() || "？"; return g.m === "tag" ? `タグ「${w}」のカード` : g.m === "part" ? `名前に「${w}」が入ったカード` : g.m === "name" ? `「${w}」` : g.m === "monster" ? "モンスター" : g.m === "magic" ? "魔法" : "カード"; };
function hfMatch(g, x){ if (!g || !x) return false; const w = String(g.w || "").trim(), t = cardType(x);
  if (g.m === "monster") return t === "monster"; if (g.m === "magic") return t === "magic"; if (g.m === "any") return true; if (!w) return false;
  if (g.m === "tag") return tagsOf(x).includes(w); if (g.m === "part") return normQ(String(x.name || "")).includes(normQ(w)); return x.name === w || plainRuby(x.nameRuby || "") === w; }
const hfKw = c => { const g = hfOf(c); return g ? `《フュージョン》（${hfDesc(g)}）` : ""; };
const cascadeOn = c => !!(c && c.cascade && (cardType(c) === "monster" || cardType(c) === "magic"));
// カードのコストは 0〜99 と ∞（costInf：ふつうには払えない。踏み倒しなら使える）
const MAX_COST = 99, MANA_LIMIT = 99;
function costOf(c){ return !hasCost(c) ? 0 : c.costInf ? Infinity : Math.max(0, Math.min(MAX_COST, +c.cost)); }
// which decks a card can go in: normal (no mana), cost (mana decks only), both. Older cards: with a cost → both, without → normal
const DECK_LABEL = { normal: "ふつうのデッキ", cost: "コストデッキ", both: "どちらでも", zone: "マナゾーンデッキ（デュエマ式）" };
const deckModeOf = c => c && DECK_LABEL[c.deckMode] ? c.deckMode : hasCost(c) ? (c && c.starter ? "cost" : "both") : "normal";
// mana: false（ふつう）/ true（コスト）/ "zone"・"land"（マナゾーン）。デュエマ式のカードはマナゾーンのデッキだけ、マナゾーンのデッキにはコストのカードも入る
const fitsDeck = (c, mana) => { const m = deckModeOf(c), z = mana === "zone" || mana === "land"; if (m === "zone") return z; return m === "both" || m === (mana ? "cost" : "normal"); };
const cardLimit = c => (c && c.limit != null) ? +c.limit : 3;
function normFx(c){
  if (c && Array.isArray(c.blocks)){ const b = blocksOf(c).find(x => x.then.length); return b ? { ...b.then[0], trig: b.trig } : null; }
  return normFx0(c);
}
function normFx0(c){
  const fx = c && c.fx; if (!fx || !fx.kind || fx.kind === "none" || !KINDS[fx.kind]) return null;
  const t = cardType(c);
  let trig = "use";
  if (t === "monster"){ const k = OLD_TRIG[fx.trig] || fx.trig; trig = MON_TRIGS.includes(k) ? k : "summon"; }
  if (t === "equip") trig = EQ_TRIGS.includes(fx.trig) ? fx.trig : "attach";
  if (isPersist(c)) trig = PERSIST_TRIGS.includes(fx.trig) ? fx.trig : "use";
  return { ...fx, trig };
}
const WHERE = { field: "場", grave: "墓地", hand: "手札", any: "場か墓地", deck: "山札", all: "場・手札・山札・墓地のどこか" };
function normCombo(c){
  const cb = c && c.combo; if (!cb || !cb.name || !cb.kind || cb.kind === "none" || !KINDS[cb.kind]) return null;
  const t = cardType(c); if (t === "equip") return null;
  const trig = t === "monster" ? (MON_TRIGS.includes(cb.trig) ? cb.trig : (normFx0(c) || {}).trig || "summon") : "use";
  return { ...cb, where: WHERE[cb.where] ? cb.where : "field", match: cb.match === "part" ? "part" : "exact", trig };
}
/* ---- special summon from the hand: the card's own condition + what you pay instead (a normal summon is not used up) ---- */
const SS_CONDS = {
  none:    { label: "条件なし", text: () => "" },
  oppHas:  { label: "相手の場にモンスターが○体以上いる", n: true, text: n => `相手の場にモンスターが${Math.max(1, +n || 1) > 1 ? Math.max(1, +n || 1) + "体以上" : ""}いるなら、` },
  myEmpty: { label: "自分の場にモンスターがいない", text: () => "自分の場にモンスターがいないなら、" },
  oppMore: { label: "相手のモンスターが自分より多い", text: () => "相手の場のモンスターが自分より多いなら、" },
  lp:      { label: "自分のLPが○以下", n: true, text: n => `自分のLPが${n}以下なら、` },
  grave:   { label: "自分の墓地が○枚以上", n: true, text: n => `自分の墓地が${n}枚以上なら、` },
  name:    { label: "名前に○が入ったモンスターが自分の場に○体以上いる", name: true, n: true, text: (n, nm) => `名前に「${nm || "？"}」が入ったモンスターが自分の場に${Math.max(1, +n || 1) > 1 ? Math.max(1, +n || 1) + "体以上" : ""}いるなら、` }
};
const SS_COSTS = {
  none:    { label: "なし", text: () => "" },
  tribute: { label: "自分のモンスター○体を墓地へ送る", n: true, text: n => `自分のモンスター${n}体を墓地へ送って、` },
  discard: { label: "手札を○枚捨てる", n: true, text: n => `手札を${n}枚捨てて、` },
  lp:      { label: "LPを○払う", n: true, text: n => `LPを${n}払って、` }
};
const ssOf = c => c && cardType(c) === "monster" && c.ss && c.ss.on ? { cond: SS_CONDS[c.ss.cond] ? c.ss.cond : "none", n: +c.ss.n || 0, name: c.ss.name || "", cost: SS_COSTS[c.ss.cost] ? c.ss.cost : "none", cn: Math.max(1, +c.ss.cn || 1), only: !!c.ss.only } : null;
// 生贄召喚: a normal summon that sends this many of your own monsters to the graveyard first
// (st, s) given: a コストデッキ player uses tribCost when the card has one
// 要求質量: 召喚するとき、墓地のカードをこの枚数だけモンスターの下に重ねる（モンスターが破壊されたら墓地にもどる）
const massOf = c => !c || (cardType(c) !== "monster" && !isField(c)) ? 0 : Math.max(0, Math.min(40, Math.round(+c.mass || 0)));
const massText = c => massOf(c) ? (isField(c) ? `【要求質量${massOf(c)}】自分の墓地のカード${massOf(c)}枚を質量としてこのカードの下に重ねて発動する` : `【要求質量${massOf(c)}】墓地のカード${massOf(c)}枚を質量としてこのモンスターの下に重ねて召喚する`) : "";
// ナナシ: ターンのはじめに、質量が足りていれば手札・山札・墓地のどこからでも召喚できる（任意）
const anySumText = c => c && c.anySum && cardType(c) === "monster" ? "【自分のターンのはじめ】墓地に質量が足りていれば、手札・山札・墓地のどこからでも召喚できる" : "";
// 場のモンスターの中身: カードの効果＋合成でついた効果（m.xb）
const monCard = m => !m ? null : (m.xb || []).length ? { ...card(m.c), blocks: [...blocksOf(card(m.c)), ...m.xb] } : card(m.c);
/* ---- 属性（文明）: カードに名前で入れる。はじめからの5文明＋自分で作った属性（名前と色をカードの中に入れておくので、だれのカードでも同じ色で出る） ---- */
const ATTR_BUILTIN = { "火": "#d8382b", "水": "#2f7fd6", "自然": "#3b9a43", "光": "#e8c639", "闇": "#4a3d55" };
const ATTR_MARK = { "火": ["炎", "ほのお"], "水": ["水", "みず"], "自然": ["然", "しぜん"], "光": ["光", "ひかり"], "闇": ["闇", "やみ"] };
const attrDefCol = d => typeof d === "string" ? d : d && d.c;
// 属性の玉: まん中の字とふりがな
function attrMark(name, c){ const d = c && c.attrDefs && c.attrDefs[name], reg = typeof attrRegistryFull === "function" ? attrRegistryFull()[name] : null, x = d && typeof d === "object" ? d : reg && typeof reg === "object" ? reg : null; if (x && x.m) return [x.m, x.r || ""]; if (ATTR_MARK[name]) return ATTR_MARK[name]; return [[...name][0] || "？", x && x.r || ""]; }
function attrOrb(name, c, cls = "c-attr"){ const [m, r] = attrMark(name, c); return `<i class="${cls}" style="--ac:${attrColor(name, c)}" title="${esc(name)}属性">${r ? `<small>${esc(r)}</small>` : ""}<b>${esc(m)}</b></i>`; }
const attrsOf = c => c && Array.isArray(c.attrs) ? [...new Set(c.attrs.map(x => String(x || "").trim()).filter(Boolean))].slice(0, 5) : [];
function attrColor(name, c){ const d = attrDefCol(c && c.attrDefs && c.attrDefs[name]); if (HEX6.test(d || "")) return d; if (ATTR_BUILTIN[name]) return ATTR_BUILTIN[name]; const r = typeof attrRegistry === "function" ? attrRegistry()[name] : null; return HEX6.test(r || "") ? r : "#888888"; }
// みんなのカードに出てくる属性（自分で作った属性も、カードを保存すれば一覧に出る）
// 名前 → { c: 色, m: 字, r: ふりがな }（自分で作ったもの・みんなのカードに出てくるもの）
function attrRegistryFull(){ const o = {}; const put = (k, v) => { if (o[k] || !v) return; const x = typeof v === "string" ? { c: v } : v; if (HEX6.test(x.c || "")) o[k] = x; }; try{ const my = typeof ls !== "undefined" ? ls.get("cb_myAttrs", {}) : {}; Object.entries(my || {}).forEach(([k, v]) => put(k, v)); (typeof S !== "undefined" && S.cards ? [...S.cards.values()] : []).forEach(c => { if (c && c.attrDefs) Object.entries(c.attrDefs).forEach(([k, v]) => put(k, v)); }); }catch(e){} return o; }
function attrRegistry(){ const o = { ...ATTR_BUILTIN }; Object.entries(attrRegistryFull()).forEach(([k, v]) => { if (!o[k]) o[k] = v.c; }); return o; }
const attrList = () => Object.keys(attrRegistry());
// 場のモンスターの属性（効果で加えた・変えた属性もふくむ）
const monAttrs = m => { if (!m) return []; let A = m.atSet ? (m.xat || []).slice() : [...new Set([...attrsOf(card(m.c)), ...(m.xat || [])])]; const sa = typeof staticAttrs === "function" ? staticAttrs(m) : null; if (sa){ if (sa.set) A = sa.set.slice(); A = [...new Set([...A, ...sa.add])]; } return A; };
// 属性を付与する: だれに
const GAT_W = { opp1: "相手のモンスター1体", oppAll: "相手のモンスターすべて", self: "このモンスター", mine1: "自分のモンスター1体", mineAll: "自分のモンスターすべて" };
// レベル（0〜12。0ならなし）。コストを使わないデッキでも意味があるように、生贄の数をレベルから決められる（遊戯王と同じ: 5〜6は1体、7以上は2体）
const lvOf = c => c ? Math.max(0, Math.min(12, Math.round(+c.lv || 0))) : 0;
// シンクロ・エクシーズ（遊戯王）: { k: "syn", t: チューナー役, o: ほかの素材 } / { k: "xyz", n: 素材の数, m, v }。レベル（エクシーズはランク）は lv
const SX_M = ["tag", "name", "any", "nott"];
function sxOf(c){
  if (!c || cardType(c) !== "monster" || !c.sx || c.token) return null;
  const x = c.sx, M = (y, d) => { y = y || d; let m = SX_M.includes(y.m) ? y.m : d.m; const v = m === "any" || m === "nott" ? "" : String(y.v || "").trim().slice(0, 40); if ((m === "tag" || m === "name") && !v) m = "any"; return { m, v: m === "any" ? "" : v }; };
  if (x.k === "syn"){ const t = M(x.t, { m: "tag", v: "チューナー" }); if (t.m === "nott") t.m = "any"; const o = M(x.o, { m: "nott" }); if (o.m === "nott" && t.m === "any") o.m = "any"; return { k: "syn", t, o }; }
  if (x.k === "xyz"){ const f = M(x, { m: "any" }); if (f.m === "nott") f.m = "any";
    const ov = x.ov && typeof x.ov === "object" ? (o => { const m = ["xyz", "tag", "name", "any"].includes(o.m) ? o.m : "xyz", v = String(o.v || "").trim().slice(0, 40), lo = Math.max(1, Math.min(12, Math.round(+o.lo || 1))), hi = Math.max(lo, Math.min(12, Math.round(+o.hi || 12))); if ((m === "tag" || m === "name") && !v) return null; return { m, v: m === "tag" || m === "name" ? v : "", lo, hi }; })(x.ov) : null;
    return { k: "xyz", n: Math.max(2, Math.min(5, Math.round(+x.n || 2))), m: f.m, v: f.v, ...(ov ? { ov } : {}) }; }
  return null;
}
const isSyn = c => (sxOf(c) || {}).k === "syn", isXyz = c => (sxOf(c) || {}).k === "xyz";
// 「融合」なしで出せる融合モンスター（自分の場の素材を墓地へ送って出す）
const isCf = c => !!(c && c.fusFree && cardType(c) === "monster" && Array.isArray(c.fusion) && c.fusion.length);
// EXデッキから自分で出せるモンスター（シンクロ・エクシーズ・「融合」なしの融合）
const sxK = c => sxOf(c) || (isCf(c) ? { k: "cf" } : null);
// 重ねるだけエクシーズ: 重ねられるモンスター
function ovText(o){ if (!o) return ""; if (o.m === "xyz") return `${o.lo === 1 && o.hi === 12 ? "" : o.lo === o.hi ? `ランク${o.lo}の` : `ランク${o.lo}〜${o.hi}の`}エクシーズモンスター`; if (o.m === "tag") return `タグ「${o.v}」のモンスター`; if (o.m === "name") return `「${o.v}」`; return "モンスター"; }
// 切り札の演出（カットイン）: { on: "use"|"draw"|"both", t: セリフ, col: 色 }
const aceOf = c => c && c.ace && ["use", "draw", "both"].includes(c.ace.on) ? { on: c.ace.on, style: c.ace.style === "ring" ? "ring" : "slash", t: String(c.ace.t || "").slice(0, 40), col: /^#[0-9a-f]{6}$/i.test(c.ace.col || "") ? c.ace.col : "#ffd34d" } : null;
const aceOn = (c, w) => { const a = aceOf(c); return !!a && (a.on === "both" || a.on === w); };
// 素材にするときのレベル（エクシーズモンスターにはレベルがない）
const matLv = c => isXyz(c) ? 0 : lvOf(c);
function sxMatText(y, t){
  if (y.m === "nott") return t.m === "tag" ? (t.v === "チューナー" ? "《チューナー》以外のモンスター" : `タグ「${t.v}」がないモンスター`) : `「${t.v}」以外のモンスター`;
  if (y.m === "any") return "モンスター";
  if (y.m === "tag") return y.v === "チューナー" ? "《チューナー》" : `タグ「${y.v}」のモンスター`;
  return `「${y.v}」`;
}
function twText(c){ const t = twOf(c); if (!t) return ""; const v = (c.id && S.cards.get(c.id) === c ? card(c.id + "~tw") : twBuild(c, (c.id || "new") + "~tw")) || {}; return `【《ツインパクト》】魔法「${v.name}」${hasCost(v) ? `（コスト${costLabel(v)}）` : ""}：${fxTextB(v) || "効果なし"}（手札から、モンスターとして出すか魔法として使うか選べる。魔法として使ったあとは墓地へ）`; }
function sxText(c){
  const x = sxOf(c); if (!x) return ""; const lv = lvOf(c) || "？";
  if (x.k === "syn") return `【《シンクロ》】${sxMatText(x.t)}＋${sxMatText(x.o, x.t)}1体以上（自分の場の素材を墓地へ送り、レベルの合計が${lv}ならEXデッキからシンクロ召喚できる）`;
  return `【《エクシーズ》】レベル${lv}の${sxMatText(x)}×${x.n}（自分の場のモンスターを重ねて、EXデッキからエクシーズ召喚できる）${x.ov ? `。自分の場の${ovText(x.ov)}1体の上に重ねて出してもいい（1ターンに1回）` : ""}`;
}
const lvTribN = lv => lv >= 7 ? 2 : lv >= 5 ? 1 : 0;
function tribOf(c, st, s){
  if (!c || cardType(c) !== "monster") return 0;
  let v = +(st && s && P(st, s).mana && c.tribCost != null ? c.tribCost : c.trib) || 0;
  if (!(v > 0) && lvOf(c) && c.lvTrib !== false && !c.ex && !sxOf(c) && !(Array.isArray(c.fusion) && c.fusion.length)) v = lvTribN(lvOf(c));
  return v > 0 ? Math.min(3, Math.round(v)) : 0;
}
function tribText(c){
  if (!c || cardType(c) !== "monster") return "";
  const f = tribOf(c), k = c.tribCost != null ? Math.min(3, Math.max(0, Math.round(+c.tribCost || 0))) : f;
  if (!f && !k) return "";
  const tg = c.tribTag ? `タグ「${c.tribTag}」の` : "";
  if (f === k) return `【生贄召喚】自分の${tg}モンスター${f}体を墓地へ送って召喚する`;
  const w = n => n ? `${n}体` : "いらない";
  return `【生贄召喚】召喚するとき自分の${tg}モンスターを墓地へ送る（コストなしデッキ：${w(f)}／コストデッキ：${w(k)}）`;
}
function ssText(c){
  const ss = ssOf(c); if (!ss) return "";
  return `${ss.only ? "このカードは普通には召喚できない。" : ""}【特殊召喚】${SS_CONDS[ss.cond].text(ss.n, ss.name)}${SS_COSTS[ss.cost].text(ss.cn)}手札から特殊召喚できる`;
}
// extra effects that follow the main one (same timing), e.g. 「100ダメージを与えて、1枚引く」
const moreFx = fx => (fx && Array.isArray(fx.more) ? fx.more : []).filter(m => m && KINDS[m.kind] && m.kind !== "none" && m.kind !== "win");
const costLabel = c => c && c.costX ? "X" : c && c.costInf && hasCost(c) ? "∞" : costOf(c);

/* ---- 「だれに」: one base effect (ダメージ / 弱体 / 魅了 / ATKダウン / 破壊) + who it goes to ---- */
const TARGETABLE = { atkUp: ["one", "two", "random", "all"], dmg: ["one", "two", "random", "all"], vuln: ["one", "two", "random", "all"], weak: ["one", "two", "random", "all"], atkDown: ["one", "two", "random", "all"], atkDownTmp: ["one", "two", "random", "all"], charm: ["one", "two", "random", "all"], destroy: ["one", "two", "random", "all", "others"], bounce: ["one", "two", "random", "all"], atkSet: ["one", "two", "random", "all"] };
const TO_LABEL = { one: "1体をえらぶ", two: "ちがう2体をえらぶ", random: "ランダムに1体", all: "全体", others: "このカード以外すべて（お互いの場のモンスター・魔法・罠）" };
const TO_ALL = { atkUp: "atkAll", dmg: "dmgAll", vuln: "vulnAll", weak: "weakAll", atkDown: "atkDownAll", atkDownTmp: "atkDownTmpAll", charm: "charmAll", destroy: "destroyAll", bounce: "bounceAll", atkSet: "atkSetAll" };
const TO_LEGACY = { atkAll: ["atkUp", "all"], dmgRand: ["dmg", "random"], dmgAll: ["dmg", "all"], vulnAll: ["vuln", "all"], weakAll: ["weak", "all"], atkDownAll: ["atkDown", "all"], atkDownTmpAll: ["atkDownTmp", "all"], charmAll: ["charm", "all"], destroyAll: ["destroy", "all"], bounceAll: ["bounce", "all"], destroyOthers: ["destroy", "others"], atkSetAll: ["atkSet", "all"] };
const hitsPlayer = k => k === "dmg" || k === "vuln" || k === "weak";
// the words for who gets it: 相手 / 相手のモンスター …
const SIDED_KINDS = new Set(["ctrAdd", "ctrDel", "dmg", "dmgAll", "dmgRand", "bash", "vuln", "vulnAll", "weak", "weakAll", "atkDown", "atkDownAll", "atkDownTmp", "atkDownTmpAll", "charm", "charmAll", "destroy", "destroyAll", "bounce", "bounceAll", "stealMon", "stealMonTmp", "atkZero", "atkSet", "atkSetAll", "banishMon"]);
// 「自分／相手」の「○体・全体・ランダムに○回」
const SELF_ONLY = new Set(["atkUp"]);
function toPhrase(kind, to, spire, tn, side){
  if (SELF_ONLY.has(kind)) side = "me";
  const w = toPhrase0(kind, to, spire, tn);
  return side === "me" ? w.replace(/ランダムな敵（相手か相手のモンスター）/g, "ランダムに自分か自分のモンスター").replace(/相手/g, "自分") : w;
}
function toPhrase0(kind, to, spire, tn){
  const pl = hitsPlayer(kind);
  if (to === "n" && tn > 1) return pl ? `相手のモンスターちがう${tn}体（足りなければ相手も）` : `相手のモンスター${tn}体`;
  if (to === "others") return "このカード以外の、お互いの場のカードすべて";
  if (to === "all") return pl ? "相手と相手のモンスターすべて" : "相手のモンスターすべて";
  if (to === "mons") return "相手のモンスターすべて";
  if (to === "random") return pl ? "ランダムな敵（相手か相手のモンスター）" : "ランダムな相手のモンスター1体";
  if (to === "two") return pl ? "相手のモンスターちがう2体（足りなければ相手も）" : "相手のモンスター2体";
  return pl ? (spire ? "相手のモンスター1体（いなければ相手）" : "相手") : "相手のモンスター1体";
}
function toText(kind, n, to, spire, tn, side){
  const r = to === "random" && tn > 1 ? tn : 0, base = toText0(kind, n, to, spire, tn, side);
  return r ? (kind === "dmg" ? `${base}を${r}回` : `${base}（${r}回）`) : base;
}
function toText0(kind, n, to, spire, tn, side){
  const w = toPhrase(kind, to, spire, tn, side);
  if (kind === "dmg") return `${w}に${n}ダメージ`;
  if (kind === "vuln") return `${w}を弱体${n}にする`;
  if (kind === "weak") return `${w}を脱力${n}にする`;
  if (kind === "atkDown") return `${w}のATK−${n}`;
  if (kind === "atkDownTmp") return `このターンの間、${w}のATK−${n}`;
  if (kind === "atkUp") return `${w}のATK+${n}`;
  if (kind === "atkSet") return `${w}のATKを${n}にする`;
  if (kind === "charm") return `${w}を魅了する（このカードが場にある間、攻撃できない）`;
  if (kind === "destroy") return `${w}を破壊`;
  if (kind === "bounce") return `${w}を持ち主の手札に戻す`;
  return KINDS[kind].text(n);
}
// one effect → what the engine runs (全体 → the old 全体 kinds, 2体 → twice with different targets, ランダム → a random pick)
function expandFx(f){
  f = fxExec(f);
  const to = f.to, k = f.kind;
  // まとめた効果は、えらぶ（2体・ランダム・○体）ときだけここで分ける。全体・このカードなどはそのまま
  // えらんで n 枚（手札・墓地など）: 1枚ずつえらぶ（split はそれぞれのまとめた効果が決める）
  if (FX_FORMS[k] && FX_FORMS[k].split && FX_FORMS[k].split(f) && f.n > 1) return Array.from({ length: Math.min(40, Math.round(f.n)) }, () => ({ ...f, n: 1 }));
  if (FX_FORMS[k] && to !== "two" && to !== "random" && to !== "n") return [f];
  if (!to || to === "one" || !TARGETABLE[k]) return [f];
  if (to === "all") return [{ ...f, kind: TO_ALL[k], to: null }];
  // 相手のモンスター全員だけ（プレイヤーには当たらない）: ダメージ・弱体・脱力
  if (to === "mons") return [{ ...f, kind: TO_ALL[k], to: null, monOnly: true }];
  if (to === "others") return [{ ...f, kind: "destroyOthers", to: null }];
  const tn = Math.max(1, Math.min(10, Math.round(+f.tn || 1)));
  if (to === "random") return Array.from({ length: tn }, () => ({ ...f, rand: true }));
  if (to === "two") return [{ ...f, distinct: true }, { ...f, distinct: true, ask: "" }];
  if (to === "n") return tn > 1 ? Array.from({ length: tn }, (_, i) => ({ ...f, distinct: true, ...(i ? { ask: "" } : {}) })) : [{ ...f, to: "one" }];
  return [f];
}
/* ---- まとめた効果（新しい形）のしくみ ----
   fxForm(kind, { legacy, fields, norm, tgt }) で、まとめた効果を1つ登録する
   legacy: 前の効果名 → その効果が意味するパラメータ（カードのデータは書きかえず、動かすときにこの形に直す）
   fields: 新しい形が持つパラメータ → きれいにする関数（保存の cleanEff と実行の runEffects は、これを見て自動で持ち回る）
   norm(f, L): 前の効果（L はその legacy の中身。新しい形のときは null）→ 新しい形
   tgt(f): 対象のえらび方（KINDS の target のかわり。undefined なら KINDS のまま）
   エンジン側（07-engine.js）で run（処理）・opts（えらべる対象）・auto（CPUのえらび方）を足す */
const FX_FORMS = {}, FX_FROM = {};
/* 1つのまとめた効果は、この fxForm の中に全部書く:
   label（一覧の名前）・menu（工房のグループの中の名前）・text(f, spire)（効果の文）・n / name / tag / target（KINDS の印）
   targetable（えらび方 one・two・random・all）・sided（自分／相手）・split(f)（えらんで n 枚を1枚ずつ）・noMf(e)（しぼりこみを出さない）・atkReply(f)（攻撃に答える効果）
   groups（工房のどのグループに出すか）・group(e)（えらんでいないときのグループ）・easy（かんたんに出すか、ふつうは出す）・bigN（数のはじめが100）・zeroN(e)（0も入れられる）
   genericN(e)（工房のふつうの数の欄を使う。ないときは、その効果の欄で数を出す）・fix(e, trig)（工房で欄をかえたあとにそろえる）・staticOk（場にいる間に使える）
   preset（グループからえらんだときのはじめの形。例: デメリットなら自分に）・first（本来のグループでなくても先頭に出すグループ）
   エンジン（07-engine.js）は run・opts・auto、工房（04-maker.js）は ui をこれに足す */
function fxForm(kind, def){
  const F = FX_FORMS[kind] = { legacy: {}, fields: {}, ...def };
  Object.keys(F.legacy).forEach(k => { FX_FROM[k] = kind; });
  KINDS[kind] = { label: F.label, form: true, ...(F.n ? { n: true } : {}), ...(F.name ? { name: true } : {}), ...(F.tag ? { tag: true } : {}), ...(F.target ? { target: F.target } : {}),
    text: (n, into, m, spire) => F.text({ ...(m || {}), ...(n != null ? { n } : {}), ...(into ? { into } : {}) }, spire) };
  if (F.targetable) TARGETABLE[kind] = F.targetable;
  if (F.sided) SIDED_KINDS.add(kind);
}
// えらぶ数（1体・○体）の書き方をそろえる: tn が 2 以上なら n、1 なら one
function fixPickN(e){ if (e.to === "one" || e.to === "two" || e.to === "n"){ const tn = Math.max(1, e.tn || (e.to === "two" ? 2 : 1)); e.to = tn > 1 ? "n" : "one"; if (tn > 1) e.tn = tn; else delete e.tn; } }
const fxFormOf = f => f && FX_FORMS[FX_FROM[f.kind] || f.kind];
// 前の効果・新しい形のどちらでも、新しい形にして返す（まとめていない効果はそのまま）
function fxNorm(f){ const F = fxFormOf(f); if (!F) return f; const k = FX_FROM[f.kind] || f.kind; return { ...F.norm({ ...f }, F.legacy[f.kind] || null), kind: k }; }
// 新しい形のパラメータだけを、きれいにして取り出す
function fxFields(e){ const F = e && FX_FORMS[e.kind], out = {}; if (!F) return out; for (const [k, clean] of Object.entries(F.fields)){ const v = clean(e[k], e); if (v !== undefined) out[k] = v; } return out; }
// 対象のえらび方
const fxTgt = fx => { const F = fx && FX_FORMS[fx.kind], t = F && F.tgt ? F.tgt(fx) : undefined; return t !== undefined ? t : (KINDS[fx && fx.kind] || {}).target; };
// 効果の文（まとめた効果は中身から作る）
const fxKindText = fx => KINDS[fx.kind].text(fx.n, fx.into, fx);

/* ---- ATKを変える: 1つの効果「atk」= だれの（to・side）× どうする（op）× いつまで（dur） ----
   to: this（このモンスター）/ one・two・random・n（えらぶ）/ all（全体）/ any（場の1体・お互い）
   side: "me" なら自分のモンスター（ないときは相手）
   op: add（+）/ sub（−）/ set（○にする）/ mul（○倍）/ reset（元の数字に戻す）
   dur: "turn" ならこのターンだけ（+ と − だけ） */
const ATK_OPS = { add: "アップ", sub: "ダウン", set: "○にする", mul: "○倍", reset: "元に戻す" };
const ATK_TO = new Set(["this", "one", "two", "random", "n", "all", "any"]);
const ATK_WHILE_OPS = ["add", "sub", "mul"];
fxForm("atk", {
  label: "ATKを変える", menu: "ATKを変える（＋・−・○にする・○倍・元に戻す）", n: true, target: "opp", text: f => atkText(f),
  targetable: ["one", "two", "random", "all"], sided: true, groups: ["atk", "debuff", "buff"], group: () => "atk", bigN: true, staticOk: true,
  genericN: e => e.op !== "reset", zeroN: e => e.op === "set" || !!e.per, preset: { buff: { side: "me" }, debuff: { op: "sub" } },
  // 場にいる間の ATK は「このモンスター・自分全体・相手全体」×「＋・−・×」だけ（1体えらぶ形は全体にする）
  fix(e, trig){ if (trig === "while"){ if (!ATK_WHILE_OPS.includes(e.op)) e.op = "add"; if (e.to !== "this" && e.to !== "all"){ e.to = "all"; delete e.tn; } delete e.dur; } if (e.op === "mul" && !(e.n > 0)) e.n = 2; fixPickN(e); },
  // 前からある15種類
  legacy: {
    selfAtk: { op: "add", to: "this" }, selfAtkDown: { op: "sub", to: "this" }, atkMul: { op: "mul", to: "this" },
    atkUp: { op: "add", side: "me" }, atkAll: { op: "add", to: "all", side: "me" },
    myAtkDown: { op: "sub", side: "me" }, myAtkDownAll: { op: "sub", to: "all", side: "me" },
    atkDown: { op: "sub" }, atkDownAll: { op: "sub", to: "all" },
    atkDownTmp: { op: "sub", dur: "turn" }, atkDownTmpAll: { op: "sub", to: "all", dur: "turn" },
    atkSet: { op: "set" }, atkSetAll: { op: "set", to: "all" }, atkZero: { op: "set", n: 0 },
    atkReset: { op: "reset", to: "any" },
  },
  fields: { op: v => ATK_OPS[v] ? v : "add", dur: v => v === "turn" ? "turn" : undefined },
  norm(f, L){
    L = L || {};
    const op = ATK_OPS[L.op || f.op] ? L.op || f.op : "add", to = L.to || (ATK_TO.has(f.to) ? f.to : "one"), side = L.side || (f.side === "me" ? "me" : undefined);
    const out = { ...f, op, to, n: L.n != null ? L.n : f.n };
    if (side && to !== "this" && to !== "any") out.side = side; else delete out.side;
    if ((L.dur || f.dur) === "turn" && (op === "add" || op === "sub")) out.dur = "turn"; else delete out.dur;
    return out;
  },
  tgt: f => f.to === "any" ? "any" : undefined,
});
function atkText(f){
  const a = fxNorm({ ...f, kind: "atk" }), n = typeof f.n === "string" && isNaN(+f.n) ? f.n : fmtN(+a.n || 0);
  const w = a.to === "this" ? "このモンスター" : a.to === "any" ? "場のモンスター1体" : toPhrase("atk", a.to, false, a.tn, a.side);
  const body = a.op === "add" ? `${w}のATK+${n}` : a.op === "sub" ? `${w}のATK−${n}` : a.op === "set" ? `${w}のATKを${n}にする` : a.op === "mul" ? `${w}のATKを${a.n || 1}倍にする` : `${w}のATKを、カードに書いてある数字に戻す（効果でのアップ・ダウンをなくす）`;
  return (a.dur === "turn" ? "このターンの間、" : "") + body;
}
/* ---- 場から除去する: 1つの効果「remove」= なにを（zone）× だれの・何枚（to・side）× どうどかす（how） ----
   zone: mon（モンスター）/ st（魔法・罠）/ field（フィールド魔法）/ any（場のカードどれでも）
   to: one・two・random・n（えらぶ）/ all（全部）/ this（このカード）/ others（このカード以外すべて・お互い）/ attacker（攻撃してきたモンスター）
   side: なし＝相手 / "me" 自分 / "both" お互い
   how: destroy（破壊）/ hand（持ち主の手札）/ exile（除外）/ deck（持ち主の山札。pos: top 一番上・bottom 一番下・shuffle 混ぜる）/ grave（墓地へ送る。破壊あつかいにしない）
   破壊だけが「破壊されたとき」の効果などを起こすので、どかし方はまとめずに選べるようにしている */
const RM_ZONE = { mon: "モンスター", st: "魔法・罠", field: "フィールド魔法", any: "場のカード", mana: "マナゾーンのカード", anyMana: "場とマナゾーンのカード" };
// 場のカード（モンスター・魔法罠・待機中の装備）を含むか / マナゾーンのカードを含むか
const rmBoard = z => z === "any" || z === "anyMana", rmMana = z => z === "mana" || z === "anyMana";
const RM_HOW = { destroy: "破壊", hand: "手札に戻す", exile: "除外", deck: "山札に戻す", grave: "墓地へ送る", shield: "シールドに置く" };
const RM_POS = { top: "一番上", bottom: "一番下", shuffle: "シャッフル" };
const RM_TO = new Set(["one", "two", "random", "n", "all", "this", "others", "attacker", "oppPick"]);
fxForm("remove", {
  label: "場から除去する", menu: "場から除去する（破壊・手札に戻す・除外・山札・墓地）", target: "board", text: f => removeText(f),
  targetable: ["one", "two", "random", "all"], sided: true, groups: ["destroy", "remove", "shield"], group: () => "destroy", preset: { shield: { how: "shield" } },
  atkReply: f => f.to === "attacker", noMf: e => e.zone !== "mon" && e.zone !== "any",
  fix(e){ if (e.to === "attacker" && e.zone !== "mon") e.zone = "mon"; if (e.to === "others") e.zone = "any"; fixPickN(e); },
  // 前からある14種類（removeBoard の rside・rm もこの形に直す）
  legacy: {
    destroy: { zone: "mon" }, destroyAll: { zone: "mon", to: "all" },
    destroyOwn: { zone: "mon", side: "me" }, destroyOwnAll: { zone: "mon", to: "all", side: "me" },
    destroyThis: { zone: "mon", to: "this" }, destroyOthers: { zone: "any", to: "others" },
    destroySt: { zone: "st" }, destroyStRand: { zone: "st", to: "random", tnFromN: true }, destroyStAll: { zone: "st", to: "all" },
    destroyField: { zone: "field" },
    bounce: { zone: "mon", how: "hand" }, bounceAll: { zone: "mon", to: "all", how: "hand" },
    banishMon: { zone: "mon", how: "exile" }, killAtk: { zone: "mon", to: "attacker" }, shieldSend: { zone: "mon", how: "shield" },
    removeBoard: { zone: "any", fromRb: true },
  },
  fields: {
    zone: v => RM_ZONE[v] ? v : "mon", how: v => RM_HOW[v] ? v : "destroy",
    pos: (v, e) => e.how === "deck" ? (RM_POS[v] ? v : "shuffle") : undefined,
    side: v => v === "me" || v === "both" ? v : undefined,
  },
  norm(f, L){
    L = L || {};
    const zone = RM_ZONE[L.zone || f.zone] ? L.zone || f.zone : "mon";
    let how = L.how || f.how, side = L.side || f.side;
    if (L.fromRb){ how = f.rm === "bounce" ? "hand" : f.rm === "banish" ? "exile" : "destroy"; side = f.rside === "me" || f.rside === "both" ? f.rside : undefined; }
    const to = L.to || (RM_TO.has(f.to) ? f.to : "one");
    const out = { ...f, zone: to === "others" ? "any" : zone, to, how: RM_HOW[how] ? how : "destroy" };
    if (L.tnFromN) out.tn = Math.max(1, Math.round(+f.n || 1));
    if (side === "me" || side === "both") out.side = side; else delete out.side;
    if (to === "this" || to === "others" || to === "attacker" || out.zone === "field") delete out.side;
    if (out.how === "deck") out.pos = RM_POS[f.pos] ? f.pos : "shuffle"; else delete out.pos;
    delete out.rm; delete out.rside;
    return out;
  },
  // モンスターを相手か自分から1体えらぶときは前と同じ「opp」（ゾーンの番号）。それ以外は場のカード（"a:sz:0" など）
  tgt: f => f.zone === "mon" && f.side !== "both" ? "opp" : "board",
});
function removeText(f){
  const r = fxNorm({ ...f, kind: "remove" }), unit = r.zone === "mon" ? "体" : "枚", sd = r.side === "me" ? "自分の" : r.side === "both" ? "お互いの" : "相手の", pl = RM_ZONE[r.zone], tn = Math.max(1, Math.round(+r.tn || 1));
  if (r.to === "oppPick"){
    const whose = r.side === "me" ? "こちらの" : r.side === "both" ? "お互いの" : "自分の";
    const vv = r.how === "hand" ? "持ち主の手札に戻す" : r.how === "exile" ? "除外する" : r.how === "shield" ? "持ち主の《シールド》に置く（シールドデッキでなければ墓地へ）" : r.how === "grave" ? "墓地へ送る" : r.how === "deck" ? (r.pos === "top" ? "持ち主の山札の一番上に置く" : r.pos === "bottom" ? "持ち主の山札の一番下に置く" : "持ち主の山札に戻してシャッフルする") : "破壊する";
    return `相手は${whose}${pl}を${tn}${unit}えらび、それを${vv}`;
  }
  const w = r.zone === "field" ? "場のフィールド魔法" : r.to === "this" ? (r.zone === "mon" ? "このモンスター" : "このカード") : r.to === "attacker" ? "攻撃してきたモンスター" : r.to === "others" ? "このカード以外の、お互いの場のカードすべて"
    : r.to === "all" ? `${sd}${pl}すべて` : r.to === "random" ? `ランダムな${sd}${pl}${tn > 1 ? tn + unit : "1" + unit}` : r.to === "two" ? `${sd}${pl}ちがう2${unit}` : r.to === "n" && tn > 1 ? `${sd}${pl}${tn}${unit}` : `${sd}${pl}1${unit}`;
  const v = r.how === "hand" ? "持ち主の手札に戻す" : r.how === "exile" ? "除外する" : r.how === "shield" ? "持ち主の《シールド》に置く（シールドデッキでなければ墓地へ）" : r.how === "grave" ? "墓地へ送る" : r.how === "deck" ? (r.pos === "top" ? "持ち主の山札の一番上に置く" : r.pos === "bottom" ? "持ち主の山札の一番下に置く" : "持ち主の山札に戻してシャッフルする") : "破壊する";
  return `${w}を${v}`;
}
/* ---- 手札をどかす: 1つの効果「handOut」= だれの手札（side）× どれを（to・n・only）× どこへ（how） ----
   side: なし＝相手 / "me" 自分
   to: one（えらぶ。相手の手札は見てえらぶ）/ random（ランダムに n 枚）/ all（すべて）
   only: "nonAtk" ならアタック以外だけ
   how: grave（捨てる）/ exhaust（廃棄）/ deck（持ち主の山札。pos: top・bottom・shuffle）
   捨てるだけが「捨てた枚数」や《スライ》を起こし、廃棄だけが「廃棄されるたび」を起こすのは前と同じ */
const HO_HOW = { grave: "捨てる", exhaust: "廃棄する", deck: "山札に戻す" };
const HO_TO = new Set(["one", "random", "all", "upto"]);
fxForm("handOut", {
  label: "手札をどかす（捨てる・廃棄・山札に戻す）", menu: "手札をどかす（捨てる・捨てさせる・廃棄・山札に戻す）", n: true, text: f => handOutText(f),
  groups: ["hand", "exhaust", "minus"], group: e => e.how === "exhaust" ? "exhaust" : e.side === "me" ? "minus" : "hand",
  preset: { minus: { side: "me" }, exhaust: { side: "me", how: "exhaust" } },
  split: f => f.to === "one", fix(e){ if (e.to === "one" || e.to === "upto") delete e.only; if (e.to === "upto") delete e.n; else if (e.to !== "all" && !(e.n > 0)) e.n = 1; },
  // 前からある9種類
  legacy: {
    selfDisc: { side: "me" }, selfDiscRand: { side: "me", to: "random" }, selfDiscAll: { side: "me", to: "all" },
    exhaustHand: { side: "me", how: "exhaust" }, exhaustRand: { side: "me", to: "random", how: "exhaust" }, exhaustAll: { side: "me", to: "all", how: "exhaust" },
    exhaustNonAtk: { side: "me", to: "all", how: "exhaust", only: "nonAtk" },
    discard: { to: "random" }, discardPeek: {},
  },
  fields: {
    how: v => HO_HOW[v] ? v : "grave", pos: (v, e) => e.how === "deck" ? (RM_POS[v] ? v : "shuffle") : undefined,
    only: v => v === "nonAtk" ? v : undefined, side: v => v === "me" ? v : undefined,
    to: v => v === "random" || v === "all" || v === "upto" ? v : undefined,
  },
  norm(f, L){
    L = L || {};
    const to = L.to || (HO_TO.has(f.to) ? f.to : "one"), how = L.how || f.how, side = L.side || f.side, only = L.only || f.only;
    const out = { ...f, to, how: HO_HOW[how] ? how : "grave" };
    if (side === "me") out.side = "me"; else delete out.side;
    if (only === "nonAtk" && to !== "one" && to !== "upto") out.only = "nonAtk"; else delete out.only;
    if (out.how === "deck") out.pos = RM_POS[f.pos] ? f.pos : "shuffle"; else delete out.pos;
    if (to === "upto") delete out.n; else if (to !== "all" && !(out.n > 0)) out.n = 1;
    delete out.tn;
    return out;
  },
  // えらぶときは前と同じ: 自分の手札（hand）・相手の手札を見て（oppHand）
  tgt: f => f.to === "one" ? (f.side === "me" ? "hand" : "oppHand") : undefined,
});
function handOutText(f){
  const h = fxNorm({ ...f, kind: "handOut" }), me = h.side === "me", n = Math.max(1, +h.n || 1);
  const w = `${me ? "自分" : "相手"}の手札${h.only === "nonAtk" ? "のアタック以外" : ""}`;
  const which = h.to === "upto" ? (me ? "を好きな枚数えらんで" : "を見て、その中から好きな枚数えらんで") : h.to === "all" ? "をすべて" : h.to === "random" ? `をランダムに${n}枚` : me ? `を${n}枚えらんで` : `を見て、その中から${n}枚えらんで`;
  // 手札のカードは、その手札の持ち主の山札へ（「持ち主の」はいらない）
  const v = h.how === "exhaust" ? "廃棄する" : h.how === "deck" ? (h.pos === "top" ? "山札の一番上に置く" : h.pos === "bottom" ? "山札の一番下に置く" : "山札に戻してシャッフルする") : me ? "捨てる" : "捨てさせる";
  if (h.to === "upto"){ const te = v.replace(/する$/, "して").replace(/置く$/, "置いて").replace(/捨てさせる$/, "捨てさせて").replace(/捨てる$/, "捨てて"); return w + which + te + (me ? "もよい（0枚でもよい）" : "もよい"); }
  return w + which + v;
}
/* ---- カードを生む: 1つの効果「gen」= なにを（what）× だれの（who）× どこへ（dest）× 枚数（n） ----
   what: named（名前を指定 into）/ self（このカードのコピー）/ lastAtk（直前に使ったアタックのコピー）/ pick（手札を1枚えらんでコピー）/ random（ランダムなスパイア風カード。sk: attack・skill・power）
   who: me（自分）/ op（相手）/ both（お互い）
   dest: hand（手札）/ deck（山札。pos: top・bottom・shuffle）/ grave（墓地）/ field（場。モンスターは出す〔特殊召喚〕、魔法・罠は伏せてセット）
   free: このターンはコスト0（手札に加えるとき）。when: "next" なら次の自分のターンのはじめに手札へ */
const GEN_WHAT = { named: "名前を指定したカード", self: "このカードのコピー", lastAtk: "直前に使ったアタックのコピー", pick: "手札1枚のコピー", random: "ランダムなスパイア風カード", tag: "タグのついたランダムなカード" };
// タグのランダム: どの種類から（なし＝どれでも）
const GEN_TK = { monster: "モンスター", magic: "魔法", trap: "罠" };
/* ---- 山札の上を見る: 1つの効果「look」= 何枚見て（n）× 1枚をどこへ（keep）× のこりをどこへ（rest） ----
   keep: top（山札の一番上）/ hand（手札に加える）。rest: bottom（山札の一番下）/ grave（墓地へ）/ top（そのまま上に戻す）
   前の「山札の上を見て、1枚を一番上に・のこりを一番下に置く」（scry）はこの形で動く */
const LOOK_KEEP = { top: "山札の一番上に置き", hand: "手札に加え" }, LOOK_REST = { bottom: "山札の一番下に置く", grave: "墓地へ送る" };
fxForm("look", {
  label: "山札の上を見る（並べかえ・諜報・えらんで手札へ）", menu: "山札の上を見る（1枚を上に／手札に、のこりを下に／墓地へ）", n: true, text: f => lookText(f),
  groups: ["deck", "draw"], group: () => "deck",
  legacy: { scry: { keep: "top", rest: "bottom" } },
  fields: { keep: v => v === "hand" ? v : undefined, rest: v => v === "grave" ? v : undefined },
  norm(f, L){ L = L || {}; const out = { ...f, n: Math.max(1, Math.min(10, Math.round(+f.n || 3))) }; const keep = L.keep || f.keep, rest = L.rest || f.rest; if (keep === "hand") out.keep = "hand"; else delete out.keep; if (rest === "grave") out.rest = "grave"; else delete out.rest; return out; },
  tgt: () => "deckTop",
});
function lookText(f){ const r = fxNorm({ ...f, kind: "look" }), n = r.n || 3; return `山札の上から${n}枚を見て、1枚を${LOOK_KEEP[r.keep || "top"]}、のこりを${LOOK_REST[r.rest || "bottom"]}`; }
const GEN_DEST = { hand: "手札", deck: "山札", grave: "墓地", field: "場" };
const GEN_WHO = { me: "自分", op: "相手", both: "お互い" };
fxForm("gen", {
  label: "カードを生む（名前を指定・コピー・ランダム）", menu: "カードを生む（名前を指定・このカードのコピー・ランダム）", n: true, name: true, text: f => genText(f),
  groups: ["make", "summon", "give"], group: e => e.dest === "field" ? "summon" : e.who === "op" ? "give" : "make", preset: { summon: { dest: "field" }, give: { who: "op" } },
  // 次のターンのはじめに加えるのは自分の手札だけ
  fix(e){ if (e.who && e.when) delete e.when; },
  // 前からある15種類
  legacy: {
    genNamed: { what: "named" }, oppGenHand: { what: "named", who: "op" }, oppGenDeck: { what: "named", who: "op", dest: "deck", pos: "shuffle" },
    summonNamed: { what: "named", dest: "field" }, oppSummon: { what: "named", who: "op", dest: "field" }, oppSetNamed: { what: "named", who: "op", dest: "field" },
    copyHand: { what: "self" }, copyDeck: { what: "self", dest: "deck", pos: "shuffle" }, copyGrave: { what: "self", dest: "grave" },
    copyLastAtk: { what: "lastAtk" }, copyPick: { what: "pick", fromCpw: true },
    tagGen: { what: "tag" },
    genAttack: { what: "random", sk: "attack" }, genAttack0: { what: "random", sk: "attack", free: true }, genSkill: { what: "random", sk: "skill" }, genPower: { what: "random", sk: "power" },
  },
  fields: {
    what: v => GEN_WHAT[v] ? v : "named", who: v => v === "op" || v === "both" ? v : undefined, dest: v => GEN_DEST[v] && v !== "hand" ? v : undefined,
    pos: (v, e) => e.dest === "deck" ? (RM_POS[v] ? v : "shuffle") : undefined,
    sk: (v, e) => e.what === "random" ? (["attack", "skill", "power"].includes(v) ? v : "attack") : undefined,
    tk: (v, e) => e.what === "tag" && GEN_TK[v] ? v : undefined,
    free: (v, e) => v && (e.dest || "hand") === "hand" ? true : undefined, when: (v, e) => v === "next" && (e.dest || "hand") === "hand" ? "next" : undefined,
  },
  norm(f, L){
    L = L || {};
    const what = GEN_WHAT[L.what || f.what] ? L.what || f.what : "named", dest = GEN_DEST[L.dest || f.dest] ? L.dest || f.dest : "hand", who = L.who || f.who;
    const out = { ...f, what, dest, n: Math.max(1, Math.round(+f.n || 1)) };
    if (who === "op" || who === "both") out.who = who; else delete out.who;
    if (dest === "deck") out.pos = RM_POS[L.pos || f.pos] ? L.pos || f.pos : "shuffle"; else delete out.pos;
    if (what === "random") out.sk = ["attack", "skill", "power"].includes(L.sk || f.sk) ? L.sk || f.sk : "attack"; else delete out.sk;
    if ((L.free || f.free) && dest === "hand") out.free = true; else delete out.free;
    const when = L.fromCpw ? f.cpw : f.when; if (when === "next" && dest === "hand") out.when = "next"; else delete out.when;
    if (what !== "named" && what !== "tag"){ delete out.into; delete out.intoId; }
    if (what === "tag") delete out.intoId;
    if (what !== "tag" || !GEN_TK[out.tk]) delete out.tk;
    delete out.cpw; delete out.to;
    return out;
  },
  // 手札をえらんでコピーするときだけ、手札をえらぶ
  tgt: f => f.what === "pick" ? "hand" : undefined,
});
function genText(f){
  const g = fxNorm({ ...f, kind: "gen" }), n = g.n || 1, who = GEN_WHO[g.who || "me"];
  const what = g.what === "named" ? `「${g.into || "？"}」` : g.what === "random" ? `ランダムな${SPIRE_LABEL[g.sk] || "アタック"}` : g.what === "tag" ? `タグ「${g.into || "？"}」のついたランダムな${GEN_TK[g.tk] || "カード"}` : g.what === "pick" ? "そのコピー" : GEN_WHAT[g.what];
  // 場に出すときは、名前のカードがモンスターなら「体・出す」、魔法・罠なら「枚・セットする」（わからなければ両方書く）
  const nc = g.dest === "field" && g.what === "named" && g.into && typeof S !== "undefined" && S.cards ? [...S.cards.values()].find(x => x && x.name === g.into) : null, nt = nc ? cardType(nc) : g.what === "random" ? "magic" : g.what === "tag" ? g.tk || "" : "";
  const cnt = n > 1 ? `を${n}${g.dest === "field" && nt === "monster" ? "体" : "枚"}` : "を";
  const where = g.dest === "hand" ? `${who}の手札に加える` : g.dest === "grave" ? `${who}の墓地に加える` : g.dest === "field" ? (nt === "monster" ? `${who}の場に出す（特殊召喚）` : nt === "magic" || nt === "trap" ? `${who}の場にセットする` : `${who}の場に出す（魔法・罠はセットする）`)
    : g.pos === "top" ? `${who}の山札の一番上に置く` : g.pos === "bottom" ? `${who}の山札の一番下に置く` : `${who}の山札に混ぜる`;
  return (g.what === "pick" ? "手札を1枚えらび、" : "") + (g.when === "next" ? "次の自分のターンのはじめに、" : "") + what + cnt + where + (g.free ? "（このターンはコスト0）" : "");
}

/* ---- カードを持ってくる・出す: 1つの効果「fetch」= どこから（from）× なにを（what）× えらび方（pick）× どこへ（dest） ----
   from: deck（山札。取ったあとシャッフル）/ grave（墓地）/ hand（手札）/ ex（EXデッキ）/ mana（マナゾーン）
   what: mon（モンスター）/ magic（魔法）/ trap（罠）/ atk（アタック）/ tag（タグ into のカード）/ any（どれでも）/ self（このカード）
   pick: one（えらぶ）/ random（ランダム）。dest: hand（手札に加える）/ field（場に出す〔特殊召喚〕） */
const FE_FROM = { deck: "山札", grave: "墓地", hand: "手札", ex: "EXデッキ", mana: "マナゾーン" };
const FE_WHAT = { mon: "モンスター", magic: "魔法", trap: "罠", atk: "アタック", tag: "タグのカード", any: "カード", self: "このカード" };
fxForm("fetch", {
  label: "カードを持ってくる・出す（山札・墓地・手札・EX・マナから）", menu: "カードを持ってくる・出す（山札・墓地・手札・EX・マナから）", n: true, name: true, tag: true, text: f => fetchText(f),
  groups: ["fetch", "summon"], group: e => e.dest === "field" ? "summon" : "fetch", preset: { summon: { dest: "field" } }, split: f => f.pick === "one" && f.what !== "self",
  // 前からある17種類
  legacy: {
    searchMon: { from: "deck", what: "mon" }, searchMagic: { from: "deck", what: "magic" }, searchTrap: { from: "deck", what: "trap" },
    tagSearch: { from: "deck", what: "tag" }, tagGraveHand: { from: "grave", what: "tag" },
    revive: { from: "grave", what: "mon" }, graveHand: { from: "grave", what: "any" }, graveAtkToHand: { from: "grave", what: "atk", pick: "random" },
    reborn: { from: "grave", what: "mon", dest: "field" },
    tagSummonHand: { from: "hand", what: "tag", dest: "field" }, tagSummonDeck: { from: "deck", what: "tag", dest: "field" }, tagSummonGrave: { from: "grave", what: "tag", dest: "field" },
    tagSummonEx: { from: "ex", what: "tag", dest: "field" }, exSummon: { from: "ex", what: "any", dest: "field" },
    manaSummon: { from: "mana", what: "manaTag", dest: "field" }, summonSelf: { from: "hand", what: "self", dest: "field" },
  },
  fields: {
    from: v => FE_FROM[v] ? v : "deck", what: v => FE_WHAT[v] ? v : "any", pick: v => v === "random" ? v : undefined, dest: v => v === "field" ? v : undefined,
  },
  norm(f, L){
    L = L || {};
    let what = L.what || f.what; if (what === "manaTag") what = f.into ? "tag" : "mon";
    const from = FE_FROM[L.from || f.from] ? L.from || f.from : "deck", dest = (L.dest || f.dest) === "field" ? "field" : "hand", pick = (L.pick || f.pick) === "random" ? "random" : "one";
    const out = { ...f, from, what: FE_WHAT[what] ? what : "any", pick, dest, n: Math.max(1, Math.round(+f.n || 1)) };
    if (out.what === "self"){ out.from = "hand"; out.dest = "field"; out.pick = "one"; out.n = 1; }
    if (out.from === "hand" && out.dest === "hand") out.dest = "field";
    if (out.dest === "field" && ["magic", "trap", "atk"].includes(out.what)) out.what = "mon";
    if (out.what !== "tag"){ delete out.into; } delete out.intoId; delete out.to;
    return out;
  },
  // えらぶときはカードの一覧（前の「タグのカードをえらぶ」と同じ見た目）。このカード・ランダムはえらばない
  tgt: f => f.pick === "one" && f.what !== "self" ? "tagPick" : undefined,
});
function fetchText(f){
  const r = fxNorm({ ...f, kind: "fetch" }), n = r.n || 1;
  if (r.what === "self") return "このカードを手札から場に出す（特殊召喚）";
  const what = r.what === "tag" ? `「${r.into || "？"}」タグの${r.dest === "field" ? "モンスター" : "カード"}` : r.what === "any" ? (r.dest === "field" ? "モンスター" : "カード") : FE_WHAT[r.what];
  const how = r.pick === "random" ? `ランダムに${n}枚` : `${n}枚えらんで`;
  return `自分の${FE_FROM[r.from]}から${what}を${how}${r.dest === "field" ? "場に出す（特殊召喚）" : "手札に加える"}${r.from === "deck" ? "（山札はシャッフル）" : ""}`;
}
/* ---- 状態を付ける: 1つの効果「status」= どの状態（st）× だれに（side・to・tn）× 得る/失う（op）× いつまで（dur） ----
   st: vuln（弱体）/ weak（脱力）/ charm（魅了）/ str（筋力）/ dex（敏捷）/ intang（霊体）
   弱体・脱力・魅了は、前からある効果（vuln・weak・charm）として動かす（lower）。だれに は前と同じ to（one・n・random・all・mons）
   筋力: p（プレイヤー）/ one・n（モンスターをえらぶ）/ random（ランダムなモンスター）/ mons（モンスター全員）/ all（プレイヤーとモンスター全員）/ this（このモンスター）
         モンスターの筋力は、そのぶん ATK が上がる。dur "turn" は、プレイヤーならそのプレイヤーのターンの終わりまで、モンスターならこのターンの終わりまで
   敏捷・霊体はプレイヤーだけ */
const ST_NAME = { vuln: "弱体", weak: "脱力", charm: "魅了", str: "筋力", dex: "敏捷", intang: "霊体" };
const ST_TO = { vuln: ["one", "two", "n", "random", "all", "mons"], weak: ["one", "two", "n", "random", "all", "mons"], charm: ["one", "two", "n", "random", "all"], str: ["p", "one", "two", "n", "random", "mons", "all", "this"], dex: ["p"], intang: ["p"] };
fxForm("status", {
  label: "状態を付ける（弱体・脱力・魅了・筋力・敏捷・霊体）", menu: "状態を付ける（弱体・脱力・魅了・筋力・敏捷・霊体）", n: true, text: (f, spire) => statusText(f, spire),
  targetable: ["one", "two", "random", "all"], sided: true, groups: ["debuff", "buff"], noMf: e => e.to === "p" || e.to === "this", preset: { buff: { side: "me", st: "str" } },
  group: e => (e.st === "str" || e.st === "dex" || e.st === "intang") && e.side === "me" && e.op !== "sub" ? "buff" : "debuff",
  // 前からある13種類
  legacy: {
    vuln: { st: "vuln" }, vulnAll: { st: "vuln", to: "all" }, weak: { st: "weak" }, weakAll: { st: "weak", to: "all" },
    charm: { st: "charm" }, charmAll: { st: "charm", to: "all" },
    str: { st: "str", side: "me", to: "p" }, strTemp: { st: "str", side: "me", to: "p", dur: "turn" }, oppStr: { st: "str", to: "p" }, oppStrDown: { st: "str", to: "p", op: "sub", dur: "turn" },
    dex: { st: "dex", side: "me", to: "p" }, dexTemp: { st: "dex", side: "me", to: "p", dur: "turn" }, intang: { st: "intang", side: "me", to: "p" },
  },
  fields: {
    st: v => ST_NAME[v] ? v : "vuln", op: (v, e) => v === "sub" && (e.st === "str" || e.st === "dex") ? "sub" : undefined,
    dur: (v, e) => v === "turn" && (e.st === "str" || e.st === "dex") ? "turn" : undefined,
    // 決まりの「だれに」（弱体・脱力・魅了は one、筋力などは p）のときは書かない
    to: (v, e) => (ST_TO[e.st] || []).includes(v) && v !== (ST_TO[e.st] || [])[0] ? v : undefined,
  },
  norm(f, L){
    L = L || {};
    const st = ST_NAME[L.st || f.st] ? L.st || f.st : "vuln", okTo = ST_TO[st];
    let to = L.to || f.to; if (L.to === "all" && f.monOnly) to = "mons"; if (to === "mons" && st === "charm") to = "all";
    if (!okTo.includes(to)) to = okTo[0];
    const out = { ...f, st, to }, side = L.side || f.side; delete out.monOnly;
    if (side === "me" && to !== "this") out.side = "me"; else delete out.side;
    if ((L.op || f.op) === "sub" && (st === "str" || st === "dex")) out.op = "sub"; else delete out.op;
    if ((L.dur || f.dur) === "turn" && (st === "str" || st === "dex")) out.dur = "turn"; else delete out.dur;
    if (!["n", "random", "two"].includes(to)) delete out.tn;
    if (st === "charm") delete out.n; else if (!(out.n > 0)) out.n = st === "str" || st === "dex" ? 20 : 1;
    return out;
  },
  // 弱体・脱力・魅了は前からある効果のまま動かす（スパイアのカードの「モンスター1体（いなければ相手）」などもそのまま）
  // 全員は前の「〜全部」の効果（vulnAll など）にする。モンスター全員だけ（mons）はそれに monOnly を付ける
  lower: f => { if (f.st !== "vuln" && f.st !== "weak" && f.st !== "charm") return f; const { st, op, dur, ...r } = f;
    if (f.to === "all" || f.to === "mons") return { ...r, kind: TO_ALL[st], to: null, ...(f.to === "mons" ? { monOnly: true } : {}) };
    return { ...r, kind: st }; },
  tgt: f => f.st === "str" && ["one", "two", "n", "random"].includes(f.to) ? "opp" : undefined,
});
// 動かすときの形（まとめた形にしたあと、lower があればそれで前からある効果にする）
function fxExec(f){ const n = fxNorm(f), F = n && FX_FORMS[n.kind]; return F && F.lower ? F.lower(n) : n; }
function statusText(f, spire){
  const t = fxNorm({ ...f, kind: "status" }), n = t.n, me = t.side === "me", sd = me ? "自分" : "相手", tn = Math.max(1, +t.tn || 1);
  if (t.st === "vuln" || t.st === "weak" || t.st === "charm") return toText(t.st, n, t.to, spire, t.tn, t.side);
  if (t.st === "str" && t.to !== "p"){
    const w = t.to === "this" ? "このモンスター" : t.to === "mons" ? `${sd}のモンスターすべて` : t.to === "all" ? `${sd}と${sd}のモンスターすべて` : t.to === "random" ? `ランダムな${sd}のモンスター1体${tn > 1 ? `（${tn}回）` : ""}` : `${sd}のモンスター${t.to === "n" || t.to === "two" ? Math.max(2, tn) : 1}体`;
    return `${t.dur === "turn" ? "このターンの間、" : ""}${w}は筋力${t.op === "sub" ? "を" + n + "失う" : n + "を得る"}（モンスターは ATK${t.op === "sub" ? "−" : "+"}${n}）`;
  }
  const when = t.dur === "turn" ? (me ? "このターン、" : "相手の次のターンの終わりまで、") : "";
  return `${when}${sd}は${ST_NAME[t.st]}${t.op === "sub" ? "を" + n + "失う" : n + "を得る"}`;
}

/* ---- 状態を消す（回復）: 1つの効果「cleanse」= だれの（who・to）× なにを（what）× 取り除く/減らす（how） ----
   who: なし＝自分 / "op" 相手。to: p（プレイヤー）/ this（このモンスター）/ one（モンスターをえらぶ）/ mons（モンスター全員）/ all（プレイヤーとモンスター全員）
   what: debuff（デバフすべて: 弱体・脱力・魅了・マイナスの筋力・マイナスの敏捷）/ vuln・weak・charm・str・dex・intang（その状態だけ）
   how: clear（取り除く）/ reduce（n 減らす。筋力・敏捷は 0 に近づける） */
const CL_TO = ["p", "this", "one", "mons", "all"];
fxForm("cleanse", {
  label: "状態を消す（デバフを取り除く・減らす）", menu: "状態を消す（デバフを取り除く・減らす）", n: true, text: f => cleanseText(f),
  sided: true, groups: ["guard"], group: () => "guard", noMf: () => true,
  fields: {
    who: v => v === "op" ? v : undefined, to: v => CL_TO.includes(v) && v !== "p" ? v : undefined,
    what: v => v === "debuff" || ST_NAME[v] ? v : "debuff", how: v => v === "reduce" ? v : undefined,
  },
  norm(f){
    const out = { ...f, to: CL_TO.includes(f.to) ? f.to : "p", what: f.what === "debuff" || ST_NAME[f.what] ? f.what : "debuff", how: f.how === "reduce" && f.what !== "debuff" && f.what !== "charm" ? "reduce" : "clear" };
    if (f.who === "op") out.who = "op"; else delete out.who;
    // 「えらぶ」のための向き（自分のモンスター＝side me）
    if (out.who !== "op") out.side = "me"; else delete out.side;
    if (out.how === "reduce"){ if (!(out.n > 0)) out.n = 1; } else delete out.n;
    return out;
  },
  tgt: f => f.to === "one" ? "opp" : undefined,
});
function cleanseText(f){
  const c = fxNorm({ ...f, kind: "cleanse" }), sd = c.who === "op" ? "相手" : "自分";
  const w = c.to === "this" ? "このモンスター" : c.to === "one" ? `${sd}のモンスター1体` : c.to === "mons" ? `${sd}のモンスターすべて` : c.to === "all" ? `${sd}と${sd}のモンスターすべて` : sd;
  const what = c.what === "debuff" ? "デバフ（弱体・脱力・魅了・マイナスの筋力と敏捷）" : ST_NAME[c.what];
  return c.how === "reduce" ? `${w}の${what}を${c.n}減らす` : `${w}の${what}をすべて取り除く`;
}
/* ---- 行動をしばる: 1つの効果「lock」= なにを（what: atk 攻撃 / use 魔法・罠の発動 / draw ドロー）× だれ（who: this このモンスター / me 自分 / op 相手） ----
   いつまで: その人のターンの終わりまで（いまがその人のターンならこのターン、ちがえば次のその人のターン）。自分なら「このターン」、相手なら「相手の次のターンの終わりまで」 */
const LOCK_WHAT = { atk: "攻撃", use: "魔法・罠の発動", draw: "ドロー" };
fxForm("lock", {
  label: "行動をしばる（攻撃・魔法罠の発動・ドロー）", menu: "行動をしばる（攻撃・魔法罠の発動・ドローをできなくする）", text: f => lockText(f),
  groups: ["debuff", "minus"], group: e => e.who ? "minus" : "debuff", preset: { minus: { who: "me" } },
  // 前からある5種類
  legacy: { thisNoAtk: { what: "atk", who: "this" }, selfNoAtk: { what: "atk", who: "me" }, oppNoAtk: { what: "atk", who: "op" }, oppNoUse: { what: "use", who: "op" }, noDraw: { what: "draw", who: "me" } },
  fields: { what: v => LOCK_WHAT[v] ? v : "atk", who: v => v === "this" || v === "me" ? v : undefined },
  norm(f, L){ L = L || {}; const what = LOCK_WHAT[L.what || f.what] ? L.what || f.what : "atk"; let who = L.who || f.who; if (who !== "this" && who !== "me") who = "op"; if (who === "this" && what !== "atk") who = "me";
    const out = { ...f, what }; if (who === "op") delete out.who; else out.who = who; delete out.n; return out; },
});
function lockText(f){
  const l = fxNorm({ ...f, kind: "lock" });
  if (l.who === "this") return "このモンスターはこのターン攻撃できない";
  const me = l.who === "me", w = me ? "自分" : "相手", when = me ? "このターン、" : "相手の次のターンの終わりまで、";
  return when + (l.what === "atk" ? `${w}のモンスターは攻撃できない` : l.what === "use" ? `${w}は魔法・罠を発動できない` : `${w}はこれ以上カードを引けない`);
}

/* ---- ターンを飛ばす: 1つの効果「skip」= なにを（what: rest このターンの残り / draw ドローステップ / main メインステップ / battle バトルステップ）× だれの（who: me 自分 / op 相手） ----
   rest はいまのターンの残りを飛ばす（だれのターンでも）。draw・main・battle は、その人の「次のターン」の一部を飛ばす（いまがその人のターンなら、その次のその人のターン）
   ドローステップ＝ターンのはじめに1枚引く／メインステップ＝手札のカードを使う（召喚・セット・発動など）／バトルステップ＝モンスターで攻撃する */
const SKIP_WHAT = { rest: "このターンの残り", draw: "ドローステップ", main: "メインステップ", battle: "バトルステップ" };
const SKIP_HELP = { draw: "ターンのはじめにカードを引かない", main: "手札のカードを使えない（召喚・セット・発動など）", battle: "モンスターで攻撃できない" };
fxForm("skip", {
  label: "ターンを飛ばす（このターンの残り・ドロー・メイン・バトルステップ）", menu: "ターンを飛ばす（このターンの残り・ドロー・メイン・バトルステップ）", text: f => skipText(f),
  groups: ["turn", "debuff", "minus"], group: e => e.what === "rest" || !e.what ? "turn" : e.who === "me" ? "minus" : "debuff", preset: { debuff: { what: "battle" }, minus: { what: "draw", who: "me" } }, first: ["turn"],
  // 前からある「このターンの残りを飛ばす」
  legacy: { skipTurn: { what: "rest" } },
  fields: { what: v => SKIP_WHAT[v] ? v : "rest", who: v => v === "me" ? "me" : undefined },
  norm(f, L){ L = L || {}; const what = SKIP_WHAT[L.what || f.what] ? L.what || f.what : "rest"; const out = { ...f, what }; if (what !== "rest" && (L.who || f.who) === "me") out.who = "me"; else delete out.who; delete out.n; return out; },
});
function skipText(f){
  const k = fxNorm({ ...f, kind: "skip" });
  if (k.what === "rest") return "このターンの残りを飛ばす";
  return `${k.who === "me" ? "自分" : "相手"}の次のターンの${SKIP_WHAT[k.what]}を飛ばす（${SKIP_HELP[k.what]}）`;
}

/* ---- LPを増やす・減らす: 1つの効果「lp」= だれの（who: me・op・both）× 回復する／失う（op: heal・lose） ----
   失うはブロックでは防げない（ダメージではない）。失うと「LPを失うたび」などが起きる */
fxForm("lp", {
  label: "LPを回復する・失う", menu: "LPを回復する・失う", n: true, text: f => lpText(f), bigN: true,
  groups: ["guard", "minus"], group: e => !e.who && !e.op ? "guard" : "minus", preset: { minus: { op: "lose" } }, first: ["minus"],
  legacy: { heal: {}, oppHeal: { who: "op" }, loseLp: { op: "lose" } },
  fields: { who: v => v === "op" || v === "both" ? v : undefined, op: v => v === "lose" || v === "leave" ? v : undefined },
  norm(f, L){ L = L || {}; const out = { ...f }, who = L.who || f.who, op = L.op || f.op;
    if (who === "op" || who === "both") out.who = who; else delete out.who; if (op === "lose" || op === "leave") out.op = op; else delete out.op;
    if (!(out.n > 0) && !out.per) out.n = 100; return out; },
});
function lpText(f){ const l = fxNorm({ ...f, kind: "lp" }), w = GEN_WHO[l.who || "me"]; return l.op === "leave" ? `${w}のLPを${l.n}だけ残して払う` : l.op === "lose" ? `${w}のLPを${l.n}失う（ブロックでは防げない）` : `${w}のLPを${l.n}回復する`; }

/* ---- 墓地・山札をあやつる: 1つの効果「deckGrave」= どうする（act）× だれの（who: me・op・both）× えらび方（pick）× 枚数（n） ----
   act: shuf（墓地をすべて山札に戻してシャッフル）/ mill（山札の上から n 枚を墓地へ）/ banish（墓地のカードを除外。pick: one えらぶ・all すべて）/ steal（相手の墓地の一番上を自分の墓地へ） */
const DG_ACT = { shuf: "墓地を山札に戻す", mill: "山札の上を墓地へ送る", banish: "墓地のカードを除外する", steal: "相手の墓地のカードをうばう" };
fxForm("deckGrave", {
  label: "墓地・山札をあやつる（山札に戻す・墓地へ送る・除外・うばう）", menu: "墓地・山札をあやつる（山札に戻す・墓地へ送る・除外・うばう）", n: true, text: f => deckGraveText(f),
  groups: ["deck"], group: () => "deck", split: f => f.act === "banish" && f.pick === "one",
  legacy: {
    graveShuf: { act: "shuf" }, graveShufOpp: { act: "shuf", who: "op" }, graveShufBoth: { act: "shuf", who: "both" },
    mill: { act: "mill" }, millBoth: { act: "mill", who: "both" },
    banishGrave: { act: "banish", who: "op" }, banishGraveAll: { act: "banish", who: "op", pick: "all" }, stealGrave: { act: "steal" },
  },
  fields: { act: v => DG_ACT[v] ? v : "shuf", who: v => v === "op" || v === "both" ? v : undefined, pick: (v, e) => e.act === "banish" && v === "all" ? "all" : undefined },
  norm(f, L){ L = L || {};
    const act = DG_ACT[L.act || f.act] ? L.act || f.act : "shuf", pick = act === "banish" && (L.pick || f.pick) === "all" ? "all" : "one";
    let who = L.who || f.who; if (who !== "op" && who !== "both") who = "me"; if (act === "steal") who = "op"; if (act === "banish" && pick === "one" && who === "both") who = "op";
    const out = { ...f, act, pick }; if (who === "me") delete out.who; else out.who = who;
    if (act === "shuf" || (act === "banish" && pick === "all")) delete out.n; else if (!(out.n > 0)) out.n = 1;
    if (act !== "banish") delete out.pick; return out; },
  tgt: f => f.act === "banish" && f.pick === "one" ? "tagPick" : undefined,
});
function deckGraveText(f){
  const d = fxNorm({ ...f, kind: "deckGrave" }), w = GEN_WHO[d.who || "me"];
  if (d.act === "shuf") return `${w}の墓地のカードをすべて山札に戻してシャッフルする`;
  if (d.act === "mill") return `${w}の山札の上から${d.n}枚を墓地に送る`;
  if (d.act === "steal") return `相手の墓地の一番上のカード${d.n}枚を自分の墓地に移す`;
  return d.pick === "all" ? `${w}の墓地のカードをすべて除外する` : `${w}の墓地のカードを${d.n}枚えらんで除外する`;
}
// 追加コスト: LPを払う / 手札を捨てる / 最大マナを減らす（払えないと使えない）
const USE_COND_WHERE = { field: "自分の場", grave: "自分の墓地", hand: "自分の手札", mana: "自分のマナゾーン" };
function useCondsOf(c){ return c && Array.isArray(c.useConds) ? c.useConds.filter(x => x && USE_COND_WHERE[x.where] && Number.isFinite(+x.n) && +x.n > 0).slice(0, 12).map(x => ({ where: x.where, attr: String(x.attr || "").trim(), n: Math.max(1, Math.floor(+x.n)) })) : []; }
const useCondPart = x => `${USE_COND_WHERE[x.where]}に${x.attr ? x.attr + "属性の" : ""}カードが${x.n}枚以上`;
function useCondText(c){ const L = useCondsOf(c); return L.length ? "【発動条件】" + L.map(useCondPart).join("、かつ") : ""; }
const payLpOf = c => c && c.payLp > 0 ? Math.round(+c.payLp) : 0;
// タグ: free words on a card (c.tags), used by effects, conditions and costs
const tagsOf = c => c && Array.isArray(c.tags) ? c.tags.filter(Boolean) : [];
const hasTag = (id, tag) => !!tag && tagsOf(card(id)).includes(tag);
const parseTags = s => [...new Set(String(s || "").split(/[\s,、，#＃]+/).map(t => t.trim()).filter(Boolean))].slice(0, 8);
const payDiscOf = c => c && c.payDisc > 0 ? Math.round(+c.payDisc) : 0;
// 「手札をすべて捨てる」 (payDisc -1): the rest of the hand goes, however many that is (0 is fine too)
const payDiscAll = c => !!(c && +c.payDisc === -1);
const payMaxOf = c => c && c.payMax > 0 ? Math.round(+c.payMax) : 0;
// スペルブースト（コスト）・G・ゼロ・探査（＋そのほかの使い方）
const invFrom = c => { const f = c && c.invade && Array.isArray(c.invade.from) ? c.invade.from.filter(x => ["hand", "grave", "mana", "field"].includes(x)) : []; return f.length ? f : ["hand"]; };
const twOf0 = c => c && c.tw && typeof c.tw === "object" && !c.twOf && cardType(c) === "monster" ? c.tw : null;
function costMechText(c){
  if (!c) return ""; const L = [];
  if (+c.sbCost > 0) L.push(`【スペルブースト】手札にある間、自分が魔法を使うたびに、このカードのコスト−${c.sbCost}`);
  if (c.gz && c.gz.where === "none") L.push("【G・ゼロ】いつでもコストを払わずに使える");
  else if (c.gz && String(c.gz.name || "").trim()){ const g = c.gz, n = Math.max(1, +g.cnt || 1); L.push(`【G・ゼロ】自分の${WHERE[g.where] || WHERE.field}に${g.match === "part" ? `名前に「${g.name}」が入ったカード` : g.match === "exact" ? `「${g.name}」` : `タグ「${g.name}」のカード`}が${n > 1 ? n + "枚以上" : ""}あれば、コストを払わずに使える`); }
  if (c.revG != null && cardType(c) === "magic") L.push(`【逆転劇 ${+c.revG || 0}】相手のモンスターが自分に直接攻撃するとき、その攻撃中に1回、手札からこのカードをコストを払わずに使ってよい。そうしたら、次の自分のターンのはじめにマナを${+c.revG || 0}払う。払えなければ、自分はゲームに負ける`);
  if (+c.mgg > 0) L.push(+c.mgg === 1 ? "【マスターG・G・G】自分の手札がこのカードだけなら、コストを払わずに使える" : `【マスターG・G・G】自分の手札がこのカードをふくめて${+c.mgg}枚以下なら、コストを払わずに使える`);
  if (c.delve) L.push("【探査】マナで払いきれないぶん、自分の墓地のカードを1枚除外するごとにコスト−1");
  const hit = r => r && r.match === "exact" ? `「${r.name}」` : r && r.match === "part" ? `名前に「${r.name}」が入った` : `タグ「${r && r.name}」の`;
  if (c.cycle) L.push(`【サイクリング ${+c.cycle.n || 0}】手札からこのカードを捨てて、カードを1枚引く${+c.cycle.n > 0 ? `（マナ${+c.cycle.n}）` : ""}`);
  if (c.invade && c.invade.name && cardType(c) === "monster"){ const fr = invFrom(c), sc = fr.some(x => x !== "hand"), w = fr.map(x => ({ hand: "手札", grave: "墓地", mana: "マナゾーン", field: "場" })[x]).join("・"); L.push(`【${sc ? "S級侵略" : "侵略"}】自分の${hit(c.invade)}モンスターが攻撃するとき、${w}からこのカードをそのモンスターの上に重ねて出してよい（そのまま攻撃する）`); }
  if (c.atkChance && c.atkChance.name && cardType(c) === "magic") L.push(`【アタック・チャンス】自分の${hit(c.atkChance)}モンスターが攻撃するとき、手札からこのカードをコストを払わずに使ってよい`);
  if (c.graveSum && cardType(c) === "monster") L.push(`【墓地から】自分のターンに、マナを${+c.graveSum.n || 0}払って、墓地からこのカードを特殊召喚できる`);
  if (c.cryst && cardType(c) === "monster") L.push(`【結晶 ${+c.cryst.n || 0}】マナを${+c.cryst.n || 0}払って、魔法・罠ゾーンにカウントダウン${+c.cryst.k || 2}で置ける。0になったら場に出る`);
  if (c.countdown && (cardType(c) === "magic" || cardType(c) === "trap")) L.push(`【カウントダウン ${+c.countdown}】自分のターンのはじめに1減る。0になったら破壊される`);
  if (c.psychic && cardType(c) === "monster") L.push("【超次元】EXデッキに入る。場を離れるときは、かわりにEXデッキに戻る");
  if (c.tax && +c.tax.n > 0) L.push(`【コスト増加】このカードが場にある間、相手の${{ magic: "魔法", monster: "モンスター", trap: "罠" }[c.tax.what] || "カード"}のコスト+${+c.tax.n}`);
  { const t = twOf0(c); if (t && t.accel) L.push("【アクセラレート】モンスターのコストが払えないときだけ、魔法側として使える"); }
  return L.join("。");
}
// 革命チェンジ
// 進化（デュエマ風）
const DM_EVO_W = r => r.match === "part" ? `名前に「${r.name}」が入った` : r.match === "exact" ? `「${r.name}」という名前の` : `タグ「${r.name}」の`;
function dmEvoText(c){ const r = c && cardType(c) === "monster" && c.dmEvo; if (!r || !String(r.name || "").trim()) return ""; return `【進化】自分の${DM_EVO_W(r)}モンスター1体の上に重ねて召喚する（出たターンから攻撃できる。場をはなれるときは、下に重なったカードもいっしょに墓地へ）`; }
// 無月の門（デュエマ風）
const mugOf = c => { const g = c && cardType(c) === "monster" && c.mugetsu; if (!g || !String(g.name || "").trim()) return null; return { match: g.match || "tag", name: String(g.name).trim(), nf: Math.max(0, Math.min(5, +g.nf || 0)), ng: Math.max(0, Math.min(10, +g.ng || 0)) }; };
function mugText(c){ const g = mugOf(c); if (!g) return ""; const w = DM_EVO_W(g), L = [g.nf ? `場の${w}モンスター${g.nf}体` : "", g.ng ? `墓地の${w}カード${g.ng}枚` : ""].filter(Boolean); return `【無月の門】自分の${w}モンスターが場に出たとき、自分の${L.join("と")}を選び、このカードを手札か墓地から、それら${g.nf + g.ng}枚の上に重ねてコストを払わずに召喚してよい（召喚の回数には数えない。出たターンは攻撃できない。場をはなれるときは、下に重なったカードもいっしょに墓地へ）`; }
function revoText(c){ const r = c && cardType(c) === "monster" && c.revo; if (!r || !String(r.name || "").trim()) return ""; return `【革命チェンジ】自分の${r.match === "part" ? `名前に「${r.name}」が入った` : r.match === "exact" ? `「${r.name}」という名前の` : `タグ「${r.name}」の`}モンスターが攻撃するとき、手札のこのカードと入れかえてよい（入れかえたモンスターは手札にもどり、このカードがそのまま攻撃する）`; }
function extraCostText(c){ const L = [payLpOf(c) ? `LPを${payLpOf(c)}払う` : "", payDiscAll(c) ? "手札をすべて捨てる" : payDiscOf(c) ? `手札${c.payDiscTag ? `のタグ「${c.payDiscTag}」のカード` : ""}を${payDiscOf(c)}枚捨てる` : "", payMaxOf(c) ? `最大マナを${payMaxOf(c)}減らす` : "", ctrCostText(payCtrOf(c))].filter(Boolean); return L.length ? "【コスト】" + L.join("、") : ""; }
// 発動タイミング（罠・速攻魔法）: 決めておくと、そのときにしか発動できない
const WHEN_LABEL = { attacked: "相手が攻撃してきたとき", oppUse: "相手がカードを発動したとき", oppSummon: "相手がモンスターを召喚・特殊召喚したとき", oppEnd: "相手のターンの終わり" };
const WHEN_ORDER = ["attacked", "oppSummon", "oppUse", "oppEnd"];
function whenOf(c){ const t = c && cardType(c); return c && (t === "trap" || t === "magic") && !c.field && WHEN_LABEL[c.when] ? c.when : ""; }
function whenText(c){ const w = whenOf(c); return w ? `【${WHEN_LABEL[w]}に発動できる】` : ""; }
// 融合モンスター: materials {m: "name"|"tag"|"any", v}
function fusionMatText(x){ return x.m === "any" ? "モンスター" : x.m === "tag" ? `タグ「${x.v || "？"}」のモンスター` : `「${x.v || "？"}」`; }
function fusionText(c){ return c && cardType(c) === "monster" && Array.isArray(c.fusion) && c.fusion.length ? `【融合】${c.fusion.map(fusionMatText).join("＋")}` : ""; }
const spOptText = c => !c ? "" : [c.strig && cardType(c) !== "equip" ? "《S・トリガー》" : "", c.flashback && cardType(c) === "magic" ? "《フラッシュバック》" : "", (cardType(c) === "magic" || cardType(c) === "trap") && +c.kick > 0 ? (c.kickAuto ? `《エンハンス》（${+c.kick}）` : `《キッカー》（${+c.kick}）`) : ""].join("");
function fxText(c, detail = false){ const t = fxTextB(c, detail), k = c ? (cascadeOn(c) ? "《続唱》" + (c.cascT === "monster" ? "（モンスター）" : c.cascT === "magic" ? "（魔法）" : "") : "") + glKw(c) + hfKw(c) + (c.innate ? "《天賦》" : "") + (c.retain ? "《保留》" : "") + (c.ethereal ? "《エセリアル》" : "") + (c.sly ? (cardType(c) === "monster" ? "《マッドネス》" : "《スライ》") : "") : ""; return k ? k + (t ? (detail ? "。\n" : "。") + t : "") : t; }
function fxTextB(c, detail = false){ return (c && c.token && cardType(c) !== "monster" ? "【トークン】" : "") + (c && c.ex && cardType(c) !== "monster" ? "【EX】" : "") + (c && !c.noUse ? whenText(c) : "") + [fieldAbilityText(c), fusionText(c) ? fusionText(c) + (isCf(c) ? "（自分の場の素材を墓地へ送れば、「融合」なしでEXデッキから出せる）" : "（「融合召喚」の効果でだけ出せる）") : "", sxText(c), twText(c), c && c.mland ? "【《土地》】発動できない。マナゾーンに置くと、置いたターンからマナとして使える（多色でもタップしない）" : c && c.noUse && (cardType(c) === "magic" || cardType(c) === "trap") ? "このカードは発動できない" : "", isPersist(c) ? "【永続】使ったあとも場に残る" : "", spOptText(c), isField(c) ? `【フィールド】お互いに1枚だけ場に置ける（新しいフィールドが出ると、前のフィールドは墓地へ）。${fieldMine(c) ? "効果は出した人にだけ効く" : "効果はお互いに効く"}` : "", useCondText(c), extraCostText(c), costMechText(c), dmEvoText(c), mugText(c), revoText(c), tribText(c), massText(c), anySumText(c), atkCondText(c), ssText(c), fxText0(c, detail)].filter(Boolean).join(detail ? "。\n" : "。"); }
/* ================= effect blocks: いつ / もし / なにを / ちがったら =================
   c.blocks = [{ trig, conds: [{k, op, n | name, where, match | text}], join: "and"|"or", then: [{kind, n, to}], else: [...] }]
   Older cards (c.fx + c.combo) are read as blocks too, so everything below runs on blocks. */
const COND_DEFS = {
  lp:       { label: "自分のLP", who: "自分のLPが", unit: "", val: (st, s) => P(st, s).lp },
  oppLp:    { label: "相手のLP", who: "相手のLPが", unit: "", val: (st, s) => P(st, O(s)).lp },
  hand:     { label: "自分の手札の枚数", who: "自分の手札が", unit: "枚", val: (st, s) => P(st, s).hand.length },
  grave:    { label: "自分の墓地の枚数", who: "自分の墓地が", unit: "枚", val: (st, s) => P(st, s).grave.length },
  otherMon: { label: "自分のほかのモンスターの数（このカード以外）", who: "自分のほかのモンスターが", unit: "体", val: (st, s, c, ctx) => P(st, s).mz.filter((m, i) => m && !(ctx && ctx.zone != null && i === ctx.zone)).length },
  myMon:    { label: "自分のモンスターの数", who: "自分のモンスターが", unit: "体", val: (st, s) => P(st, s).mz.filter(Boolean).length },
  manaZ:    { label: "自分のマナゾーンのカードの数（マナの最大）", who: "自分のマナゾーンのカードが", unit: "枚", val: (st, s) => manaCount(P(st, s)) },
  oppManaZ: { label: "相手のマナゾーンのカードの数（マナの最大）", who: "相手のマナゾーンのカードが", unit: "枚", val: (st, s) => manaCount(P(st, O(s))) },
  oppMon:   { label: "相手のモンスターの数", who: "相手のモンスターが", unit: "体", val: (st, s) => P(st, O(s)).mz.filter(Boolean).length },
  mana:     { label: "自分のマナ", who: "自分のマナが", unit: "", val: (st, s) => { const m = P(st, s).mana; return m ? m.cur : 0; } },
  block:    { label: "自分のブロック", who: "自分のブロックが", unit: "", val: (st, s) => P(st, s).block || 0 },
  oppVuln:  { label: "相手の弱体", who: "相手の弱体が", unit: "", val: (st, s) => P(st, O(s)).vuln || 0 },
  lostNow:  { label: "このターンLPを失った回数", who: "このターンLPを失った回数が", unit: "回", val: (st, s) => P(st, s).lostNow || 0 },
  exNow:    { label: "このターン廃棄した枚数", who: "このターン廃棄したカードが", unit: "枚", val: (st, s) => P(st, s).exhaustedNow || 0 },
  exile:    { label: "廃棄札の枚数", who: "廃棄札のカードが", unit: "枚", val: (st, s) => (P(st, s).exile || []).length },
  atkNow:   { label: "このターン使ったアタックの枚数", who: "このターン使ったアタックが", unit: "枚", val: (st, s) => P(st, s).atkNow || 0 },
  myStr:    { label: "自分の筋力", who: "自分の筋力が", unit: "", val: (st, s) => P(st, s).str || 0 },
  sameHand: { label: "手札のこのカードの枚数", who: "手札にこのカードが", unit: "枚", val: (st, s, c, ctx) => P(st, s).hand.filter(id => id === c.id).length + (ctx && ctx.fromHand ? 1 : 0) },
  card:     { label: "特定のカードがある" },
  costDeck: { label: "自分がコストデッキを使っている" },
  attrMon:  { label: "場（かマナゾーン）の○属性のカードの数（マナ武装）", who: "", unit: "体", val: (st, s, c, ctx, x) => attrMonN(st, s, x && x.side, x && x.attr) },
  myLv:     { label: "このモンスターのレベル", who: "このモンスターのレベルが", unit: "", val: (st, s, c) => lvOf(c) },
  glOn:     { label: "このモンスターがGリンクしている（ゴッドリンク用）", gl: true },
  hfN:      { label: "このカードにフュージョンしたカードの枚数（フュージョン用）", who: "このカードにフュージョンしたカードが", unit: "枚", hf: true, val: (st, s, c, ctx) => hfCount(st, ctx) },
  hfTimes:  { label: "このカードにフュージョンした回数（フュージョン用）", who: "このカードにフュージョンした回数が", unit: "回", hf: true, val: (st, s, c, ctx) => hfTimesOf(st, ctx) },
  hfTotal:  { label: "この試合で自分がフュージョンした回数", who: "この試合で自分がフュージョンした回数が", unit: "回", val: (st, s) => P(st, s).hfTotal || 0 },
  fuseN:    { label: "今フュージョンしたカードの枚数（「フュージョンしたとき」用）", who: "今フュージョンしたカードが", unit: "枚", fuse: true, val: (st, s, c, ctx) => (ctx && ctx.fuseN) || 0 },
  ask:      { label: "質問して「はい」と答えた" },
  used:     { label: "使ったカード（「魔法・罠が発動したとき」「カードが使われたとき」用）" },
  die:      { label: "サイコロの目（「まず」でサイコロを振ったとき）", who: "サイコロの目が", unit: "", roll: true, val: (st, s, c, ctx) => ctx && ctx.roll && ctx.roll.kind === "die" ? ctx.roll.v : 0 },
  stronger: { label: "このモンスターよりATKが高いモンスターがいる・いない" },
  coinH:    { label: "コインが表（「まず」でコインを投げたとき）", roll: true },
  gjWin:    { label: "ガチンコ・ジャッジに勝った（「まず」でガチンコ・ジャッジしたとき）", gj: true },
  gjLose:   { label: "ガチンコ・ジャッジに負けた（「まず」でガチンコ・ジャッジしたとき）", gj: true },
  coinT:    { label: "コインが裏（「まず」でコインを投げたとき）", roll: true },
  heads:    { label: "コインの表の枚数（「まず」でコインを何回か投げたとき）", who: "コインの表が", unit: "枚", roll: true, val: (st, s, c, ctx) => ctx && ctx.roll && ctx.roll.kind === "coin" ? ctx.roll.v : 0 },
  tails:    { label: "コインの裏の枚数（「まず」でコインを何回か投げたとき）", who: "コインの裏が", unit: "枚", roll: true, val: (st, s, c, ctx) => ctx && ctx.roll && ctx.roll.kind === "coin" ? (ctx.roll.n || 1) - ctx.roll.v : 0 },
  kicked:   { label: "キッカーを払った（キッカーのあるカード用）" },
  ctr:      { label: "カウンターの数", who: "カウンターが", unit: "個", val: () => 0 },
  discNow:  { label: "このターン捨てたカードの枚数", who: "このターン捨てたカードが", unit: "枚", val: (st, s) => P(st, s).discNow || 0 },
  handF:    { label: "手札の○の枚数（種類・名前でしぼれる）", who: "手札のカードが", unit: "枚", val: (st, s, c, ctx, x) => P(st, s).hand.filter(id => usedMatch(card(id), x && x.pf, x && x.pfn)).length },
  drawn:    { label: "直前の効果で引いたカードのうち○の枚数", who: "引いたカードが", unit: "枚", val: (st, s, c, ctx, x) => (P(st, s).lastDrawn || []).filter(id => usedMatch(card(id), x && x.pf, x && x.pfn)).length },
  played:   { label: "連携：このターン使ったカードの枚数（このカードもふくむ）", who: "このターン使ったカードが", unit: "枚", val: (st, s) => P(st, s).playedNow || 0 },
  maxMana:  { label: "覚醒：自分の最大マナ", who: "自分の最大マナが", unit: "", val: (st, s) => { const m = P(st, s).mana; return m ? m.max : 0; } },
  mass:     { label: "このモンスターの質量の数", who: "このモンスターの質量が", unit: "枚", val: (st, s, c, ctx) => { const m = ctx && ctx.mon && monAt(st, ctx.mon); return m ? (m.mats || []).length : 0; } },
  myShield: { label: "自分のシールドの枚数（シールドデッキでなければ0）", who: "自分のシールドが", unit: "枚", val: (st, s) => (P(st, s).shields || []).length },
  oppShield:{ label: "相手のシールドの枚数（シールドデッキでなければ0）", who: "相手のシールドが", unit: "枚", val: (st, s) => (P(st, O(s)).shields || []).length }
};
const OPS = { ge: "以上", le: "以下", eq: "" };
// 「○1つにつき」: what a number can grow with (ダメージ / ブロック / マナ / 回復, or the number of hits)
// このカードにフュージョンしたカードの枚数: 使ったとき（ctx.hfN）か、場のモンスター（m.hfN）
function hfCount(st, ctx){ if (ctx && ctx.hfN != null) return +ctx.hfN || 0; const m = ctx && ctx.mon ? monAt(st, ctx.mon) : null; return m && m.hfN || 0; }
// このカードにフュージョンした回数（1回に何枚フュージョンしても1回）
function hfTimesOf(st, ctx){ if (ctx && ctx.hfTimes != null) return +ctx.hfTimes || 0; const m = ctx && ctx.mon ? monAt(st, ctx.mon) : null; return m && m.hfTimes || 0; }
// 場の○属性のモンスターの数（side: me 自分 / op 相手 / any お互い）
function attrMonN(st, s, side, attr){ const a = attr || "火"; let n = 0; if (side === "mana") return (P(st, s).manaZ || []).filter(x => x && attrsOf(card(x.c)).includes(a)).length; for (const o of side === "op" ? [O(s)] : side === "any" ? [s, O(s)] : [s]) P(st, o).mz.forEach(m => { if (m && monAttrs(m).includes(a)) n++; }); return n; }
const PER_DEFS = {
  hfN:      { label: "このカードにフュージョンしたカード", u: "1枚", hf: true, val: (st, s, c, t, ctx) => hfCount(st, ctx) },
  hfTimes:  { label: "このカードにフュージョンした回数", u: "1回", hf: true, val: (st, s, c, t, ctx) => hfTimesOf(st, ctx) },
  hfTotal:  { label: "この試合で自分がフュージョンした回数", u: "1回", val: (st, s) => P(st, s).hfTotal || 0 },
  fuseN:    { label: "今フュージョンしたカード", u: "1枚", fuse: true, val: (st, s, c, t, ctx) => (ctx && ctx.fuseN) || 0 },
  myBlock:  { label: "自分のブロック", u: "1", val: (st, s) => P(st, s).block || 0 },
  manaZ:    { label: "自分のマナゾーンのカード", u: "1枚", val: (st, s) => manaCount(P(st, s)) },
  mass5:    { label: "このモンスターの質量5枚", u: "", val: (st, s, c, t, ctx) => { const m = ctx && ctx.mon && monAt(st, ctx.mon); return m ? Math.floor((m.mats || []).length / 5) : 0; } },
  mass:     { label: "このモンスターの質量", u: "1枚", val: (st, s, c, t, ctx) => { const m = ctx && ctx.mon && monAt(st, ctx.mon); return m ? (m.mats || []).length : 0; } },
  strike:   { label: "名前に「ストライク」が入った自分のカード", u: "1枚", val: (st, s) => { const p = P(st, s); return [...p.hand, ...p.deck, ...p.grave].filter(id => /ストライク/.test(card(id).name || "")).length; } },
  tgtVuln:  { label: "対象の弱体", u: "1", val: (st, s, c, t) => { const op = P(st, O(s)); if (typeof t === "string" && t.startsWith("m:")){ const m = op.mz[+t.slice(2)]; return m ? m.vuln || 0 : 0; } return op.vuln || 0; } },
  exile:    { label: "廃棄札のカード", u: "1枚", val: (st, s) => (P(st, s).exile || []).length },
  exN:      { label: "直前の効果で廃棄したカード", u: "1枚", val: (st, s, c, t, ctx) => (ctx && ctx.exN) || 0 },
  tribAtk:  { label: "生贄にしたモンスターのATKの合計", u: "", amt: true, val: (st, s, c, t, ctx) => { const m = ctx && ctx.mon && monAt(st, ctx.mon); return m ? m.tribAtk || 0 : 0; } },
  lpPaid:   { label: "直前に払ったLP", u: "", amt: true, val: (st, s, c, t, ctx) => (ctx && ctx.hit && ctx.hit.lpPaid) || 0 },
  discN:    { label: "直前の効果で捨てた手札", u: "1枚", val: (st, s, c, t, ctx) => (ctx && ((ctx.hit && ctx.hit.discN) || ctx.discN)) || 0 },
  used:     { label: "この試合でこのカードを使った回数（今回をのぞく）", u: "1回", val: (st, s, c) => Math.max(0, ((P(st, s).usedCount || {})[c && c.id] || 0) - 1) },
  lostTotal:{ label: "この試合でLPを失った回数", u: "1回", val: (st, s) => P(st, s).lostTotal || 0 },
  handAtk:  { label: "手札のアタック", u: "1枚", val: (st, s) => P(st, s).hand.filter(id => isAttackCard(card(id))).length },
  atkNow:   { label: "このターン使ったアタック", u: "1枚", old: true, val: (st, s) => P(st, s).atkNow || 0 },
  discNow:  { label: "このターン捨てたカード", u: "1枚", val: (st, s) => P(st, s).discNow || 0 },
  handF:    { label: "手札の○", u: "1枚", val: (st, s, c, t, ctx, fx) => P(st, s).hand.filter(id => usedMatch(card(id), fx && fx.pf, fx && fx.pfn)).length },
  usedNow:  { label: "このターン使ったカード", u: "1枚", val: (st, s, c, t, ctx, fx) => (P(st, s).usedNowIds || []).filter(id => usedMatch(card(id), fx && fx.pf, fx && fx.pfn)).length },
  attrMon:  { label: "自分の場の○属性のモンスター", u: "1体", val: (st, s, c, t, ctx, fx) => attrMonN(st, s, "me", fx && fx.pattr) },
  ctr:      { label: "カウンター", u: "1個", val: (st, s, c, t, ctx, fx) => fx ? ctrCount(st, s, ctx, fx.pctr, fx.pcw) : 0 },
  sbN:      { label: "このカードのスペルブーストの回数", u: "1回", val: (st, s, c) => c ? ((P(st, s).sbLast || {})[c.id] || 0) : 0 },
  die:      { label: "サイコロの出た目", u: "1", val: (st, s, c, t, ctx) => ctx && ctx.roll && ctx.roll.kind === "die" ? ctx.roll.v : 0 },
  heads:    { label: "コインの表", u: "1枚", val: (st, s, c, t, ctx) => ctx && ctx.roll && ctx.roll.kind === "coin" ? ctx.roll.v : 0 },
  tails:    { label: "コインの裏", u: "1枚", val: (st, s, c, t, ctx) => ctx && ctx.roll && ctx.roll.kind === "coin" ? (ctx.roll.n || 1) - ctx.roll.v : 0 },
  myShield: { label: "自分のシールド", u: "1枚", val: (st, s) => (P(st, s).shields || []).length },
  oppShield:{ label: "相手のシールド", u: "1枚", val: (st, s) => (P(st, O(s)).shields || []).length },
  myGrave:  { label: "自分の墓地のカード", u: "1枚", val: (st, s) => (P(st, s).grave || []).length },
  oppGrave: { label: "相手の墓地のカード", u: "1枚", val: (st, s) => (P(st, O(s)).grave || []).length },
  bothGrave:{ label: "お互いの墓地のカード", u: "1枚", val: (st, s) => (P(st, s).grave || []).length + (P(st, O(s)).grave || []).length }
};
const PER_OK = { dmg: true, block: true, manaNow: true, heal: true, draw: true, oppDeckDraw: true, mill: true, discard: true, vuln: true, weak: true, loseLp: true, oppHeal: true, atkUp: true, selfAtk: true, atkAll: true, atkDown: true, str: true, oppDraw: true, exhaustRand: true, manaMax: true, plate: true };
// 「ふえる」はほぼすべての効果で使える（数のない効果は「○1つにつき、もう1回」）
const PER_NO = ["none", "win", "modAdd", "modRep", "modClear", "modName", "synthHand", "synthTo", "extraTurn", "lpSwap"];
const perOk = k => !!KINDS[k] && !PER_NO.includes(k);
const perVal = (st, s, c, fx, t, ctx) => PER_DEFS[fx.per] ? PER_DEFS[fx.per].val(st, s, c, t, ctx, fx) : 0;
// amt: 数そのもの（「○の合計」「払ったLP」）。「○につき」ではなく「＋○」と読む
const perAmt = m => PER_DEFS[m.per].label + ((m.pm ?? 1) !== 1 ? `×${m.pm}` : "");
const perText = m => !m.per || !PER_DEFS[m.per] ? "" : PER_DEFS[m.per].amt && !m.hits ? `（＋${perAmt(m)}）` : m.hits ? (m.hx ? `（${perLab(m)}につき1回。0なら0回）` : `（${perLab(m)}につき、もう1回）`) : `（${perLab(m)}につき+${m.pm ?? 1}）`;
const isNumCond = k => !!(COND_DEFS[k] && COND_DEFS[k].val);
const usedWhat = x => x.match === "magic" ? "魔法" : x.match === "trap" ? "罠" : x.match === "monster" ? "モンスター" : x.match === "equip" ? "装備" : x.match === "tag" ? `タグ「${x.name || "？"}」のカード` : x.match === "part" ? `名前に「${x.name || "？"}」が入ったカード` : x.match === "name" ? `「${x.name || "？"}」` : "なんでも";
function condPhrase(x){
  if (x.k === "card"){ const cnt = +(x.cnt ?? 1), op = x.op === "le" ? "le" : "ge"; return `${x.match === "tag" ? `タグ「${x.name || "？"}」のカード` : x.match === "part" ? `名前に「${x.name || "？"}」が入ったカード` : `「${x.name || "？"}」`}が自分の${WHERE[x.where] || WHERE.field}に${cnt === 1 && op === "ge" ? "ある" : `${cnt}枚${OPS[op]}ある`}`; }
  if (x.k === "ask") return `${x.who === "op" ? "相手が" : ""}「${x.text || "？"}」に「はい」`;
  if (x.k === "costDeck") return "自分がコストデッキを使っている";
  if (x.k === "glOn") return "このモンスターがGリンクしている";
  if (x.k === "stronger") return `${{ me: "自分の場に", any: "場に" }[x.side] || "相手の場に"}このモンスターよりATKが高いモンスターが${x.has === "no" ? "いない" : "いる"}`;
  if (x.k === "coinH") return "コインが表";
  if (x.k === "gjWin") return "ガチンコ・ジャッジに勝った";
  if (x.k === "gjLose") return "ガチンコ・ジャッジに負けた";
  if (x.k === "used"){ const w = { me: "自分が", op: "相手が" }[x.who] || ""; return x.match === "any" || !x.match ? (w ? `${w}使ったカード` : "どのカードでも") : `${w}使ったカードが${usedWhat(x)}`; }
  if (x.k === "coinT") return "コインが裏";
  if (x.k === "kicked") return "キッカーを払っていた";
  if (x.k === "ctr") return `${ctrAtText(x.cw)}の${ctrName(x.ctr)}が${x.n ?? 0}個${x.op in OPS ? OPS[x.op] : OPS.ge}`;
  if (x.k === "handF") return `手札の${usedPfText(x)}が${x.n ?? 0}枚${x.op in OPS ? OPS[x.op] : OPS.ge}`;
  if (x.k === "drawn") return `引いたカードのうち${usedPfText(x)}が${x.n ?? 0}枚${x.op in OPS ? OPS[x.op] : OPS.ge}`;
  if (x.k === "attrMon") return x.side === "mana" ? `【マナ武装】自分のマナゾーンに${x.attr || "火"}属性のカードが${x.n ?? 0}枚${x.op in OPS ? OPS[x.op] : OPS.ge}` : `${{ me: "自分の場の", op: "相手の場の" }[x.side] || "場の"}${x.attr || "火"}属性のモンスターが${x.n ?? 0}体${x.op in OPS ? OPS[x.op] : OPS.ge}`;
  const d = COND_DEFS[x.k]; return `${d.who}${x.n ?? 0}${d.unit}${x.op in OPS ? OPS[x.op] : OPS.ge}`;
}
const condsText = b => b.conds && b.conds.length ? b.conds.map(condPhrase).join(b.join === "or" ? "か、" : "、かつ") + "なら、" : "";
// how many monsters on `side` have more ATK than this monster (the one on the field, or the card's own ATK)
function strongerCount(st, s, c, ctx, side){
  const ref = ctx && ctx.mon ? monAt(st, ctx.mon) : ctx && ctx.zone != null ? P(st, s).mz[ctx.zone] : null;
  const a = ref ? atkOf(ref) : c && cardType(c) === "monster" ? baseAtk(c) : 0;
  let n = 0; for (const o of side === "me" ? [s] : side === "any" ? [s, O(s)] : [O(s)]) P(st, o).mz.forEach(m => { if (m && m !== ref && atkOf(m) > a) n++; });
  return n;
}
function condMet(st, s, c, x, ctx){
  if (x.k === "kicked") return !!(ctx && ctx.kicked);
  if (x.k === "costDeck") return !!P(st, s).mana;
  if (x.k === "glOn"){ const m = ctx && ctx.mon ? monAt(st, ctx.mon) : ctx && ctx.zone != null ? P(st, s).mz[ctx.zone] : null; if (!m) return false; for (const o of ["a", "b"]){ const i = P(st, o).mz.indexOf(m); if (i >= 0) return glGroup(st, o, i).length > 1; } return false; }
  if (x.k === "stronger"){ const n = strongerCount(st, s, c, ctx, x.side || "op"); return x.has === "no" ? n === 0 : n > 0; }
  if (x.k === "used"){
    const u = ctx && ctx.used; if (!u) return false;
    if (x.who === "me" && u.s !== s) return false; if (x.who === "op" && u.s === s) return false;
    const uc = card(u.c), t = cardType(uc), w = String(x.name || "").trim();
    if (x.match === "magic") return t === "magic"; if (x.match === "trap") return t === "trap"; if (x.match === "monster") return t === "monster"; if (x.match === "equip") return t === "equip"; if (x.match === "any" || !x.match) return true;
    if (!w) return false;
    if (x.match === "tag") return tagsOf(uc).includes(w); if (x.match === "part") return normQ(uc.name).includes(normQ(w));
    return normQ(uc.name).trim() === normQ(w).trim() || plainRuby(uc.nameRuby || "") === w;
  }
  if (x.k === "gjWin" || x.k === "gjLose") return !!(ctx && ctx.roll && ctx.roll.kind === "gj" && ctx.roll.v === (x.k === "gjWin" ? 1 : 0));
  if (x.k === "coinH" || x.k === "coinT") return !!(ctx && ctx.roll && ctx.roll.kind === "coin" && ctx.roll.v === (x.k === "coinH" ? ctx.roll.n || 1 : 0));
  if (x.k === "card"){ if (!x.name) return false; const v = comboCount(st, s, { name: x.name, where: WHERE[x.where] ? x.where : "field", match: x.match === "part" || x.match === "tag" ? x.match : "exact" }, { ...(ctx || {}), zone: null, eqU: null }), n = Math.max(0, +(x.cnt ?? 1)); return x.op === "le" ? v <= n : v >= n; }
  if (x.k === "ctr"){ const v = ctrCount(st, s, ctx, x.ctr, x.cw), n = +x.n || 0; return x.op === "le" ? v <= n : x.op === "eq" ? v === n : v >= n; }
  const d = COND_DEFS[x.k]; if (!d || !d.val) return true;
  const v = d.val(st, s, c, ctx, x), n = +x.n || 0;
  return x.op === "le" ? v <= n : x.op === "eq" ? v === n : v >= n;
}
function normTrig(c, trig){
  if (c && c.ctrCard) return CTR_TRIGS.includes(trig) ? trig : "ctrOn";
  if (c && c.relicView) return RELIC_TRIGS.includes(trig) ? trig : "gain";
  const t = cardType(c);
  if (trig === "fuse" && t === "magic" && !isPersist(c) && !isField(c)) return "fuse";
  if (t === "monster"){ const k = OLD_TRIG[trig] || trig; return MON_TRIGS.includes(k) ? k : "summon"; }
  if (t === "equip") return EQ_TRIGS.includes(trig) ? trig : "attach";
  if (isField(c)) return FIELD_TRIGS.includes(trig) ? trig : "use";
  if (isPersist(c)) return PERSIST_TRIGS.includes(trig) ? trig : "use";
  return "use";
}
// カードを書きかえる: だれの・どこの・どのカードを（mt）、なにを足す／上書きする（gk・gn）、新しい名前（nm）
const GRANT_KINDS = ["draw", "dmg", "heal", "block", "vuln", "weak", "discard", "manaNow", "str", "atkUp", "atkAll", "destroy", "oppDraw", "loseLp", "noDraw", "exhaustRand"];
// どのカードを: だれの（自分／相手）・どこの（手札／山札／両方）・どう（1枚えらぶ／すべて／ランダムに○枚／名前を指定）
const MOD_LEGACY = { myHandPick: ["me", "hand", "pick"], myHandAll: ["me", "hand", "all"], myDeckAll: ["me", "deck", "all"], myDeckRand: ["me", "deck", "rand"], myNamed: ["me", "both", "named"], opHandAll: ["op", "hand", "all"], opHandRand: ["op", "hand", "rand"], opDeckAll: ["op", "deck", "all"], opDeckRand: ["op", "deck", "rand"], opNamed: ["op", "both", "named"] };
function modT(e){
  const lg = e && !e.ms && MOD_LEGACY[e.mt];
  const side = lg ? lg[0] : e && e.ms === "op" ? "op" : "me", place = lg ? lg[1] : e && ["hand", "deck", "both", "last"].includes(e.mpl) ? e.mpl : "hand";
  if (place === "last") return { side, place, scope: "last" };
  let scope = lg ? lg[2] : e && ["pick", "all", "rand", "named"].includes(e.mc) ? e.mc : "pick";
  if (scope === "pick" && !(side === "me" && place === "hand")) scope = "rand";
  return { side, place, scope };
}
function modTargetText(e){
  const T = modT(e), n = (e && e.mn) || 1, nm = (e && e.into) || "？", who = T.side === "me" ? "自分" : "相手", where = { hand: "手札", deck: "山札", both: "手札と山札" }[T.place];
  if (T.scope === "last") return "直前に発動したカード";
  return T.scope === "pick" ? `${who}の手札のカード1枚` : T.scope === "all" ? `${who}の${where}のカードすべて` : T.scope === "rand" ? `${who}の${where}のランダムなカード${n}枚` : `${who}の${where}の「${nm}」すべて`;
}
function grantText(e){ if (e && e.ge && KINDS[e.ge.kind] && !KINDS[e.ge.kind].mod) return effsText({ type: "magic" }, [cleanEff(e.ge)].filter(Boolean)); const k = e && e.gk && KINDS[e.gk] && !KINDS[e.gk].mod ? e.gk : "draw"; return KINDS[k].text(e && e.gn || (smallN(k) ? 1 : 100)); }
// 「すべて」系の効果を、コストやATKでしぼる（「自分の手札の枚数以下のコストを持つ相手のモンスターすべて」など）
const MF_KINDS = ["destroyAll", "bounceAll", "destroyOwnAll", "charmAll", "atkAll", "atkDownAll", "atkDownTmpAll", "dmgAll", "vulnAll", "weakAll", "atkSetAll"];
const MF_K = { cost: "コスト", atk: "ATK", lv: "レベル", attr: "属性" };
const MF_BY = {
  n:        { label: "数を決める" },
  hand:     { label: "自分の手札の枚数", val: (st, s) => P(st, s).hand.length },
  grave:    { label: "自分の墓地の枚数", val: (st, s) => P(st, s).grave.length },
  deck:     { label: "自分の山札の枚数", val: (st, s) => P(st, s).deck.length },
  myMon:    { label: "自分のモンスターの数", val: (st, s) => P(st, s).mz.filter(Boolean).length },
  maxMana:  { label: "自分の最大マナ", val: (st, s) => { const m = P(st, s).mana; return m ? m.max : 0; } },
  oppHand:  { label: "相手の手札の枚数", val: (st, s) => P(st, O(s)).hand.length },
  oppGrave: { label: "相手の墓地の枚数", val: (st, s) => P(st, O(s)).grave.length },
  oppMon:   { label: "相手のモンスターの数", val: (st, s) => P(st, O(s)).mz.filter(Boolean).length },
  myLp:     { label: "自分のLP", val: (st, s) => Math.max(0, P(st, s).lp) },
  oppLp:    { label: "相手のLP", val: (st, s) => Math.max(0, P(st, O(s)).lp) }
};
const mfAble = m => !!(m && !(FX_FORMS[m.kind] && FX_FORMS[m.kind].noMf && FX_FORMS[m.kind].noMf(m)) && (MF_KINDS.includes(m.kind) || (!!FX_FORMS[m.kind] && m.to === "all") || m.kind === "revive" || m.kind === "reborn" || (TO_ALL[m.kind] && (m.to === "all" || m.to === "mons")) || (m.kind === "giveAttr" && m.aw !== "self")
  || ((!m.to || m.to === "one" || m.to === "two" || m.to === "random") && !hitsPlayer(m.kind) && (TARGETABLE[m.kind] || ["opp", "mine"].includes((KINDS[m.kind] || {}).target)))));
const pctWord = n => { n = Math.max(1, Math.min(100, Math.round(+n || 0))); return n % 10 ? `${n}%` : n === 100 ? "すべて" : `${n / 10}割`; };
const labList = () => ["all", ...Object.keys(ABS).filter(k => ABS[k].only !== "eq")];
const labKey = e => e && (e.ab === "all" || (ABS[e.ab] && ABS[e.ab].only !== "eq")) ? e.ab : "all";
function labText(e){ const k = labKey(e), w = GAB_W[e && e.gw] ? e.gw : "self", d = GAB_D[e && e.gd] != null && e && e.gd ? GAB_D[e.gd] + "、" : ""; return `${d}${GAB_W[w]}は${k === "all" ? "すべての能力" : ABS[k].kw ? `《${ABS[k].kw}》` : `「${ABS[k].label}」`}を失う`; }
const mfOn = m => mfAble(m) && !!MF_K[m.mfK];
const mfPhrase = m => { if (!mfOn(m)) return ""; if (m.mfK === "attr") return `${m.mfA || "？"}属性の`; const by = MF_BY[m.mfBy] ? m.mfBy : "n", k = +m.mfN || 0; return `${MF_K[m.mfK]}が${by === "n" ? k : MF_BY[by].label + (k ? (k > 0 ? "+" : "−") + Math.abs(k) : "")}${m.mfOp === "ge" ? "以上" : "以下"}の`; };
const mfLimit = (st, s, fx) => { const by = MF_BY[fx.mfBy] ? fx.mfBy : "n"; return (by === "n" ? 0 : MF_BY[by].val(st, s)) + (+fx.mfN || 0); };
// 墓地のカード（場にいないので、カードに書いてある元の数字・属性でしぼる）
function mfCardOk(st, s, fx, id){ const c = card(id); if (!c || !mfOn(fx)) return !!c; if (fx.mfK === "attr") return attrsOf(c).includes(fx.mfA); const lim = mfLimit(st, s, fx), v = fx.mfK === "atk" ? baseAtk(c) : fx.mfK === "lv" ? lvOf(c) : costOf(c); return fx.mfOp === "ge" ? cmpNum(v, lim) >= 0 : cmpNum(v, lim) <= 0; }
function mfOk(st, s, fx, m){ if (m && fxImmune(st, s, m)) return false; if (!m || !mfOn(fx)) return !!m; if (fx.mfK === "attr") return monAttrs(m).includes(fx.mfA); const lim = mfLimit(st, s, fx), v = fx.mfK === "atk" ? atkOf(m) : fx.mfK === "lv" ? lvOf(card(m.c)) : costOf(card(m.c)); return fx.mfOp === "ge" ? cmpNum(v, lim) >= 0 : cmpNum(v, lim) <= 0; }
const cleanEff = e => e && KINDS[e.kind] && e.kind !== "none" ? { kind: e.kind, ...(e.dn ? { dn: String(e.dn).slice(0, 20) } : {}), ...(e.di ? { di: String(e.di).slice(0, 12) } : {}), ...(e.dd ? { dd: String(e.dd).slice(0, 80) } : {}), ...(e.n != null ? { n: e.n } : {}), ...(e.to && e.to !== "one" && TARGETABLE[e.kind] ? { to: e.to } : {}), ...(TARGETABLE[e.kind] && e.side === "me" ? { side: "me" } : {}), ...(TARGETABLE[e.kind] && (e.to === "n" || e.to === "random" || e.to === "oppPick") && e.tn > 1 ? { tn: Math.min(10, Math.round(+e.tn)) } : {}), ...(KINDS[e.kind].name && e.into ? { into: String(e.into).slice(0, 40) } : {}), ...(KINDS[e.kind].name && e.into && e.intoId && pickCardKind(e.kind) ? { intoId: String(e.intoId).slice(0, 80) } : {}), ...(e.times > 1 ? { times: Math.min(20, Math.round(e.times)) } : {}), ...(e.timesDie ? { timesDie: true } : {}), ...(e.timesCoin === "h" || e.timesCoin === "t" ? { timesCoin: e.timesCoin } : {}), ...(KINDS[e.kind].mod && (e.kind === "modAdd" || e.kind === "modRep") && e.ge && KINDS[e.ge.kind] && !KINDS[e.ge.kind].mod ? { ge: cleanEff(e.ge) } : {}), ...(KINDS[e.kind].mod ? { ms: modT(e).side, mpl: modT(e).place, mc: modT(e).scope, ...(e.mn > 1 ? { mn: Math.min(40, Math.round(+e.mn)) } : {}), ...(e.gk && KINDS[e.gk] && !KINDS[e.gk].mod ? { gk: e.gk, gn: Math.max(1, Math.round(+e.gn || 1)) } : {}), ...(e.nm ? { nm: String(e.nm).slice(0, 20) } : {}), ...(modT(e).scope === "named" && e.into ? { into: String(e.into).slice(0, 40) } : {}) } : {}), ...(e.per && PER_DEFS[e.per] && perOk(e.kind) ? { per: e.per, pm: e.pm ?? 1, ...(e.hits || !KINDS[e.kind].n ? { hits: true, ...(e.hx ? { hx: true } : {}) } : {}), ...(e.per === "ctr" ? { pctr: String(e.pctr || ctrDefault()), pcw: CTR_AT[e.pcw] ? e.pcw : "self" } : {}), ...(e.per === "attrMon" ? { pattr: String(e.pattr || "火").slice(0, 20) } : {}), ...(e.per === "usedNow" || e.per === "handF" ? { pf: USED_PF[e.pf] ? e.pf : "any", ...(["name", "part", "tag"].includes(e.pf) && e.pfn ? { pfn: String(e.pfn).slice(0, 40) } : {}) } : {}) } : {}), ...(["dblNext", "freeNext", "setCost"].includes(e.kind) ? { pf: USED_PF[e.pf] ? e.pf : "any", ...(["name", "part", "tag"].includes(e.pf) && e.pfn ? { pfn: String(e.pfn).slice(0, 40) } : {}) } : {}), ...(e.kind === "copyPick" && e.cpw === "next" ? { cpw: "next" } : {}), ...(e.kind === "setCost" ? { sp: e.sp === "pick" || e.sp === "all" ? e.sp : "filter", sd: COST_SD[e.sd] ? e.sd : "turn", ...(e.sp === "pick" ? {} : { sw: COST_SW[e.sw] ? e.sw : "hand" }), ...(e.sv === "rand" ? { sv: "rand", lo: costLo(e), hi: costHi(e) } : {}) } : {}), ...(e.kind === "dieWin" ? (lo => ({ wl: lo, wh: Math.max(lo, Math.min(100, Math.round(+e.wh || lo))) }))(Math.max(1, Math.min(100, Math.round(+e.wl || 1)))) : {}), ...(e.kind === "giveAttr" ? { aw: GAT_W[e.aw] ? e.aw : "opp1", ga: String(e.ga || "火").slice(0, 20), gm: e.gm === "set" ? "set" : "add" } : {}), ...(e.kind === "loseAb" ? { ab: labKey(e), gw: GAB_W[e.gw] ? e.gw : "self", ...(GAB_D[e.gd] != null && e.gd ? { gd: e.gd } : {}) } : {}), ...(e.kind === "giveAb" ? { ab: gabKey(e), gw: GAB_W[e.gw] ? e.gw : "self", ...(GAB_D[e.gd] != null && e.gd ? { gd: e.gd } : {}), ...(ABS[gabKey(e)].name && e.into ? { into: String(e.into).slice(0, 40) } : {}) } : {}), ...(e.kind === "removeBoard" ? { rside: RB_SIDE[e.rside] ? e.rside : "op", rm: RB_MODE[e.rm] ? e.rm : "destroy" } : {}), ...(mfOn(e) ? { mfK: e.mfK, mfOp: e.mfOp === "ge" ? "ge" : "le", mfBy: MF_BY[e.mfBy] ? e.mfBy : "n", mfN: Math.max(-99, Math.min(9999, Math.round(+e.mfN || 0))), ...(e.mfK === "attr" ? { mfA: String(e.mfA || "火").slice(0, 20) } : {}) } : {}), ...(KINDS[e.kind].ctr ? { ctr: String(e.ctr || ctrDefault()), cw: CTR_CW[e.cw] ? e.cw : "pick", ...(e.cw === "rand" && e.ctn > 1 ? { ctn: Math.min(10, Math.round(+e.ctn)) } : {}), ...(e.side === "me" ? { side: "me" } : {}) } : {}), ...fxFields(e) } : null;
const LEGACY_COND = { lp: { k: "lp", op: "le" }, grave: { k: "grave", op: "ge" }, hand: { k: "sameHand", op: "ge" } };
function blocksOf(c){
  if (!c) return [];
  if (Array.isArray(c.blocks)) return c.blocks.filter(b => b && typeof b === "object").map(b => ({
    trig: normTrig(c, b.trig), join: b.join === "or" ? "or" : "and", roll: b.roll === "die" || b.roll === "coin" || b.roll === "gj" || b.roll === "pgj" ? b.roll : "", faces: Math.max(2, Math.min(100, Math.round(+b.faces || 6))), ...(b.roll === "coin" && +b.coins > 1 ? { coins: Math.min(10, Math.round(+b.coins)) } : {}), delay: Math.max(0, Math.min(9, Math.round(+b.delay || 0))), ...(b.delayDie ? { delayDie: true } : {}),
    ...(b.trig === "act" ? { ap: b.ap === "game" || b.ap === "free" ? b.ap : "turn", an: Math.max(1, Math.min(9, Math.round(+b.an || 1))), ...(b.aq ? { aq: true } : {}) } : {}),
    ...(+b.lim > 0 && b.trig !== "act" && b.trig !== "while" ? { lim: Math.min(9, Math.round(+b.lim)) } : {}),
    ...(b.trig === "ctrReach" ? { rc: String(b.rc || ctrDefault()), rn: Math.max(1, Math.min(99, Math.round(+b.rn || 1))), rw: b.rw === "me" ? "me" : "self" } : {}),
    ...(b.trig === "act" && b.cost && b.cost.id && +b.cost.n > 0 ? { cost: { id: String(b.cost.id), n: Math.min(99, Math.round(+b.cost.n)), w: b.cost.w === "me" || b.cost.w === "field" ? b.cost.w : "self" } } : {}),
    ...(+b.necro > 0 ? { necro: Math.min(40, Math.round(+b.necro)) } : {}), ...(b.trig === "act" && +b.xc > 0 ? { xc: Math.min(9, Math.round(+b.xc)) } : {}), ...(b.trig === "act" && +b.mcost > 0 ? { mcost: Math.min(99, Math.round(+b.mcost)) } : {}), ...(b.trig === "act" && +b.lpc > 0 ? { lpc: Math.min(99999, Math.round(+b.lpc)) } : {}),
    ...(b.cont ? { cont: true } : {}), ...(b.alt ? { alt: true } : {}), ...(b.bn ? { bn: String(b.bn).slice(0, 20) } : {}), ...(b.bic ? { bic: String(b.bic).slice(0, 12) } : {}), ...(b.bd ? { bd: String(b.bd).slice(0, 40) } : {}), ...(b.one ? { one: true, ...(b.oneN > 1 ? { oneN: Math.min(5, Math.round(+b.oneN)) } : {}) } : {}),
    // プレイヤーに付与: { to: me|op, at: turnStart|turnEnd, dur: 0=ずっと / ○回 }
    grant: b.grant && ["me", "op", "pick"].includes(b.grant.to) ? { to: b.grant.to, at: b.grant.at === "turnStart" ? "turnStart" : "turnEnd", dur: Math.max(0, Math.min(9, Math.round(+b.grant.dur || 0))) } : null,
    conds: (Array.isArray(b.conds) ? b.conds : []).filter(x => x && COND_DEFS[x.k]),
    then: (Array.isArray(b.then) ? b.then : []).map(cleanEff).filter(Boolean),
    else: (Array.isArray(b.else) ? b.else : []).map(cleanEff).filter(Boolean),
    // サイコロの出た目ごとの効果: [{lo, hi, then}]
    dieBr: b.roll === "die" && Array.isArray(b.dieBr) ? b.dieBr.filter(x => x && Array.isArray(x.then)).map(x => ({ lo: Math.max(1, Math.round(+x.lo || 1)), hi: Math.max(1, Math.round(+x.hi || +x.lo || 1)), then: x.then.map(cleanEff).filter(Boolean), ...(x.win ? { win: true } : {}) })).filter(x => x.then.length) : []
  })).filter(b => b.then.length || b.else.length || b.dieBr.length);
  const out = [], fx = normFx0(c), cb = normCombo(c);
  if (fx){
    const conds = [];
    if (fx.ask) conds.push({ k: "ask", text: fx.ask });
    if (fx.kind === "win" && LEGACY_COND[fx.cond]) conds.push({ ...LEGACY_COND[fx.cond], n: fx.cn });
    out.push({ trig: fx.trig, join: "and", conds, then: [fx, ...moreFx(fx)].map(cleanEff).filter(Boolean), else: [] });
  }
  if (cb) out.push({ trig: cb.trig, join: "and", conds: [{ k: "card", name: cb.name, where: cb.where, match: cb.match }], then: [cleanEff(cb)].filter(Boolean), else: [] });
  return out;
}
const hasTrig = (c, trig) => blocksOf(c).some(b => b.trig === trig);
// the words for a list of effects (the same rules the single effect had: 同じ相手, 装備したモンスター, スパイア風の狙い先)
function effsText(c, effs, detail = false){
  const spire = c.frame === "spire" || !!c.potionView, t = cardType(c), one = x => !x.to || x.to === "one", aim = x => ["dmg", "bash", "vuln", "weak"].includes(x.kind) && one(x);
  // the same effect several times in a row reads as 「…を4回」
  const G2 = [];
  effs.forEach(m => { const cnt = m.times > 1 ? m.times : 1, key = JSON.stringify({ ...m, times: 1 }), last = G2[G2.length - 1]; if (last && last.key === key) last.cnt += cnt; else G2.push({ m, key, cnt }); });
  let out = G2.map((g, k) => {
    const m = g.m;
    // base 0 + 「○1つにつき」 reads as 「○1つにつき100ダメージ」
    const pz = m.per && !m.hits && !m.n && PER_DEFS[m.per], nn = pz ? (pz.amt ? perAmt(m) : `${perLab(m)}につき${m.pm ?? 1}`) : m.n;
    let tx = ((m.to || m.side === "me") && TARGETABLE[m.kind] && !FX_FORMS[m.kind] ? toText(m.kind, nn, m.to || "one", spire, m.tn, m.side) : KINDS[m.kind].text(nn, m.into, m, spire)) + (pz ? "" : perText(m));
    if (mfOn(m)) tx = /(相手|自分)のモンスター/.test(tx) ? tx.replace(/(相手|自分)のモンスター/, (w, x) => m.mfK === "attr" ? x + "の" + mfPhrase(m) + "モンスター" : mfPhrase(m) + x + "のモンスター") : tx.replace("モンスター", mfPhrase(m) + "モンスター");
    if (spire && k > 0 && aim(m) && G2.slice(0, k).some(x => aim(x.m))) tx = tx.replace(/^相手(に|を)/, "同じ相手$1");
    if (g.cnt > 1) tx += /ダメージ$/.test(tx) ? `を${g.cnt}回` : `（${g.cnt}回）`;
    if (m.timesDie) tx += "（出た目の回数くり返す）";
    if (m.timesCoin) tx += m.timesCoin === "t" ? "（コインの裏の枚数だけくり返す）" : "（コインの表の枚数だけくり返す）";
    return tx;
  }).join(detail ? "、\n" : "、");
  if (t === "equip") out = out.replace(/このモンスター/g, "装備したモンスター");
  if (spire) out = out.replace(/(?<!同じ)相手に([^、。]+?)ダメージ/g, "相手のモンスター1体（いなければ相手）に$1ダメージ").replace(/(?<!同じ)相手を弱体/g, "相手のモンスター1体（いなければ相手）を弱体").replace(/(?<!同じ)相手を脱力/g, "相手のモンスター1体（いなければ相手）を脱力");
  return out;
}
// 「次の自分のターンのはじめ」「○ターン後の自分のターンのはじめ」: カードでは時計マーク＋数字で出す
const delayText = d => d > 0 ? (d === 1 ? "【次の自分のターンのはじめ】" : `【${d}ターン後の自分のターンのはじめ】`) : "";
function clockSVG(n, cls){ return `<svg class="clk${cls ? " " + cls : ""}" viewBox="0 0 40 46" aria-hidden="true"><rect x="13" y="0" width="14" height="9" rx="4" fill="currentColor"/><circle cx="20" cy="26" r="18" fill="currentColor"/><circle cx="20" cy="26" r="11.5" fill="#fff"/><text x="20" y="31.5" text-anchor="middle" font-size="15" font-weight="800" font-family="sans-serif" fill="#111">${n}</text></svg>`; }
function clockMark(html){ return html ? html.replace(/【次の自分のターンのはじめ】/g, () => `<span class="clkm" title="次の自分のターンのはじめに出る">${clockSVG(1)}</span>`).replace(/【(\d)ターン後の自分のターンのはじめ】/g, (_, d) => `<span class="clkm" title="${d}ターン後の自分のターンのはじめに出る">${clockSVG(d)}</span>`) : html; }
const boonText = g => `${g.to === "pick" ? "自分、または相手" : g.to === "op" ? "相手" : "自分"}に効果を付与する${g.dur ? `（${g.dur}回）` : "（ずっと）"}：`;
// 起動効果の回数: ap = turn（1ターンに○回）/ game（ゲーム中に○回）/ free（制限なし）
const actLim = b => ({ per: b && (b.ap === "game" || b.ap === "free") ? b.ap : "turn", n: Math.max(1, Math.min(9, Math.round(+(b && b.an) || 1))) });
// 「1ターンに○度だけ」: 見出し【…】のおわりに足す（見出しがなければ前に付ける）
const limHead = (h, b) => !(b && b.lim > 0) ? h : h.endsWith("】") ? h.slice(0, -1) + `・1ターンに${b.lim}度】` : `【1ターンに${b.lim}度だけ】` + h;
const actLimText = b => { const L = actLim(b); return L.per === "free" ? "・何回でも" : L.per === "game" ? `・ゲーム中に${L.n}回` : `・1ターンに${L.n}回`; };
function blockText(c, b, detail = false){
  const t = cardType(c), isMon = t === "monster" || t === "equip";
  const head = c && c.ctrCard ? `【${CTR_TRIG_LABEL[b.trig] || ""}】` : c && c.relicView ? `【${RELIC_TRIG_LABEL[b.trig] || ""}】` : isMon ? (b.trig === "act" ? `【起動${actLimText(b)}】` + ((L => L.length ? L.join("、") + "：" : "")([b.xc > 0 ? `このカードのエクシーズ素材を${b.xc}つ取り除く` : "", b.mcost > 0 ? `マナを${b.mcost}払う` : "", b.lpc > 0 ? `LPを${fmtN(b.lpc)}払う` : "", b.cost ? ctrCostText(b.cost) : ""].filter(Boolean))) : b.trig === "ctrReach" ? `【${ctrReachHead(b)}】` : `【${trigLabel(t, b.trig)}】`) : b.trig === "fuse" ? `【${TRIGS.fuse}】` : isField(c) && b.trig !== "use" ? `【${fieldTrigLabel(c, b.trig)}】` : isPersist(c) && b.trig !== "use" ? `【${PERSIST_TRIG_LABEL[b.trig]}】` : "";
  const br = b.roll === "die" && b.dieBr && b.dieBr.length ? b.dieBr : null;
  const brText = br ? br.map(x => `${x.lo === x.hi ? x.lo : `${x.lo}〜${x.hi}`}が出たら${x.win ? "（当たり）" : ""}、${effsText(c, x.then, detail)}`).join(detail ? "。\n" : "。") : "";
  let s = (b.cont ? "さらに、" : limHead(head, b)) + (b.necro > 0 ? `【ネクロマンス${b.necro}】` : "") + (b.delayDie ? "" : delayText(b.delay)) + (b.roll === "die" ? `サイコロ${b.faces && b.faces !== 6 ? `（${b.faces}面）` : ""}を振る。` : b.roll === "coin" ? (b.coins > 1 ? `コインを${b.coins}回投げる。` : "コインを投げる。") : b.roll === "gj" ? "ガチンコ・ジャッジする。" : b.roll === "pgj" ? "パワーガチンコ・ジャッジする。" : "") + (b.delayDie ? `出た目の数のターン後の、${c && c.ctrCard ? "乗っている側" : "自分"}のターンのはじめに：` : "") + condsText(b) + (b.then.length ? (b.one && b.then.length > 1 ? (b.oneN > 1 ? `次の中から${b.oneN}回えらぶ（同じものをえらんでもよい）：` : "次の効果から1つえらんで発動する：") + (detail ? "\n" : "") + b.then.map(e => effsText(c, [e])).join(detail ? "\nまたは、" : "、または、") : effsText(c, b.then, detail)) + (br ? (detail ? "。\n" : "。") : "") : br ? "" : "なにもしない") + brText;
  if (b.conds.length && b.else.length) s += `。${detail ? "\n" : ""}そうでなければ、${effsText(c, b.else, detail)}`;
  if (b.grant){ const pre = head + delayText(b.delay), g = b.grant; s = pre + boonText(g) + `「自分のターンの${g.at === "turnStart" ? "はじめ" : "おわり"}に、${s.slice(pre.length)}」`; }
  if (isField(c) && !fieldMine(c)) s = s.replace(/(自分|相手)のモンスターすべて/g, "お互いのモンスターすべて");
  if (b.trig === "while") s = s.replace("このカードが場にいる限り、自分はゲームに負けない", "自分はゲームに負けない");
  return s;
}
// Consecutive blocks marked alt form one choice; unrelated blocks still run in order.
function blockGroups(bs){ const groups = []; bs.forEach(b => { const last = groups[groups.length - 1]; if (b.alt && last && !["act", "while"].includes(b.trig) && b.trig === last[0].trig) last.push(b); else groups.push([b]); }); return groups; }
function fxText0(c, detail = false){ const out = blockGroups(blocksOf(c)).map(g => g.length > 1 ? "次の効果ブロックから1つ選んで発動する：" + (detail ? "\n" : "") + g.map(b => blockText(c, b, detail)).join(detail ? "\nまたは、" : "、または、") : blockText(c, g[0], detail)).join(detail ? "。\n" : "。"); return c && c.costX && out ? "【X回くり返す】" + out : out; }

