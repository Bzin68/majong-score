const STORAGE_KEY = "mahjong_state_v1";

function normalizeName(name) {
  return (name ?? "").replace(/\s+/g, " ").trim();
}

function createDefaultState() {
  return {
    players: Array.from({ length: 4 }, () => ({
      name: "",
      isDealer: false,
      locked: false,
    })),
  };
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  const parsed = JSON.parse(raw);
  if (!parsed || !Array.isArray(parsed.players) || parsed.players.length !== 4) return null;

  parsed.players = parsed.players.map((p) => ({
    name: typeof p?.name === "string" ? p.name : "",
    isDealer: !!p?.isDealer,
    locked: !!p?.locked,
  }));

  return parsed;
}

function getCleanedNames(state) {
  return state.players.map((p) => normalizeName(p.name));
}

function hasDuplicateNames(cleanedNames) {
  const list = cleanedNames.filter(Boolean).map((x) => x.toLowerCase());
  return new Set(list).size !== list.length;
}

document.addEventListener("DOMContentLoaded", () => {
  const elHint = document.getElementById("hint");

  const nameInputs = [
    document.getElementById("name-0"),
    document.getElementById("name-1"),
    document.getElementById("name-2"),
    document.getElementById("name-3"),
  ];

  const savedMsgs = [
    document.getElementById("saved-0"),
    document.getElementById("saved-1"),
    document.getElementById("saved-2"),
    document.getElementById("saved-3"),
  ];

  let state = loadState() ?? createDefaultState();
  saveState(state);

  function setHint(msg, isError = false) {
    if (!elHint) return;
    elHint.textContent = msg;
    elHint.style.color = isError ? "rgba(252, 165, 165, 0.95)" : "rgba(231, 238, 252, 0.7)";
  }

  function updateHint() {
    const names = getCleanedNames(state);
    if (names.some((n) => !n)) return setHint("请把 4 位玩家姓名都填上。");
    if (hasDuplicateNames(names)) return setHint("检测到重复姓名：请给同名玩家加后缀（如 小王1/小王2）。", true);
    setHint("姓名已保存。");
  }

  function renderNamePanel() {
    state.players.forEach((p, i) => {
      const input = nameInputs[i];
      const btn = document.querySelector(`button[data-save="${i}"]`);
      const msg = savedMsgs[i];
      if (!input || !btn || !msg) return;

      if (p.locked) {
        input.style.display = "none";
        btn.style.display = "none";
        msg.textContent = p.name || "";
      } else {
        input.style.display = "";
        btn.style.display = "";
        msg.textContent = "";
      }
    });
    updateHint();
  }

  function syncNameInputsFromState() {
    state.players.forEach((p, i) => {
      if (nameInputs[i]) nameInputs[i].value = p.name || "";
    });
  }

  // ✅ 新增：检查是否4个都确认，确认就跳转
  function maybeGoNextPage() {
    const allLocked = state.players.every((p) => p.locked && normalizeName(p.name));
    const names = getCleanedNames(state);
    const ok = allLocked && !hasDuplicateNames(names);
    if (ok) {
      // 跳转到下一页
      window.location.href = "./setup.html";
    }
  }

  // 绑定确认按钮
  document.querySelectorAll("button[data-save]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = Number(btn.dataset.save);
      const input = nameInputs[i];
      if (!input) return;

      const clean = normalizeName(input.value);
      if (!clean) {
        savedMsgs[i].textContent = "不能为空";
        setTimeout(() => (savedMsgs[i].textContent = ""), 1200);
        return;
      }

      // 保存并锁定
      state.players[i].name = clean;
      state.players[i].locked = true;
      saveState(state);

      renderNamePanel();
      maybeGoNextPage();
    });
  });

  syncNameInputsFromState();
  renderNamePanel();
  maybeGoNextPage(); // 如果刷新后已满足条件也能直接进下一页
});
