const STORAGE_KEY = "mahjong_state_v1";

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  const parsed = JSON.parse(raw);
  if (!parsed || !Array.isArray(parsed.players) || parsed.players.length !== 4) return null;

  parsed.players = parsed.players.map((p) => ({
    name: typeof p?.name === "string" ? p.name : "",
    locked: !!p?.locked,

    isDealer: !!p?.isDealer,
    isWinner: !!p?.isWinner,
    eggs: Number.isFinite(Number(p?.eggs)) ? Number(p.eggs) : 0,
  }));

  return parsed;
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

document.addEventListener("DOMContentLoaded", () => {
  const elPlayers = document.getElementById("players");
  const elHint = document.getElementById("hint");
  const btnRestart = document.getElementById("btn-restart");
  const btnNext = document.getElementById("btn-next");

  let state = loadState();

  if (!state || !state.players.every((p) => p.locked && p.name.trim())) {
    window.location.href = "./index.html";
    return;
  }

  if (!state.players.some((p) => p.isDealer)) {
    state.players.forEach((p) => (p.isDealer = false));
    state.players[0].isDealer = true;
  }

  saveState(state);

  function setHint(msg, isError = false) {
    if (!elHint) return;
    elHint.textContent = msg;
    elHint.style.color = isError ? "rgba(252, 165, 165, 0.95)" : "rgba(231, 238, 252, 0.7)";
  }

  function updateCTA() {
    const hasDealer = state.players.some((p) => p.isDealer);
    const hasWinner = state.players.some((p) => p.isWinner);

    if (btnNext) btnNext.disabled = !(hasDealer && hasWinner);

    if (!hasDealer) return setHint("请先选择庄家。");
    if (!hasWinner) return setHint("请先选择胡牌者。");
    setHint("已保存：庄家、胡牌者、蛋数。（可进入胡法选择）");
  }

  function render() {
    elPlayers.innerHTML = "";

    state.players.forEach((p, idx) => {
      const card = document.createElement("section");
      card.className = "player";

      const title = document.createElement("div");
      title.className = "player-title";
      title.innerHTML = `
        <strong>${escapeHtml(p.name)}</strong>
        <span class="badge ${p.isDealer ? "dealer" : ""}">
          ${p.isDealer ? "庄家" : "闲家"}
        </span>
      `;

      const pickRow = document.createElement("div");
      pickRow.className = "dealer-row";
      pickRow.style.gap = "12px";
      pickRow.innerHTML = `
        <button class="btn" type="button" data-action="dealer" data-idx="${idx}">
          ${p.isDealer ? "✅ 本把庄家" : "设为庄家"}
        </button>
        <button class="btn" type="button" data-action="winner" data-idx="${idx}">
          ${p.isWinner ? "✅ 本把胡牌" : "设为胡牌"}
        </button>
      `;

      const eggsField = document.createElement("div");
      eggsField.className = "field";
      eggsField.innerHTML = `
        <div class="label">蛋数量</div>
        <div class="egg-control">
          <button class="btn egg-btn" type="button" data-action="egg-minus" data-idx="${idx}">➖</button>
          <span class="egg-count">${Number.isFinite(p.eggs) ? p.eggs : 0}</span>
          <button class="btn egg-btn" type="button" data-action="egg-plus" data-idx="${idx}">➕</button>
        </div>
      `;

      const status = document.createElement("div");
      status.style.marginTop = "8px";
      status.style.fontSize = "12px";
      status.style.color = "rgba(231, 238, 252, 0.7)";
      status.textContent = `${p.isDealer ? "庄家" : "闲家"}${p.isWinner ? " · 胡牌" : ""}`;

      card.appendChild(title);
      card.appendChild(pickRow);
      card.appendChild(eggsField);
      card.appendChild(status);

      elPlayers.appendChild(card);
    });

    updateCTA();
  }

  elPlayers.addEventListener("click", (e) => {
    const btn = e.target?.closest("button[data-action]");
    if (!btn) return;

    const idx = Number(btn.dataset.idx);
    const action = btn.dataset.action;
    if (Number.isNaN(idx)) return;

    if (action === "dealer") {
      state.players.forEach((p) => (p.isDealer = false));
      state.players[idx].isDealer = true;
      saveState(state);
      render();
      return;
    }

    if (action === "winner") {
      state.players.forEach((p) => (p.isWinner = false));
      state.players[idx].isWinner = true;
      saveState(state);
      render();
      return;
    }

    if (action === "egg-plus") {
      const cur = Number.isFinite(state.players[idx].eggs) ? state.players[idx].eggs : 0;
      state.players[idx].eggs = cur + 1;
      saveState(state);
      render();
      return;
    }

    if (action === "egg-minus") {
      const cur = Number.isFinite(state.players[idx].eggs) ? state.players[idx].eggs : 0;
      state.players[idx].eggs = Math.max(0, cur - 1);
      saveState(state);
      render();
      return;
    }
  });

  if (btnRestart) {
    btnRestart.addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEY);
      window.location.href = new URL("index.html", window.location.href).href;
    });
  }

  if (btnNext) {
    btnNext.addEventListener("click", () => {
      saveState(state);
      window.location.href = new URL("hu.html", window.location.href).href;
    });
  }

  render();
});
