// Reader for `.rich` (BALR) replay archives: decodes one game by index into
// its per-step visible state. No UI.
//
//   const rr = await RichReplay.open(url)          // 1 Range request: header + index
//   const block = await rr.blocks(0, 60)           // 1 Range request: games 0..59
//   const g = rr.stream(block(42)); g.more(20)     // g.steps now holds up to 20 steps; g.done at the end
//   for (const step of await rr.game(42)) ...      // or a whole game at once
//   // or: RichReplay.fromBytes(uint8array)
// step = {action, trace: [[kind, at, effect, value]], state: {g, areas, cards},
//         where: {id: [area, slot]}, selected: [ids], subject: id | null}
// Card ids are stable instances for the whole game: numbered when a card first
// appears (start deck, shop, pack, creation; copies such as DNA or Cryptid get
// new ids) and kept through draws, plays, discards, reorders, buys and sells.
// `selected`: the hand cards the action picks (play / discard / consumable or
// pack targets), in hand order; `subject`: the card in the action's slot
// (bought, sold, used, opened, picked or moved), both taken before the step.
// `where` covers every card in an area, deck and discard included.
// Steps are READ-ONLY: anything that did not change (cards, areas, g) is shared with the step before.

const SB = 15, SCALE = 1 << SB, L = 1 << 23;
const ORDERED = ["hand", "jokers", "consumables", "shop_jokers", "shop_vouchers", "shop_booster", "pack_cards"];
const SETS = ["deck", "discard"];
const AREAS = ORDERED.concat(SETS);
const SRC_NEW = AREAS.length, SRC_ID = AREAS.length + 1;
const VERBS = ["", "play", "discard", "use", "buy_use", "pick", "move_joker", "move_hand", "sell_joker",
  "sell_cons", "buy", "redeem", "open", "select", "skip", "reroll_boss", "reroll", "end_shop",
  "cash_out", "skip_pack", "sort_rank", "sort_suit", "endless", "dbg_skip_pack"];
const MASK_VERBS = { play: 0, discard: 0, use: 1, buy_use: 1, pick: 1 };
const ARITY = { move_joker: 2, move_hand: 2, sell_joker: 1, sell_cons: 1, buy: 1, redeem: 1, open: 1 };
const KINDS = ["hand", "played", "held", "joker", "consumable", "deck"];
const EFFECTS = ["chips", "mult", "xmult", "dollars", "balance", "score", "message", "scoring",
  "retrigger", "debuffed", "level_up", "not_allowed"];
const VALUED = new Set(["chips", "mult", "xmult", "dollars", "balance", "score"]);
const HANDS = ["Flush Five", "Flush House", "Five of a Kind", "Straight Flush", "Four of a Kind",
  "Full House", "Flush", "Straight", "Three of a Kind", "Two Pair", "Pair", "High Card"];
const DEL = Symbol("del");
const isNum = (v) => typeof v === "number";
const cx = (ctx, suf) => { const i = ctx.indexOf("|"); return i < 0 ? ctx + suf : ctx.slice(0, i) + suf + ctx.slice(i); };
const byId = (a, b) => a - b;

class Reader {
  constructor(d, tables) {
    this.d = d; this.t = tables;
    this.x = ((d[0] << 24) >>> 0) + (d[1] << 16) + (d[2] << 8) + d[3];
    this.p = 4;
  }
  renorm() { while (this.x < L) this.x = this.x * 256 + this.d[this.p++]; }
  sym(ctx) {
    let t = this.t[ctx];
    if (!t) { t = this.t[ctx.split("|", 1)[0]]; if (!t) throw new Error("no table " + ctx); }
    const slot = this.x & (SCALE - 1), c = t.cum;
    let lo = 0, hi = c.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (c[m] <= slot) lo = m; else hi = m - 1; }
    this.x = t.f[lo] * Math.floor(this.x / SCALE) + slot - c[lo];
    this.renorm();
    return t.v[lo];
  }
  bits(k) {
    const slot = this.x & (SCALE - 1), f = 1 << (SB - k), v = slot >> (SB - k);
    this.x = f * Math.floor(this.x / SCALE) + slot - v * f;
    this.renorm();
    return v;
  }
}

