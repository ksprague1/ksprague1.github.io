(function () {
  const DECK_NAMES = {
    b_red: "Red Deck",
    b_blue: "Blue Deck",
    b_yellow: "Yellow Deck",
    b_green: "Green Deck",
    b_black: "Black Deck",
    b_magic: "Magic Deck",
    b_nebula: "Nebula Deck",
    b_ghost: "Ghost Deck",
    b_abandoned: "Abandoned Deck",
    b_checkered: "Checkered Deck",
    b_zodiac: "Zodiac Deck",
    b_painted: "Painted Deck",
    b_anaglyph: "Anaglyph Deck",
    b_plasma: "Plasma Deck",
    b_erratic: "Erratic Deck",
  };

  const STAKE_NAMES = {
    1: "White",
    2: "Red",
    3: "Green",
    4: "Black",
    5: "Blue",
    6: "Purple",
    7: "Orange",
    8: "Gold",
  };

  function formatChips(num) {
    if (!num) return "—";
    if (num >= 1e15) return num.toExponential(2).replace("e+", "e");
    if (num >= 1e12) return (num / 1e12).toFixed(2) + "T";
    if (num >= 1e9) return (num / 1e9).toFixed(2) + "B";
    if (num >= 1e6) return (num / 1e6).toFixed(1) + "M";
    if (num >= 1e3) return (num / 1e3).toFixed(1) + "K";
    return String(num);
  }

  // Theme toggle
  const themeBtn = document.getElementById("theme-toggle");
  const savedTheme = localStorage.getItem("theme");
  if (savedTheme === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  }
  function updateThemeLabel() {
    if (!themeBtn) return;
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    themeBtn.textContent = isLight ? "Dark mode" : "Light mode";
  }
  updateThemeLabel();
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const isLight = document.documentElement.getAttribute("data-theme") === "light";
      if (isLight) {
        document.documentElement.removeAttribute("data-theme");
        localStorage.setItem("theme", "dark");
      } else {
        document.documentElement.setAttribute("data-theme", "light");
        localStorage.setItem("theme", "light");
      }
      updateThemeLabel();
    });
  }

  const data = window.BALATRO_DATA;
  if (!data) return;

  // Everything below is the RLBalatro section of the ML page. The numbers come from tools/ensemble_stats.mjs, which
  // lists only the stakes that have replays; the others show as pending.
  const GOLD = 8;
  const gold = data.stakes[GOLD];
  const cellOf = (deck, stake) => (data.stakes[stake] ? data.stakes[stake].decks[deck] : null);
  const winPct = (c) => (100 * c.wins) / c.games;

  const deckOrder = Object.keys(DECK_NAMES);

  function cellColor(winPct) {
    // Smooth perceptual ramp: crimson/amber -> emerald/cyan
    const t = Math.max(0, Math.min(1, winPct / 100));
    let r, g, b;
    if (t < 0.35) {
      const u = t / 0.35;
      r = Math.round(185 + u * 45);
      g = Math.round(45 + u * 95);
      b = Math.round(55 - u * 20);
    } else if (t < 0.7) {
      const u = (t - 0.35) / 0.35;
      r = Math.round(230 - u * 190);
      g = Math.round(140 + u * 45);
      b = Math.round(35 + u * 85);
    } else {
      const u = (t - 0.7) / 0.3;
      r = Math.round(40 - u * 24);
      g = Math.round(185 + u * 15);
      b = Math.round(120 + u * 40);
    }
    return `rgba(${r}, ${g}, ${b}, 0.85)`;
  }

  const tbody = document.getElementById("heatmap-body");
  const inspectorTitle = document.getElementById("inspector-title");
  const inspectorMetrics = document.getElementById("inspector-metrics");

  function setInspector(deck, stake) {
    const cell = cellOf(deck, stake);
    if (!inspectorTitle || !inspectorMetrics) return;
    inspectorTitle.innerHTML = `<strong>${DECK_NAMES[deck]}</strong> &middot; ${STAKE_NAMES[stake]} Stake (Stake ${stake})`;
    inspectorMetrics.innerHTML = cell
      ? `
      <span>Win Rate: <strong>${winPct(cell).toFixed(1)}%</strong> (${cell.wins} of ${cell.games})</span>
      <span>Mean Antes Beaten: <strong>${(cell.ante - 1).toFixed(2)}</strong></span>
      <span>Mean Blinds: <strong>${cell.blinds.toFixed(1)}</strong></span>
      <span>Best Win: <strong>${formatChips(cell.best)}</strong></span>
    `
      : "<span>Pending: no games from this ensemble yet</span>";
  }

  let leftMode = "hands";
  let jokerMode = "winrate";

  function renderHeatmap(sortMode) {
    if (!tbody) return;
    const decks = [...deckOrder];
    const by = sortMode === "gold" ? GOLD : sortMode === "white" ? 1 : 0;
    if (by && data.stakes[by]) decks.sort((a, b) => winPct(cellOf(b, by)) - winPct(cellOf(a, by)));

    tbody.innerHTML = "";
    decks.forEach((deck) => {
      const tr = document.createElement("tr");
      const nameTd = document.createElement("td");
      nameTd.className = "deck-name";
      nameTd.textContent = DECK_NAMES[deck];
      tr.appendChild(nameTd);

      for (let s = 1; s <= 8; s++) {
        const td = document.createElement("td");
        const cell = cellOf(deck, s);
        const label = `${DECK_NAMES[deck]}, ${STAKE_NAMES[s]} Stake`;
        if (cell) {
          td.className = "hm-cell";
          td.style.background = cellColor(winPct(cell));
          const a = document.createElement("a");
          a.href = `replays/viewer/?deck=${encodeURIComponent(deck)}&stake=${s}`;
          a.textContent = winPct(cell).toFixed(0) + "%";
          a.title = `Watch the ${label} games`;
          a.addEventListener("focus", () => setInspector(deck, s));
          td.appendChild(a);
        } else {
          td.className = "hm-cell pending";
          td.textContent = "–";
          td.title = `${label}: pending`;
        }
        td.addEventListener("mouseenter", () => setInspector(deck, s));
        tr.appendChild(td);
      }

      const bestTd = document.createElement("td");
      bestTd.className = "best-col";
      bestTd.textContent = formatChips(gold.decks[deck].best);
      tr.appendChild(bestTd);
      tbody.appendChild(tr);
    });
  }

  renderHeatmap("default");
  setInspector("b_yellow", GOLD);
  const whiteSort = document.querySelector('[data-sort="white"]');
  if (whiteSort && !data.stakes[1]) {
    whiteSort.disabled = true;
    whiteSort.title = "Pending: no White Stake games yet";
  }

  document.querySelectorAll("[data-sort]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-sort]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderHeatmap(btn.getAttribute("data-sort"));
    });
  });

  const prettyName = (key) => data.names[key] || key;

  const handsEl = document.getElementById("hands-bars");
  const jokersEl = document.getElementById("jokers-bars");
  const leftTitle = document.getElementById("left-card-title");
  const leftSub = document.getElementById("left-card-sub");
  const goldGames = `${gold.games.toLocaleString()} Gold Stake games`;

  function addBar(el, name, stats, width, fill = "bar-fill") {
    const row = document.createElement("div");
    row.className = "bar-row";
    row.innerHTML = `
      <div class="bar-meta">
        <span class="bar-name">${name}</span>
        <span class="bar-stats">${stats}</span>
      </div>
      <div class="bar-track">
        <div class="${fill}" style="width: ${Math.max(2, width)}%"></div>
      </div>
    `;
    el.appendChild(row);
  }

  function renderLeftCard() {
    if (!handsEl) return;
    handsEl.innerHTML = "";
    if (leftMode === "hands") {
      leftTitle.textContent = "Hands Played";
      leftSub.textContent = `Share of all plays in ${goldGames}, and how many of those plays were in games it won.`;
      const total = gold.hands.reduce((acc, [, plays]) => acc + plays, 0);
      gold.hands.forEach(([hand, plays, inWins]) => {
        const share = (100 * plays) / total;
        const pct = share >= 0.1 ? share.toFixed(1) + "%" : "<0.1%";
        addBar(handsEl, hand, `${pct} of plays &middot; ${((100 * inWins) / plays).toFixed(1)}% in won games`, share);
      });
      return;
    }
    const rows = gold[leftMode];
    leftTitle.textContent = leftMode === "tarots" ? "Tarot Cards Used" : "Spectral Cards Used";
    leftSub.textContent = `Average per game over ${goldGames}: used from the consumable slots, picked from packs, sold.`;
    const maxUsed = Math.max(1, ...rows.map((r) => r[1]));
    const rate = (n) => (n / gold.games >= 0.1 ? (n / gold.games).toFixed(2) : (n / gold.games).toFixed(3));
    rows.forEach(([key, used, pack, sold]) => {
      addBar(handsEl, prettyName(key), `${rate(used)}/game &middot; ${rate(pack)} pack &middot; ${rate(sold)} sold`, (100 * used) / maxUsed);
    });
  }

  const MIN_JOKER_GAMES = 100; // for the win-rate list
  function renderJokers() {
    if (!jokersEl) return;
    jokersEl.innerHTML = "";
    const byBlinds = jokerMode === "blinds";
    const rows = gold.jokers.map(([key, games, wins, blinds]) => ({ key, games, win: (100 * wins) / games, blinds }));
    const list = byBlinds ? rows : rows.filter((r) => r.games >= MIN_JOKER_GAMES).sort((a, b) => b.win - a.win);
    const maxBlinds = Math.max(1, ...rows.map((r) => r.blinds));
    document.getElementById("joker-sub").textContent = byBlinds
      ? `Blinds beaten while holding it, in ${goldGames}.`
      : `Share of the games it was held in that were won with it still held (jokers held in ${MIN_JOKER_GAMES}+ of ${goldGames}).`;
    list.forEach((r) => {
      const win = `${r.win.toFixed(1)}% win`;
      const blinds = `${r.blinds.toLocaleString()} blinds`;
      const games = `${r.games.toLocaleString()} games`;
      addBar(jokersEl, prettyName(r.key), [byBlinds ? blinds : win, byBlinds ? win : blinds, games].join(" &middot; "),
        byBlinds ? (100 * r.blinds) / maxBlinds : r.win, byBlinds ? "bar-fill gold" : "bar-fill emerald");
    });
  }

  function renderKpis() {
    const set = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    const short = (d) => DECK_NAMES[d].replace(" Deck", "");
    for (const [id, stake] of [["white", 1], ["gold", GOLD]]) {
      const st = data.stakes[stake];
      if (!st) {
        set(`kpi-${id}`, "Pending");
        set(`kpi-${id}-sub`, `No ${STAKE_NAMES[stake]} Stake games from this ensemble yet`);
        continue;
      }
      const top = deckOrder.map((d) => [d, winPct(st.decks[d])]).sort((a, b) => b[1] - a[1]);
      const card = document.getElementById(`kpi-${id}-card`);
      if (card) card.hidden = false;  // stays hidden until this stake has games
      set(`kpi-${id}`, `${winPct(st).toFixed(1)}% / ${top[0][1].toFixed(1)}%`);
      set(`kpi-${id}-sub`, top.slice(0, 3).map(([d, w]) => `${w.toFixed(1)}% ${short(d)}`).join(" · "));
    }
    const bestDeck = deckOrder.reduce((a, b) => (gold.decks[b].best > gold.decks[a].best ? b : a));
    set("kpi-best", formatChips(gold.decks[bestDeck].best));
    set("kpi-best-sub", `${Math.round(gold.decks[bestDeck].best).toLocaleString()} chips in the last round of a won ${DECK_NAMES[bestDeck]} game`);
    set("kpi-games", gold.games.toLocaleString());
    set("kpi-games-sub", `${gold.wins.toLocaleString()} won · ${Math.min(...deckOrder.map((d) => gold.decks[d].games))}–${Math.max(...deckOrder.map((d) => gold.decks[d].games))} per deck, each on its own seed`);
  }

  renderKpis();
  renderLeftCard();
  renderJokers();

  document.querySelectorAll("[data-left-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-left-mode]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      leftMode = btn.getAttribute("data-left-mode");
      renderLeftCard();
    });
  });

  document.querySelectorAll("[data-joker-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-joker-mode]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      jokerMode = btn.getAttribute("data-joker-mode");
      renderJokers();
    });
  });
})();
