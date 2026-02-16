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

  // ✅ 本页新增存储结构
  parsed.baopao = parsed.baopao ?? {
    mode: null,        // "摸宝" | "对宝" | "点炮" | null
    paoerIndex: null,  // 点炮者（players index）| null
    bao: null,         // "包" | "不包" | null
  };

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
  const modeRow = document.getElementById("mode-row");
  const paoPanel = document.getElementById("pao-panel");
  const paoRow = document.getElementById("pao-row");
  const baoPanel = document.getElementById("bao-panel");
  const baoRow = document.getElementById("bao-row");

  const btnBack = document.getElementById("btn-back");
  const btnNext = document.getElementById("btn-next");

  let state = loadState();

  // 基础校验：必须有玩家名，且必须选过庄家/胡牌者
  if (!state || !state.players.every((p) => p.locked && p.name.trim())) {
    window.location.href = "./index.html";
    return;
  }
  if (!state.players.some((p) => p.isDealer) || !state.players.some((p) => p.isWinner)) {
    window.location.href = new URL("setup.html", window.location.href).href;
    return;
  }

  const dealerIndex = state.players.findIndex((p) => p.isDealer);

  function setActiveButtons(container, attr, value) {
    container.querySelectorAll(`button[${attr}]`).forEach((b) => {
      const v = b.getAttribute(attr);
      b.textContent = (v === value ? "✅ " : "") + v;
    });
  }

  function renderPaoRow() {
    // 只渲染除庄家外三人
    paoRow.innerHTML = "";
    state.players.forEach((p, idx) => {
      if (idx === dealerIndex) return;

      const btn = document.createElement("button");
      btn.className = "btn big-btn";
      btn.type = "button";
      btn.dataset.paoer = String(idx);
      btn.textContent = (state.baopao.paoerIndex === idx ? "✅ " : "") + escapeHtml(p.name);
      paoRow.appendChild(btn);
    });
  }

  function refreshUI() {
    const b = state.baopao;

    // 第一行：三选一
    setActiveButtons(modeRow, "data-mode", b.mode);

    // 只有点炮显示点炮者行
    if (b.mode === "点炮") {
      paoPanel.style.display = "";
      renderPaoRow();
    } else {
      paoPanel.style.display = "none";
      baoPanel.style.display = "none";
      b.paoerIndex = null;
      b.bao = null;
    }

    // 只有选完点炮者才显示包/不包
    if (b.mode === "点炮" && Number.isInteger(b.paoerIndex)) {
      baoPanel.style.display = "";
      setActiveButtons(baoRow, "data-bao", b.bao);
    } else {
      baoPanel.style.display = "none";
      b.bao = null;
    }

    // Next 按钮启用逻辑：
    // - 非点炮：只要选了 mode 就可继续
    // - 点炮：必须 mode=点炮 + 选点炮者 + 选包/不包
    const ok =
      (b.mode && b.mode !== "点炮") ||
      (b.mode === "点炮" && Number.isInteger(b.paoerIndex) && (b.bao === "包" || b.bao === "不包"));

    btnNext.disabled = !ok;

    saveState(state);
  }

  // 选择：摸宝/对宝/点炮（三选一）
  modeRow.addEventListener("click", (e) => {
    const btn = e.target?.closest("button[data-mode]");
    if (!btn) return;

    const mode = btn.dataset.mode;
    state.baopao.mode = mode;

    // 切换到非点炮时清空下游选项
    if (mode !== "点炮") {
      state.baopao.paoerIndex = null;
      state.baopao.bao = null;
    }
    refreshUI();
  });

  // 选择：点炮者（三选一）
  paoRow.addEventListener("click", (e) => {
    const btn = e.target?.closest("button[data-paoer]");
    if (!btn) return;

    const idx = Number(btn.dataset.paoer);
    if (Number.isNaN(idx)) return;

    state.baopao.paoerIndex = idx;
    refreshUI();
  });

  // 选择：包/不包（二选一）
  baoRow.addEventListener("click", (e) => {
    const btn = e.target?.closest("button[data-bao]");
    if (!btn) return;

    const v = btn.dataset.bao;
    state.baopao.bao = v; // "包" | "不包"
    refreshUI();
  });

  btnBack.addEventListener("click", () => {
    window.location.href = new URL("hu.html", window.location.href).href;
  });

  btnNext.addEventListener("click", () => {
  saveState(state);
  window.location.href = new URL("results.html", window.location.href).href;
});

  refreshUI();
});