function intCode(c, ctx) {
  const s = c.sym(ctx);
  if (s < 1000) return s;
  const bl = (s - 1000) >> 1, neg = (s - 1000) & 1;
  let rest = 0, k = bl - 1;
  while (k > 0) { const take = Math.min(12, k); k -= take; rest = rest * (1 << take) + c.bits(take); }
  const m = 2 ** (bl - 1) + rest;
  return neg ? -m : m;
}

function numCode(c, ctx, ref) {
  const kind = c.sym(cx(ctx, ":k"));
  if (kind === 0) return ref + intCode(c, cx(ctx, ":d"));
  if (kind === 1) return intCode(c, cx(ctx, ":i"));
  if (kind === 2) return intCode(c, cx(ctx, ":h")) / 100;
  const b = new Uint8Array(8);
  for (let i = 0; i < 8; i++) b[i] = c.bits(8);
  return new DataView(b.buffer).getFloat64(0, false);
}

function valueCode(c, vocab, ctx, old) {
  const a = c.sym(ctx);
  if (a === 4) return DEL;
  if (a < 3) return [null, false, true][a];
  if (a === 3) return numCode(c, "n" + ctx, isNum(old) ? old : null);
  return vocab[a - 5];
}

/** Apply the coded changes to `cur` and return the result: `cur` itself if nothing changed, else a copy (`own`: edit in place). */
function dictCode(c, vocab, ctx, cur, extra, own) {
  let prev = "^";
  for (;;) {
    const kid = c.sym("K" + ctx + "|" + prev);
    if (kid === 0) return cur;
    const k = vocab[kid - 1];
    const v = valueCode(c, vocab, "V" + k + "|" + extra, cur[k]);
    if (!own) { cur = { ...cur }; own = true; }
    if (v === DEL) delete cur[k]; else cur[k] = v;
    prev = k;
  }
}

function setCard(st, id, card) { st.cards[id] = card; st.changed = true; }

function normalize(st, areas) {
  const cards = st.cards;
  for (const a of SETS) for (const i of areas[a]) {
    const d = cards[i];
    if ("facing" in d || "debuff" in d) { const { facing, debuff, ...rest } = d; setCard(st, i, rest); }
  }
  for (const a of ORDERED) for (const i of areas[a]) {
    const d = cards[i];
    if ("card" in d && !("facing" in d)) setCard(st, i, { ...d, facing: "front", debuff: false });
  }
}

/** The state the action alone would lead to. Shares every array it does not change with `st`. */
function predict(st, verb, args, mask) {
  const areas = { ...st.areas }, cards = st.cards;
  let g = st.g;
  const add = (k, d) => { if (isNum(g[k]) && isNum(d)) { if (g === st.g) g = { ...g }; g[k] += d; } };
  const take = (a, i) => { const l = areas[a] = areas[a].slice(); return l.splice(i, 1)[0]; };
  const push = (a, x) => { areas[a] = areas[a].concat([x]); if (a === "deck") areas[a].sort(byId); };
  if (verb === "play" || verb === "discard") {
    const h = areas.hand;
    areas.hand = h.filter((_, i) => !((mask >> i) & 1));
    areas.discard = areas.discard.concat(h.filter((_, i) => (mask >> i) & 1)).sort(byId);
    add(verb === "play" ? "hands_left" : "discards_left", -1);
  } else if (verb === "move_hand" || verb === "move_joker") {
    const a = verb === "move_hand" ? "hand" : "jokers", n = areas[a].length, [f, t] = args;
    if (f < n && t < n) { const x = take(a, f); areas[a].splice(t, 0, x); }
  } else if (verb === "sell_joker" || verb === "sell_cons") {
    const a = verb === "sell_joker" ? "jokers" : "consumables";
    if (args[0] < areas[a].length) add("dollars", cards[take(a, args[0])].sell);
  } else if (verb === "buy" || verb === "buy_use" || verb === "redeem" || verb === "open") {
    const a = { buy: "shop_jokers", buy_use: "shop_jokers", redeem: "shop_vouchers", open: "shop_booster" }[verb];
    if (args[0] < areas[a].length) {
      const x = take(a, args[0]), d = cards[x];
      add("dollars", isNum(d.cost) ? -d.cost : null);
      if (verb === "buy") push(d.set === "Joker" ? "jokers" : "card" in d ? "deck" : "consumables", x);
    }
  } else if (verb === "use") {
    if (args[0] < areas.consumables.length) take("consumables", args[0]);
  } else if (verb === "pick") {
    if (args[0] < areas.pack_cards.length) {
      const x = take("pack_cards", args[0]), d = cards[x];
      if (d.set === "Joker") push("jokers", x); else if ("card" in d) push("deck", x);
    }
  } else if (verb === "reroll") {
    add("dollars", isNum(g.reroll_cost) ? -g.reroll_cost : null);
    areas.shop_jokers = [];
  }
  return { g, areas };
}

function refCode(c, vocab, dest, pa, st, next) {
  const src = c.sym("R" + dest);
  if (src < SRC_NEW) { const l = pa[AREAS[src]]; return l[c.sym("I" + AREAS[src] + "|" + l.length)]; }
  if (src === SRC_NEW) { const id = next.id++; setCard(st, id, dictCode(c, vocab, "new", {}, dest, true)); return id; }
  st.changed = true;  // a card that may have been out of sight comes back
  return intCode(c, "ID");
}

function step(c, vocab, st, next, prevVerb) {
  const vi = c.sym("A|" + prevVerb);
  if (vi === 0) return null;
  const verb = VERBS[vi - 1], args = [];
  let mask = 0;
  if (verb in MASK_VERBS) {
    for (let k = 0; k < MASK_VERBS[verb]; k++) args.push(c.sym("S" + verb));
    mask = c.sym("M" + verb + "|" + st.areas.hand.length);
  } else for (let k = 0; k < (ARITY[verb] || 0); k++) args.push(c.sym("S" + verb + k));
  // scoring trace
  const trace = [], jokers = st.areas.jokers;
  for (let prev = "^"; ;) {
    const code = c.sym("T" + verb + "|" + prev);
    if (code === 0) break;
    const kind = KINDS[Math.floor((code - 1) / EFFECTS.length)], eff = EFFECTS[(code - 1) % EFFECTS.length];
    const at = kind === "hand" ? HANDS[c.sym("Th")] : kind === "deck" ? null : c.sym("Ti" + kind);
    let val = null;
    if (VALUED.has(eff)) {
      let sub = "";
      if (kind === "joker" && at < jokers.length) sub = st.cards[jokers[at]].key || "";
      else if (kind === "hand") sub = at;
      val = numCode(c, "Tv" + kind + "." + eff + "|" + sub, null);
    }
    trace.push([kind, at, eff, val]);
    prev = kind + "." + eff;
  }
  // the ids the action acts on, taken before it moves anything
  const hand = st.areas.hand, selected = hand.filter((_, i) => (mask >> i) & 1);
  const slotArea = { use: "consumables", buy_use: "shop_jokers", pick: "pack_cards", move_joker: "jokers",
    move_hand: "hand", sell_joker: "jokers", sell_cons: "consumables", buy: "shop_jokers",
    redeem: "shop_vouchers", open: "shop_booster" }[verb];
  const subject = slotArea && args.length ? (st.areas[slotArea][args[0]] ?? null) : null;
  // areas
  const pred = predict(st, verb, args, mask), pa = pred.areas, out = {}, own = st.own, tick = ++st.tick;  // own[id] === tick: already placed in an area this step
  for (const a of ORDERED) {
    let l;
    if (c.sym("Q" + a + "|" + verb)) l = pa[a];
    else if (c.sym("E" + a) === 0) {
      l = pa[a].filter(() => c.sym("k" + a));
      const n = c.sym("n" + a + "|" + verb);
      for (let j = 0; j < n; j++) { const pos = c.sym("p" + a); l.splice(pos, 0, refCode(c, vocab, a, pa, st, next)); }
    } else {
      const n = c.sym("N" + a);
      l = [];
      for (let j = 0; j < n; j++) l.push(refCode(c, vocab, a, pa, st, next));
    }
    out[a] = l;
    for (const x of l) own[x] = tick;
  }
  for (const a of SETS) {
    let cur = pa[a], cs = null;
    if (cur.some((x) => own[x] === tick)) cur = cur.filter((x) => own[x] !== tick);
    for (;;) {
      const op = c.sym("O" + a + "|" + verb);
      if (op === 0) break;
      if (!cs) { cs = new Set(cur); cur = cur.slice(); }
      if (op === 1) {
        for (const x of pa[AREAS[c.sym("F" + a)]]) if (own[x] !== tick && !cs.has(x)) { cur.push(x); cs.add(x); }
      } else if (op === 2) {
        const x = refCode(c, vocab, a, pa, st, next);
        if (!cs.has(x)) { cur.push(x); cs.add(x); }
      } else {
        const srt = cur.slice().sort(byId), x = srt[c.sym("X" + a)];
        cur = cur.filter((y) => y !== x); cs.delete(x);
      }
    }
    out[a] = cs ? cur.sort(byId) : cur;
    for (const x of cur) own[x] = tick;
  }
  normalize(st, out);
  for (const a of AREAS) {
    if (!c.sym("D" + a + "|" + verb)) continue;
    for (const x of out[a]) if (c.sym("d" + a)) {
      const card = dictCode(c, vocab, "card", st.cards[x], a);
      if (card !== st.cards[x]) setCard(st, x, card);
    }
  }
  st.g = dictCode(c, vocab, "g", pred.g, verb, pred.g !== st.g); st.areas = out;
  return { verb, args: verb in MASK_VERBS ? args.concat([mask]) : args, trace, selected, subject };
}

function formatAction(verb, args) {
  if (!(verb in MASK_VERBS)) return [verb].concat(args).join(" ");
  const n = MASK_VERBS[verb], pos = [];
  for (let i = 0; i < 32; i++) if ((args[n] >> i) & 1) pos.push(i);
  return [verb].concat(args.slice(0, n), pos).join(" ");
}

/** The cards in some area, by id; the previous step's map again if no card changed and none came or went. */
function visible(st) {
  let n = 0;
  for (const a of AREAS) n += st.areas[a].length;
  if (st.changed || n !== st.shown) {
    const seen = {};
    for (const a of AREAS) for (const x of st.areas[a]) seen[x] = st.cards[x];
    st.seen = seen; st.shown = n; st.changed = false;
  }
  return st.seen;
}

class Step {
  constructor(s, st) {
    this.action = s.verb ? formatAction(s.verb, s.args) : "";
    this.trace = s.trace;
    this.state = { g: st.g, areas: st.areas, cards: visible(st) };
    this.selected = s.selected;
    this.subject = s.subject;
  }
  get where() {
    const w = {};
    for (const a of AREAS) this.state.areas[a].forEach((x, i) => { w[x] = [a, i]; });
    return w;
  }
}

/** Decodes one game a few steps at a time. */
class GameStream {
  constructor(rr, block) {
    this.steps = []; this.done = false;
    this.c = new Reader(block, rr.tables); this.vocab = rr.vocab;
    this.st = { g: {}, cards: [], areas: {}, own: [], tick: 0, changed: true, seen: null, shown: -1 };
    for (const a of AREAS) this.st.areas[a] = [];
    this.next = { id: 0 }; this.prev = "^";
  }
  /** Decode until `steps` holds `n` steps or the game ends. */
  more(n) {
    while (!this.done && this.steps.length < n) {
      const s = step(this.c, this.vocab, this.st, this.next, this.prev);
      if (s) { this.steps.push(new Step(s, this.st)); this.prev = s.verb; } else { this.done = true; this.c = this.st = null; }
    }
    return this.steps;
  }
}

async function gunzip(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new TextDecoder().decode(await new Response(s).arrayBuffer());
}

class RichReplay {
  /** Did a game with final state `g` win? The game also sets `won` when a run dies on the Ante 8 boss, so check that it isn't over. */
  static isWin(g) { return g.won === true && g.state !== "GAME_OVER"; }
  static async parseHeader(bytes, fetchMore) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (String.fromCharCode(...bytes.subarray(0, 4)) !== "BALR" || bytes[4] !== 1) throw new Error("not BALR v1");
    const hlen = dv.getUint32(6, true), n = dv.getUint32(10, true), need = 14 + hlen + 4 * (n + 1);
    if (bytes.length < need) bytes = await fetchMore(need);
    const h = JSON.parse(await gunzip(bytes.subarray(14, 14 + hlen)));
    const rr = new RichReplay();
    rr.meta = h.meta; rr.vocab = h.vocab; rr.n = n;
    rr.tables = {};
    for (const [ctx, flat] of Object.entries(h.tables)) {
      const v = [], f = [], cum = [];
      let run = 0;
      for (let i = 0; i < flat.length; i += 2) { v.push(flat[i]); f.push(flat[i + 1]); cum.push(run); run += flat[i + 1]; }
      rr.tables[ctx] = { v, f, cum };
    }
    const io = 14 + hlen, idx = new DataView(bytes.buffer, bytes.byteOffset + io, 4 * (n + 1));
    rr.offs = new Array(n + 1);
    for (let i = 0; i <= n; i++) rr.offs[i] = idx.getUint32(4 * i, true);
    rr.base = io + 4 * (n + 1);
    return rr;
  }
  /** From the whole file in memory. */
  static async fromBytes(bytes) {
    const rr = await RichReplay.parseHeader(bytes, async () => bytes);
    rr.range = async (a, b) => bytes.subarray(a, b);
    rr.blockOf = (k) => rr.range(rr.base + rr.offs[k], rr.base + rr.offs[k + 1]);
    return rr;
  }
  /** From a URL, by HTTP Range. A server that ignores Range (200) sends the whole file once, which is then kept. */
  static async open(url, first = 1 << 17) {
    let full = null;
    const range = async (a, b) => {
      if (full) return full.subarray(a, b);
      const r = await fetch(url, { headers: { Range: `bytes=${a}-${b - 1}` } });
      if (r.status !== 200 && r.status !== 206) throw new Error(`HTTP ${r.status}`);
      const bytes = new Uint8Array(await r.arrayBuffer());
      if (r.status === 206) return bytes;
      full = bytes;
      return full.subarray(a, b);
    };
    const head = await range(0, first);
    const rr = await RichReplay.parseHeader(head, async (need) => {
      const all = new Uint8Array(need);
      all.set(head);
      all.set(await range(head.length, need), head.length);
      return all;
    });
    rr.range = async (a, b) => {
      const bytes = await range(a, b);
      if (bytes.length !== b - a) throw new Error("the replay file is shorter than its index says");
      return bytes;
    };
    rr.blockOf = (k) => rr.range(rr.base + rr.offs[k], rr.base + rr.offs[k + 1]);
    return rr;
  }
  /** Games a..a+n-1 in one request: resolves to k => that game's bytes. The last few calls are kept, so a prefetch is reused. */
  blocks(a, n) {
    const { offs, base } = this, pages = this.pages ||= new Map(), key = a + "+" + n;
    let p = pages.get(key);
    if (!p) {
      p = this.range(base + offs[a], base + offs[a + n]).then((bytes) => (k) => bytes.subarray(offs[k] - offs[a], offs[k + 1] - offs[a]));
      p.catch(() => pages.delete(key));
      pages.set(key, p);
      if (pages.size > 4) pages.delete(pages.keys().next().value);
    }
    return p;
  }
  /** One game's steps, decoded on demand from its bytes. */
  stream(block) { return new GameStream(this, block); }
  /** Every step of game `k`: {action, trace, state, selected, subject, where}. */
  async game(k) { return this.stream(await this.blockOf(k)).more(Infinity); }
}

if (typeof module !== "undefined") module.exports = { RichReplay };
else globalThis.RichReplay = RichReplay;
